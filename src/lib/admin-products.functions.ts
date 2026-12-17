/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase table types are not generated for this project yet. */
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";

const IMAGE_BUCKET = "product-images";
const categories = [
  "NEOCARIDINA SHRIMPS",
  "SHRIMP",
  "ACCESSORIES",
  "PLANTS",
  "BOTANICALS",
  "AQUASCAPING",
];
const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

async function requireAdmin(db: any, userId: string) {
  const { data, error } = await db.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (error || data?.role !== "admin") throw new Error("Administrator access required.");
}

function safeImagePath(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const configuredOrigin = process.env.SUPABASE_URL;
    if (!configuredOrigin || url.origin !== new URL(configuredOrigin).origin) return null;
    const prefix = `/storage/v1/object/public/${IMAGE_BUCKET}/`;
    if (!url.pathname.startsWith(prefix)) return null;
    const path = url.pathname.slice(prefix.length);
    if (!path || path.split("/").some((part) => !part || part === "." || part === ".."))
      return null;
    return path;
  } catch {
    return null;
  }
}

export const getAdminProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const db = context.supabase as any;
    await requireAdmin(db, context.userId);
    const { data, error } = await db
      .from("products")
      .select("*")
      .order("archived_at", { ascending: true, nullsFirst: true })
      .order("created_at", { ascending: false });
    if (error) throw new Error("Products could not be loaded.");
    return data ?? [];
  });

export const getInventoryMovements = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object" || !("productId" in input))
      throw new Error("Choose a product to view its inventory history.");
    const productId = (input as { productId?: unknown }).productId;
    if (typeof productId !== "string" || !/^[0-9a-f-]{36}$/i.test(productId))
      throw new Error("Invalid product identifier.");
    return { productId };
  })
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const db = context.supabase as any;
    await requireAdmin(db, context.userId);
    const { data: rows, error } = await db
      .from("inventory_movements")
      .select("id, quantity_delta, reason, note, created_at, reference_order_id")
      .eq("product_id", data.productId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Inventory history could not be loaded.");
    return rows ?? [];
  });

export const uploadAdminProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Invalid image upload.");
    const value = input as Record<string, unknown>;
    if (
      typeof value.contentType !== "string" ||
      !imageTypes[value.contentType] ||
      typeof value.base64 !== "string" ||
      !/^[A-Za-z0-9+/]*={0,2}$/.test(value.base64) ||
      value.base64.length === 0 ||
      value.base64.length > 7_000_000
    )
      throw new Error("Choose a JPEG, PNG, WebP, or GIF image up to 5 MB.");
    return { contentType: value.contentType, base64: value.base64 };
  })
  .handler(async ({ data, context }) => {
    const db = context.supabase as any;
    await requireAdmin(db, context.userId);
    const bytes = Buffer.from(data.base64, "base64");
    if (bytes.byteLength > 5 * 1024 * 1024) throw new Error("Choose an image up to 5 MB.");
    const signature = bytes.subarray(0, 12);
    const validSignature =
      data.contentType === "image/jpeg"
        ? signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff
        : data.contentType === "image/png"
          ? signature
              .subarray(0, 8)
              .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
          : data.contentType === "image/webp"
            ? signature.toString("ascii", 0, 4) === "RIFF" &&
              signature.toString("ascii", 8, 12) === "WEBP"
            : signature.toString("ascii", 0, 3) === "GIF";
    if (!validSignature) throw new Error("The image content does not match its file type.");
    const path = `${crypto.randomUUID()}.${imageTypes[data.contentType]}`;
    const { error } = await db.storage.from(IMAGE_BUCKET).upload(path, bytes, {
      upsert: false,
      contentType: data.contentType,
    });
    if (error) throw new Error("Image upload failed.");
    const { data: publicData } = db.storage.from(IMAGE_BUCKET).getPublicUrl(path);
    return { path, publicUrl: publicData.publicUrl };
  });

export const removeAdminProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (
      !input ||
      typeof input !== "object" ||
      !("path" in input) ||
      typeof input.path !== "string" ||
      input.path.length > 512 ||
      input.path.startsWith("/") ||
      input.path.split("/").some((part) => !part || part === "." || part === "..")
    )
      throw new Error("Invalid image reference.");
    return { path: input.path };
  })
  .handler(async ({ data, context }) => {
    const db = context.supabase as any;
    await requireAdmin(db, context.userId);
    const { error } = await db.storage.from(IMAGE_BUCKET).remove([data.path]);
    if (error) throw new Error("Image cleanup failed.");
    return { success: true };
  });

export const saveAdminProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Invalid product.");
    const value = input as Record<string, unknown>;
    const payload = value.payload as Record<string, unknown> | null;
    if (
      (value.productId !== undefined &&
        (typeof value.productId !== "string" || !/^[0-9a-f-]{36}$/i.test(value.productId))) ||
      !payload ||
      typeof payload.name !== "string" ||
      !payload.name.trim() ||
      payload.name.length > 160 ||
      typeof payload.category !== "string" ||
      !categories.includes(payload.category) ||
      typeof payload.price !== "number" ||
      !Number.isFinite(payload.price) ||
      payload.price < 0 ||
      payload.price > 99_999_999.99 ||
      Number(payload.price.toFixed(2)) !== payload.price ||
      typeof payload.stock_quantity !== "number" ||
      !Number.isInteger(payload.stock_quantity) ||
      payload.stock_quantity < 0 ||
      payload.stock_quantity > 1_000_000 ||
      (payload.sku !== null && typeof payload.sku !== "string") ||
      (typeof payload.sku === "string" && payload.sku.length > 64) ||
      (payload.cost_price !== null &&
        (typeof payload.cost_price !== "number" ||
          !Number.isFinite(payload.cost_price) ||
          payload.cost_price < 0 ||
          payload.cost_price > 99_999_999.99 ||
          Number(payload.cost_price.toFixed(2)) !== payload.cost_price)) ||
      (payload.supplier_name !== null &&
        (typeof payload.supplier_name !== "string" || payload.supplier_name.length > 160)) ||
      typeof payload.reorder_level !== "number" ||
      !Number.isInteger(payload.reorder_level) ||
      payload.reorder_level < 0 ||
      payload.reorder_level > 1_000_000 ||
      (payload.info !== null && typeof payload.info !== "string") ||
      (payload.image_url !== null && typeof payload.image_url !== "string")
    )
      throw new Error("Invalid product details.");
    if (typeof payload.info === "string" && payload.info.length > 10_000)
      throw new Error("Description is too long.");
    if (typeof payload.image_url === "string" && payload.image_url.length > 2048)
      throw new Error("Image URL is too long.");
    if (
      !payload.ecosystem_parameters ||
      typeof payload.ecosystem_parameters !== "object" ||
      Array.isArray(payload.ecosystem_parameters)
    )
      throw new Error("Invalid product parameters.");
    if (typeof payload.image_url === "string") {
      try {
        const url = new URL(payload.image_url);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error();
      } catch {
        throw new Error("Image URL must use HTTP or HTTPS.");
      }
    }
    const parameters = payload.ecosystem_parameters as Record<string, unknown>;
    if (
      Object.entries(parameters).some(
        ([key, item]) => key.length > 80 || typeof item !== "string" || item.length > 200,
      )
    )
      throw new Error("Invalid product parameters.");
    if (
      value.uploadedPath !== undefined &&
      (typeof value.uploadedPath !== "string" ||
        !/^[0-9a-f-]{36}\.(jpg|png|webp|gif)$/.test(value.uploadedPath))
    )
      throw new Error("Invalid image reference.");
    const normalizedSku = typeof payload.sku === "string" ? payload.sku.trim().toUpperCase() : null;
    if (normalizedSku && !/^[A-Z0-9][A-Z0-9._-]{0,63}$/.test(normalizedSku))
      throw new Error("SKU may contain letters, numbers, dots, underscores, and hyphens.");
    if (
      typeof value.uploadedPath === "string" &&
      safeImagePath(payload.image_url) !== value.uploadedPath
    )
      throw new Error("Uploaded image reference does not match the product image.");
    return {
      productId: value.productId as string | undefined,
      payload: { ...payload, sku: normalizedSku || null },
      uploadedPath: typeof value.uploadedPath === "string" ? value.uploadedPath : null,
    };
  })
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const db = context.supabase as any;
    await requireAdmin(db, context.userId);
    let previousImagePath: string | null = null;
    if (data.productId) {
      const { data: current, error } = await db
        .from("products")
        .select("image_url")
        .eq("id", data.productId)
        .maybeSingle();
      if (error || !current) throw new Error("Product could not be loaded before saving.");
      previousImagePath = safeImagePath(current.image_url);
    }
    const payload = {
      ...data.payload,
      name: (data.payload.name as string).trim(),
      sku: data.payload.sku || null,
      supplier_name:
        typeof data.payload.supplier_name === "string" && data.payload.supplier_name.trim()
          ? data.payload.supplier_name.trim()
          : null,
      status:
        (data.payload.stock_quantity as number) <= 0
          ? "out of stock"
          : (data.payload.stock_quantity as number) <= (data.payload.reorder_level as number)
            ? "low stock"
            : "available",
      info:
        typeof data.payload.info === "string" && data.payload.info.trim()
          ? (data.payload.info as string).trim()
          : null,
    } as Record<string, unknown>;
    // Editing catalog details must never overwrite on-hand stock. Use the audited adjustment flow.
    if (data.productId) delete payload.stock_quantity;

    const result = data.productId
      ? await db
          .from("products")
          .update(payload)
          .eq("id", data.productId)
          .select("id")
          .maybeSingle()
      : await db.from("products").insert(payload).select("id").single();
    if (result.error || !result.data) {
      if (data.uploadedPath) await db.storage.from(IMAGE_BUCKET).remove([data.uploadedPath]);
      if (result.error?.code === "23505") throw new Error("That SKU is already in use.");
      throw new Error("Product could not be saved.");
    }

    const newImagePath = safeImagePath(data.payload.image_url);
    let imageCleanupPending = false;
    if (previousImagePath && previousImagePath !== newImagePath) {
      const { error } = await db.storage.from(IMAGE_BUCKET).remove([previousImagePath]);
      imageCleanupPending = Boolean(error);
    }
    return {
      action: data.productId ? ("updated" as const) : ("created" as const),
      imageCleanupPending,
    };
  });

export const adjustAdminProductStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Invalid inventory adjustment.");
    const value = input as Record<string, unknown>;
    if (
      typeof value.productId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(value.productId) ||
      typeof value.delta !== "number" ||
      !Number.isInteger(value.delta) ||
      value.delta === 0 ||
      Math.abs(value.delta) > 1_000_000 ||
      !["restock", "damage", "correction"].includes(String(value.reason)) ||
      typeof value.note !== "string" ||
      value.note.trim().length < 3 ||
      value.note.trim().length > 500
    )
      throw new Error("Enter a valid quantity, reason, and note.");
    return {
      productId: value.productId,
      delta: value.delta,
      reason: value.reason,
      note: value.note.trim(),
    };
  })
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const db = context.supabase as any;
    await requireAdmin(db, context.userId);
    const { data: quantity, error } = await db.rpc("adjust_product_stock", {
      p_product_id: data.productId,
      p_delta: data.delta,
      p_reason: data.reason,
      p_note: data.note,
    });
    if (error) throw new Error(error.message || "Stock could not be adjusted.");
    return { stock_quantity: quantity as number };
  });

export const setAdminProductArchived = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object" || !("productId" in input) || !("archived" in input))
      throw new Error("Invalid product archive request.");
    const value = input as { productId: unknown; archived: unknown };
    if (
      typeof value.productId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(value.productId) ||
      typeof value.archived !== "boolean"
    )
      throw new Error("Invalid product archive request.");
    return value as { productId: string; archived: boolean };
  })
  .handler(async ({ data, context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const db = context.supabase as any;
    await requireAdmin(db, context.userId);
    const { data: product, error } = await db
      .from("products")
      .update({ archived_at: data.archived ? new Date().toISOString() : null })
      .eq("id", data.productId)
      .select("id")
      .maybeSingle();
    if (error || !product) throw new Error("Product archive status could not be changed.");
    return { archived: data.archived };
  });
