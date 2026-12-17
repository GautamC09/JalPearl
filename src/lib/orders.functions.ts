/* eslint-disable @typescript-eslint/no-explicit-any -- The generated Supabase Database type currently has no table/function entries; operations execute through the user-scoped RLS client. */
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";

type ManualOrderInput = {
  requestId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: { address: string; city: string; postal_code: string };
  items: { product_id: string; quantity: number }[];
};

function validateManualOrder(input: unknown): ManualOrderInput {
  if (!input || typeof input !== "object") throw new Error("Invalid order request.");
  const value = input as Record<string, unknown>;
  const address = value.shippingAddress as Record<string, unknown> | null;
  const items = value.items;
  if (
    typeof value.requestId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(value.requestId) ||
    typeof value.customerName !== "string" ||
    value.customerName.trim().length < 2 ||
    value.customerName.length > 120 ||
    typeof value.customerPhone !== "string" ||
    value.customerPhone.trim().length < 8 ||
    value.customerPhone.length > 32 ||
    !address ||
    typeof address.address !== "string" ||
    address.address.trim().length < 3 ||
    address.address.length > 500 ||
    typeof address.city !== "string" ||
    address.city.trim().length < 2 ||
    address.city.length > 120 ||
    typeof address.postal_code !== "string" ||
    address.postal_code.trim().length < 3 ||
    address.postal_code.length > 24 ||
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > 50 ||
    items.some(
      (item) =>
        !item ||
        typeof item !== "object" ||
        typeof item.product_id !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(item.product_id) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 100,
    )
  ) {
    throw new Error("Invalid order request.");
  }
  return value as ManualOrderInput;
}

export const requestManualOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(validateManualOrder)
  .handler(async ({ data, context }) => {
    const db = context.supabase as any;
    const { data: result, error } = await db.rpc("request_manual_order", {
      p_request_id: data.requestId,
      p_customer_name: data.customerName.trim(),
      p_customer_phone: data.customerPhone.trim(),
      p_shipping_address: {
        address: data.shippingAddress.address.trim(),
        city: data.shippingAddress.city.trim(),
        postal_code: data.shippingAddress.postal_code.trim(),
      },
      p_items: data.items,
    });
    if (error) {
      const message = error.message.toLowerCase();
      return {
        result: null,
        error:
          message.includes("stock") || message.includes("unavailable")
            ? "stock unavailable"
            : message.includes("quantity") || message.includes("price")
              ? "invalid cart items"
              : message.includes("address") || message.includes("valid")
                ? "invalid shipping details"
                : "order request failed",
      };
    }
    return { result, error: null };
  });

export const getAdminOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const db = context.supabase as any;
    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("role")
      .eq("id", context.userId)
      .maybeSingle();
    if (profileError || profile?.role !== "admin")
      throw new Error("Administrator access required.");
    const { data, error } = await db
      .from("orders")
      .select("*, order_items(product_name, quantity, price_at_time)")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Orders could not be loaded.");
    return data ?? [];
  });

export const getMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const db = context.supabase as any;
    const { data, error } = await db
      .from("orders")
      .select(
        "id, created_at, status, total_amount, order_items(product_name, quantity, price_at_time)",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error("Your order history could not be loaded.");
    return data ?? [];
  });

export const resolveManualOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Invalid order decision.");
    const value = input as Record<string, unknown>;
    if (
      typeof value.orderId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(value.orderId) ||
      (value.decision !== "accepted" && value.decision !== "declined")
    ) {
      throw new Error("Invalid order decision.");
    }
    return { orderId: value.orderId, decision: value.decision } as {
      orderId: string;
      decision: "accepted" | "declined";
    };
  })
  .handler(async ({ data, context }) => {
    const { error } = await (context.supabase as any).rpc("resolve_manual_order", {
      p_order_id: data.orderId,
      p_decision: data.decision,
    });
    if (error) throw new Error("Order could not be updated.");
    return { success: true };
  });
