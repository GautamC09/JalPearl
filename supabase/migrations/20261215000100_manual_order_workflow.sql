-- Manual order workflow. Apply after the versioned initial-schema migration.
-- Orders reserve stock at request time. Declined requests return that stock.

BEGIN;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS stock_quantity INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_stock_quantity_nonnegative;
ALTER TABLE public.products
  ADD CONSTRAINT products_stock_quantity_nonnegative CHECK (stock_quantity >= 0);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_name TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS request_id UUID;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_status_check;
UPDATE public.orders SET status = 'pending_review' WHERE status IS NULL;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check CHECK (
    status IN ('pending', 'pending_review', 'accepted', 'declined', 'processing', 'shipped', 'delivered', 'cancelled')
  );
ALTER TABLE public.orders ALTER COLUMN status SET DEFAULT 'pending_review';
ALTER TABLE public.orders ALTER COLUMN status SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_user_request_id_key
  ON public.orders (user_id, request_id)
  WHERE request_id IS NOT NULL;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS product_name TEXT;

CREATE TABLE IF NOT EXISTS public.order_email_outbox (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('order_requested', 'order_accepted', 'order_declined')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
  sent_at TIMESTAMP WITH TIME ZONE,
  UNIQUE (order_id, event_type)
);

ALTER TABLE public.order_email_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_email_outbox FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.order_email_outbox TO service_role;

-- Do not expose profile PII publicly or allow a user to assign their own role.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile." ON public.profiles;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

DROP POLICY IF EXISTS "Users can view own profile or admins can view all" ON public.profiles;
CREATE POLICY "Users can view own profile or admins can view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile fields" ON public.profiles;
CREATE POLICY "Users can update own profile fields"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Profile roles can only be changed by trusted provisioning';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_profile_role_change ON public.profiles;
CREATE TRIGGER prevent_profile_role_change
  BEFORE UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_role_change();

CREATE OR REPLACE FUNCTION public.enforce_order_state_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND coalesce(current_setting('app.allow_order_transition', true), 'false') <> 'true' THEN
    RAISE EXCEPTION 'Order status changes must use the order review workflow';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_order_state_transition ON public.orders;
CREATE TRIGGER enforce_order_state_transition
  BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_order_state_transition();

-- Customers can read their own orders, but order creation and state transitions
-- must go through the validated RPCs below.
DROP POLICY IF EXISTS "Users can insert their own orders." ON public.orders;
DROP POLICY IF EXISTS "Users can insert their own order items." ON public.order_items;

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
AS $$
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
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_request_id IS NULL THEN
    RAISE EXCEPTION 'Request identifier is required';
  END IF;
  IF length(trim(coalesce(p_customer_name, ''))) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION 'Enter a valid name';
  END IF;
  IF length(trim(coalesce(p_customer_phone, ''))) NOT BETWEEN 7 AND 32 THEN
    RAISE EXCEPTION 'Enter a valid phone number';
  END IF;
  IF jsonb_typeof(p_shipping_address) <> 'object'
     OR length(trim(coalesce(p_shipping_address->>'address', ''))) NOT BETWEEN 5 AND 500
     OR length(trim(coalesce(p_shipping_address->>'city', ''))) NOT BETWEEN 1 AND 120
     OR length(trim(coalesce(p_shipping_address->>'postal_code', ''))) NOT BETWEEN 2 AND 24 THEN
    RAISE EXCEPTION 'Enter a complete shipping address';
  END IF;
  IF jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) < 1
     OR jsonb_array_length(p_items) > 30 THEN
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

  -- Serialize duplicate submissions from the same user and make retries safe.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text || p_request_id::text, 0));
  SELECT id, total_amount, status INTO v_order_id, v_existing_total, v_existing_status
  FROM public.orders
  WHERE user_id = v_user_id AND request_id = p_request_id;
  IF FOUND THEN
    RETURN jsonb_build_object('order_id', v_order_id, 'total_amount', v_existing_total, 'status', v_existing_status);
  END IF;

  INSERT INTO public.orders (
    user_id, total_amount, status, shipping_address,
    customer_name, customer_phone, request_id
  ) VALUES (
    v_user_id, 0, 'pending_review', p_shipping_address,
    trim(p_customer_name), trim(p_customer_phone), p_request_id
  ) RETURNING id INTO v_order_id;

  -- Aggregate repeated product IDs and lock rows in a stable order.
  FOR v_line IN
    SELECT (item->>'product_id')::UUID AS product_id,
           sum((item->>'quantity')::INTEGER)::INTEGER AS quantity
    FROM jsonb_array_elements(p_items) AS elements(item)
    GROUP BY (item->>'product_id')::UUID
    ORDER BY (item->>'product_id')::UUID
  LOOP
    IF v_line.quantity IS NULL OR v_line.quantity < 1 OR v_line.quantity > 50 THEN
      RAISE EXCEPTION 'Product quantity is outside allowed limits';
    END IF;

    SELECT id, name, price, status, stock_quantity
    INTO v_product
    FROM public.products
    WHERE id = v_line.product_id
    FOR UPDATE;

    IF NOT FOUND OR v_product.status = 'out of stock' OR v_product.stock_quantity < v_line.quantity THEN
      RAISE EXCEPTION 'A product is unavailable or has insufficient stock';
    END IF;
    IF v_product.price IS NULL THEN
      RAISE EXCEPTION 'Product price is not configured';
    END IF;

    v_total := v_total + (v_product.price * v_line.quantity);
    UPDATE public.products
    SET stock_quantity = stock_quantity - v_line.quantity,
        status = CASE
          WHEN stock_quantity - v_line.quantity = 0 THEN 'out of stock'::public.product_status
          WHEN stock_quantity - v_line.quantity <= 5 THEN 'low stock'::public.product_status
          ELSE 'available'::public.product_status
        END
    WHERE id = v_product.id;

    INSERT INTO public.order_items (order_id, product_id, product_name, quantity, price_at_time)
    VALUES (v_order_id, v_product.id, v_product.name, v_line.quantity, v_product.price);
    v_item_count := v_item_count + 1;
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Order must contain a product';
  END IF;

  UPDATE public.orders SET total_amount = v_total WHERE id = v_order_id;
  INSERT INTO public.order_email_outbox (order_id, event_type)
  VALUES (v_order_id, 'order_requested')
  ON CONFLICT (order_id, event_type) DO NOTHING;
  RETURN jsonb_build_object('order_id', v_order_id, 'total_amount', v_total, 'status', 'pending_review');
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_manual_order(p_order_id UUID, p_decision TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item RECORD;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'Decision must be accepted or declined';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.status <> 'pending_review' THEN
    RAISE EXCEPTION 'Order is missing or no longer awaiting review';
  END IF;

  PERFORM pg_catalog.set_config('app.allow_order_transition', 'true', true);
  UPDATE public.orders SET status = p_decision WHERE id = p_order_id;
  PERFORM pg_catalog.set_config('app.allow_order_transition', 'false', true);
  INSERT INTO public.order_email_outbox (order_id, event_type)
  VALUES (
    p_order_id,
    CASE WHEN p_decision = 'accepted' THEN 'order_accepted' ELSE 'order_declined' END
  )
  ON CONFLICT (order_id, event_type) DO NOTHING;
  IF p_decision = 'declined' THEN
    FOR v_item IN
      SELECT product_id, quantity FROM public.order_items
      WHERE order_id = p_order_id ORDER BY product_id FOR UPDATE
    LOOP
      UPDATE public.products
      SET stock_quantity = stock_quantity + v_item.quantity,
          status = CASE
            WHEN stock_quantity + v_item.quantity <= 5 THEN 'low stock'::public.product_status
            ELSE 'available'::public.product_status
          END
      WHERE id = v_item.product_id;
    END LOOP;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.request_manual_order(UUID, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_manual_order(UUID, TEXT, TEXT, JSONB, JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.resolve_manual_order(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_manual_order(UUID, TEXT) TO authenticated;

COMMIT;
