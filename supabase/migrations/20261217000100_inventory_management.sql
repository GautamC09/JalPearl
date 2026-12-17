BEGIN;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS sku TEXT,
  ADD COLUMN IF NOT EXISTS cost_price NUMERIC(10, 2),
  ADD COLUMN IF NOT EXISTS supplier_name TEXT,
  ADD COLUMN IF NOT EXISTS reorder_level INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

DO $constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.products'::regclass AND conname = 'products_cost_price_nonnegative'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_cost_price_nonnegative CHECK (cost_price IS NULL OR cost_price >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.products'::regclass AND conname = 'products_reorder_level_nonnegative'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_reorder_level_nonnegative CHECK (reorder_level >= 0);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.products'::regclass AND conname = 'products_supplier_name_length'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_supplier_name_length CHECK (supplier_name IS NULL OR length(supplier_name) <= 160);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.products'::regclass AND conname = 'products_sku_trimmed'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_sku_trimmed CHECK (sku IS NULL OR (sku = btrim(sku) AND length(sku) BETWEEN 1 AND 64));
  END IF;
END;
$constraints$;

CREATE UNIQUE INDEX IF NOT EXISTS products_sku_case_insensitive_key
  ON public.products (upper(sku)) WHERE sku IS NOT NULL;
CREATE INDEX IF NOT EXISTS products_active_created_idx
  ON public.products (created_at DESC) WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity_delta INTEGER NOT NULL CHECK (quantity_delta <> 0),
  reason TEXT NOT NULL CHECK (reason IN ('initial_stock', 'restock', 'damage', 'correction', 'order_reserved', 'order_released')),
  note TEXT,
  reference_order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS inventory_movements_product_created_idx
  ON public.inventory_movements (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS inventory_movements_created_idx
  ON public.inventory_movements (created_at DESC);

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inventory_movements FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.inventory_movements TO authenticated;
DROP POLICY IF EXISTS "Admins can read inventory movements" ON public.inventory_movements;
CREATE POLICY "Admins can read inventory movements"
  ON public.inventory_movements FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Products are viewable by everyone." ON public.products;
DROP POLICY IF EXISTS "Only admins can delete products." ON public.products;
REVOKE DELETE ON public.products FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon;
DROP POLICY IF EXISTS "Public can view active products" ON public.products;
CREATE POLICY "Public can view active products"
  ON public.products FOR SELECT
  USING (archived_at IS NULL);
DROP POLICY IF EXISTS "Admins can view all products" ON public.products;
CREATE POLICY "Admins can view all products"
  ON public.products FOR SELECT
  USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.sync_product_inventory_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  NEW.status := CASE
    WHEN NEW.stock_quantity <= 0 THEN 'out of stock'::public.product_status
    WHEN NEW.stock_quantity <= NEW.reorder_level THEN 'low stock'::public.product_status
    ELSE 'available'::public.product_status
  END;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS sync_product_inventory_status ON public.products;
CREATE TRIGGER sync_product_inventory_status
  BEFORE INSERT OR UPDATE OF stock_quantity, reorder_level ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_inventory_status();

CREATE OR REPLACE FUNCTION public.record_inventory_movement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_delta INTEGER;
  v_reason TEXT;
  v_note TEXT;
  v_order_id UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_delta := NEW.stock_quantity;
    v_reason := 'initial_stock';
    v_note := 'Initial inventory';
  ELSE
    v_delta := NEW.stock_quantity - OLD.stock_quantity;
    v_reason := coalesce(nullif(current_setting('app.inventory_movement_reason', true), ''), 'correction');
    v_note := nullif(current_setting('app.inventory_movement_note', true), '');
    v_order_id := nullif(current_setting('app.inventory_order_id', true), '')::UUID;
  END IF;

  IF v_delta <> 0 THEN
    INSERT INTO public.inventory_movements
      (product_id, quantity_delta, reason, note, reference_order_id, created_by)
    VALUES
      (NEW.id, v_delta, v_reason, v_note, v_order_id, auth.uid());
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS record_inventory_movement ON public.products;
CREATE TRIGGER record_inventory_movement
  AFTER INSERT OR UPDATE OF stock_quantity ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.record_inventory_movement();

INSERT INTO public.inventory_movements (product_id, quantity_delta, reason, note)
SELECT p.id, p.stock_quantity, 'initial_stock', 'Opening inventory recorded during inventory setup'
FROM public.products AS p
WHERE p.stock_quantity > 0
  AND NOT EXISTS (
    SELECT 1 FROM public.inventory_movements AS movement
    WHERE movement.product_id = p.id
  );

UPDATE public.products SET reorder_level = reorder_level;

CREATE OR REPLACE FUNCTION public.adjust_product_stock(
  p_product_id UUID,
  p_delta INTEGER,
  p_reason TEXT,
  p_note TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_new_stock INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  IF p_product_id IS NULL OR p_delta IS NULL OR p_delta = 0 OR abs(p_delta) > 1000000 THEN
    RAISE EXCEPTION 'Enter a valid stock adjustment';
  END IF;
  IF p_reason IS NULL OR p_reason NOT IN ('restock', 'damage', 'correction') THEN
    RAISE EXCEPTION 'Choose a valid adjustment reason';
  END IF;
  IF length(btrim(coalesce(p_note, ''))) NOT BETWEEN 3 AND 500 THEN
    RAISE EXCEPTION 'Add a note between 3 and 500 characters';
  END IF;

  PERFORM pg_catalog.set_config('app.inventory_movement_reason', p_reason, true);
  PERFORM pg_catalog.set_config('app.inventory_movement_note', btrim(p_note), true);
  PERFORM pg_catalog.set_config('app.inventory_order_id', '', true);

  UPDATE public.products
  SET stock_quantity = stock_quantity + p_delta
  WHERE id = p_product_id
    AND stock_quantity + p_delta BETWEEN 0 AND 1000000
  RETURNING stock_quantity INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found or adjustment would make stock invalid';
  END IF;
  RETURN v_new_stock;
END;
$function$;

REVOKE ALL ON FUNCTION public.adjust_product_stock(UUID, INTEGER, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adjust_product_stock(UUID, INTEGER, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_manual_order(
  p_request_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_shipping_address JSONB,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_order_id UUID;
  v_total NUMERIC(10, 2) := 0;
  v_existing_total NUMERIC(10, 2);
  v_existing_status TEXT;
  v_line RECORD;
  v_product RECORD;
  v_item_count INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_request_id IS NULL THEN RAISE EXCEPTION 'Request identifier is required'; END IF;
  IF length(trim(coalesce(p_customer_name, ''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Enter a valid name'; END IF;
  IF length(trim(coalesce(p_customer_phone, ''))) NOT BETWEEN 7 AND 32 THEN RAISE EXCEPTION 'Enter a valid phone number'; END IF;
  IF jsonb_typeof(p_shipping_address) <> 'object'
     OR length(trim(coalesce(p_shipping_address->>'address', ''))) NOT BETWEEN 5 AND 500
     OR length(trim(coalesce(p_shipping_address->>'city', ''))) NOT BETWEEN 1 AND 120
     OR length(trim(coalesce(p_shipping_address->>'postal_code', ''))) NOT BETWEEN 2 AND 24 THEN
    RAISE EXCEPTION 'Enter a complete shipping address';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 30 THEN
    RAISE EXCEPTION 'Cart must contain between 1 and 30 products';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_items) AS elements(item)
    WHERE jsonb_typeof(item->'quantity') IS DISTINCT FROM 'number'
       OR coalesce(item->>'quantity', '') !~ '^[0-9]+$'
  ) THEN
    RAISE EXCEPTION 'Product quantity is outside allowed limits';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text || p_request_id::text, 0));
  SELECT id, total_amount, status INTO v_order_id, v_existing_total, v_existing_status
  FROM public.orders WHERE user_id = v_user_id AND request_id = p_request_id;
  IF FOUND THEN
    RETURN jsonb_build_object('order_id', v_order_id, 'total_amount', v_existing_total, 'status', v_existing_status);
  END IF;

  INSERT INTO public.orders (user_id, total_amount, status, shipping_address, customer_name, customer_phone, request_id)
  VALUES (v_user_id, 0, 'pending_review', p_shipping_address, trim(p_customer_name), trim(p_customer_phone), p_request_id)
  RETURNING id INTO v_order_id;

  FOR v_line IN
    SELECT (item->>'product_id')::UUID AS product_id,
           sum((item->>'quantity')::INTEGER)::INTEGER AS quantity
    FROM jsonb_array_elements(p_items) AS elements(item)
    GROUP BY (item->>'product_id')::UUID
    ORDER BY (item->>'product_id')::UUID
  LOOP
    IF v_line.quantity IS NULL OR v_line.quantity < 1 OR v_line.quantity > 50 THEN RAISE EXCEPTION 'Product quantity is outside allowed limits'; END IF;

    SELECT id, name, price, status, stock_quantity, archived_at
    INTO v_product FROM public.products WHERE id = v_line.product_id FOR UPDATE;
    IF NOT FOUND OR v_product.archived_at IS NOT NULL OR v_product.status = 'out of stock' OR v_product.stock_quantity < v_line.quantity THEN
      RAISE EXCEPTION 'A product is unavailable or has insufficient stock';
    END IF;
    IF v_product.price IS NULL THEN RAISE EXCEPTION 'Product price is not configured'; END IF;

    v_total := v_total + (v_product.price * v_line.quantity);
    PERFORM pg_catalog.set_config('app.inventory_movement_reason', 'order_reserved', true);
    PERFORM pg_catalog.set_config('app.inventory_movement_note', 'Stock reserved for customer order', true);
    PERFORM pg_catalog.set_config('app.inventory_order_id', v_order_id::text, true);
    UPDATE public.products SET stock_quantity = stock_quantity - v_line.quantity WHERE id = v_product.id;

    INSERT INTO public.order_items (order_id, product_id, product_name, quantity, price_at_time)
    VALUES (v_order_id, v_product.id, v_product.name, v_line.quantity, v_product.price);
    v_item_count := v_item_count + 1;
  END LOOP;

  IF v_item_count = 0 THEN RAISE EXCEPTION 'Order must contain a product'; END IF;
  UPDATE public.orders SET total_amount = v_total WHERE id = v_order_id;
  INSERT INTO public.order_email_outbox (order_id, event_type)
  VALUES (v_order_id, 'order_requested') ON CONFLICT (order_id, event_type) DO NOTHING;
  RETURN jsonb_build_object('order_id', v_order_id, 'total_amount', v_total, 'status', 'pending_review');
END;
$function$;

CREATE OR REPLACE FUNCTION public.resolve_manual_order(p_order_id UUID, p_decision TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item RECORD;
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('accepted', 'declined') THEN RAISE EXCEPTION 'Decision must be accepted or declined'; END IF;
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.status <> 'pending_review' THEN RAISE EXCEPTION 'Order is missing or no longer awaiting review'; END IF;

  PERFORM pg_catalog.set_config('app.allow_order_transition', 'true', true);
  UPDATE public.orders SET status = p_decision WHERE id = p_order_id;
  PERFORM pg_catalog.set_config('app.allow_order_transition', 'false', true);
  INSERT INTO public.order_email_outbox (order_id, event_type)
  VALUES (p_order_id, CASE WHEN p_decision = 'accepted' THEN 'order_accepted' ELSE 'order_declined' END)
  ON CONFLICT (order_id, event_type) DO NOTHING;

  IF p_decision = 'declined' THEN
    FOR v_item IN
      SELECT product_id, quantity FROM public.order_items WHERE order_id = p_order_id ORDER BY product_id FOR UPDATE
    LOOP
      PERFORM pg_catalog.set_config('app.inventory_movement_reason', 'order_released', true);
      PERFORM pg_catalog.set_config('app.inventory_movement_note', 'Stock released after order decline', true);
      PERFORM pg_catalog.set_config('app.inventory_order_id', p_order_id::text, true);
      UPDATE public.products SET stock_quantity = stock_quantity + v_item.quantity WHERE id = v_item.product_id;
    END LOOP;
  END IF;
END;
$function$;

COMMIT;
