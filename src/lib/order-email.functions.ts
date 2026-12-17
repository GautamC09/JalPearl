import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "../integrations/supabase/auth-middleware";

type OrderEmailEvent = "order_requested" | "order_accepted" | "order_declined";
type MailQuery = {
  eq: (column: string, value: string) => MailQuery;
  maybeSingle: () => Promise<{
    data: Record<string, unknown> | null;
    error: { message: string } | null;
  }>;
};
type AuthenticatedMailClient = {
  from: (table: "orders" | "profiles") => {
    select: (columns: string) => MailQuery;
  };
};

export const sendOrderNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (
      typeof input !== "object" ||
      input === null ||
      !("orderId" in input) ||
      !("eventType" in input)
    ) {
      throw new Error("Invalid notification request");
    }
    const { orderId, eventType } = input as { orderId: unknown; eventType: unknown };
    if (typeof orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(orderId)) {
      throw new Error("Invalid order identifier");
    }
    if (
      eventType !== "order_requested" &&
      eventType !== "order_accepted" &&
      eventType !== "order_declined"
    ) {
      throw new Error("Invalid notification type");
    }
    return { orderId, eventType } as { orderId: string; eventType: OrderEmailEvent };
  })
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as AuthenticatedMailClient;
    const { data: order, error: orderError } = await db
      .from("orders")
      .select("id,user_id,status")
      .eq("id", data.orderId)
      .maybeSingle();

    if (orderError || !order) {
      return { status: "not_found" as const };
    }

    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("role")
      .eq("id", context.userId)
      .maybeSingle();
    if (profileError) return { status: "not_allowed" as const };
    const isAdmin = profile?.role === "admin";

    if (data.eventType === "order_requested") {
      if ((order.user_id !== context.userId && !isAdmin) || order.status !== "pending_review") {
        return { status: "not_allowed" as const };
      }
    } else {
      const expectedStatus = data.eventType === "order_accepted" ? "accepted" : "declined";
      if (!isAdmin || order.status !== expectedStatus) {
        return { status: "not_allowed" as const };
      }
    }

    const { deliverOrderEmail } = await import("./order-email.server");
    return deliverOrderEmail(data.orderId, data.eventType);
  });

export const getAdminOrderEmailStatuses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => {
    if (typeof input !== "object" || input === null || !("orderIds" in input)) {
      throw new Error("Invalid order notification request");
    }
    const orderIds = (input as { orderIds: unknown }).orderIds;
    if (
      !Array.isArray(orderIds) ||
      orderIds.length > 100 ||
      orderIds.some((id) => typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id))
    ) {
      throw new Error("Invalid order identifiers");
    }
    return { orderIds: orderIds as string[] };
  })
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as AuthenticatedMailClient;
    const { data: profile, error } = await db
      .from("profiles")
      .select("role")
      .eq("id", context.userId)
      .maybeSingle();
    if (error || profile?.role !== "admin") {
      throw new Error("Administrator access required");
    }
    const { getOrderEmailStatuses } = await import("./order-email.server");
    return getOrderEmailStatuses(data.orderIds);
  });
