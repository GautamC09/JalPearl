type OrderEmailEvent = "order_requested" | "order_accepted" | "order_declined";
type OutboxRow = {
  id: string;
  status: "pending" | "sending" | "sent" | "failed";
  attempts: number;
  updated_at: string;
};
type OrderRow = {
  id: string;
  user_id: string;
  status: string;
  total_amount: string | number;
  customer_name: string | null;
  customer_phone: string | null;
  shipping_address: Record<string, unknown>;
};
type ItemRow = {
  product_name: string | null;
  quantity: number;
  price_at_time: string | number;
};
type ProfileRow = { email: string };
export type OrderEmailStatus = {
  order_id: string;
  event_type: OrderEmailEvent;
  status: string;
  attempts: number;
  last_error: string | null;
};

const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseUrl = () => process.env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL;

export async function getOrderEmailStatuses(orderIds: string[]) {
  const url = supabaseUrl();
  const key = serviceKey();
  if (!url || !key || orderIds.length === 0) return [] as OrderEmailStatus[];
  const query = new URLSearchParams({
    select: "order_id,event_type,status,attempts,last_error",
    order_id: `in.(${orderIds.join(",")})`,
  });
  return supabaseRest<OrderEmailStatus[]>(url, key, "order_email_outbox", query);
}

export async function deliverOrderEmail(orderId: string, eventType: OrderEmailEvent) {
  const url = supabaseUrl();
  const key = serviceKey();
  if (!url || !key) return { status: "failed" as const, reason: "server_configuration" as const };

  const eventQuery = new URLSearchParams({
    select: "id,status,attempts,updated_at",
    order_id: `eq.${orderId}`,
    event_type: `eq.${eventType}`,
  });
  const events = await supabaseRest<OutboxRow[]>(url, key, "order_email_outbox", eventQuery);
  const event = events[0];
  if (!event) return { status: "missing" as const };
  if (event.status === "sent") return { status: "sent" as const };
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const staleSending =
    event.status === "sending" && Date.parse(event.updated_at) < Date.parse(staleBefore);
  if (event.status === "sending" && !staleSending) return { status: "busy" as const };

  const claimQuery = new URLSearchParams({
    select: "id",
    id: `eq.${event.id}`,
    ...(staleSending
      ? { status: "eq.sending", updated_at: `lt.${staleBefore}` }
      : { status: "in.(pending,failed)" }),
  });
  const claimed = await supabaseRest<OutboxRow[]>(
    url,
    key,
    "order_email_outbox",
    claimQuery,
    "PATCH",
    {
      status: "sending",
      attempts: event.attempts + 1,
      last_error: null,
      updated_at: new Date().toISOString(),
    },
  );
  if (claimed.length === 0) return { status: "busy" as const };

  try {
    const orderQuery = new URLSearchParams({ select: "*", id: `eq.${orderId}`, limit: "1" });
    const orders = await supabaseRest<OrderRow[]>(url, key, "orders", orderQuery);
    const order = orders[0];
    if (!order) throw new Error("order_missing");

    const itemQuery = new URLSearchParams({
      select: "product_name,quantity,price_at_time",
      order_id: `eq.${orderId}`,
      order: "created_at.asc",
    });
    const items = await supabaseRest<ItemRow[]>(url, key, "order_items", itemQuery);
    const profileQuery = new URLSearchParams({
      select: "email",
      id: `eq.${order.user_id}`,
      limit: "1",
    });
    const profiles = await supabaseRest<ProfileRow[]>(url, key, "profiles", profileQuery);
    const customerEmail = profiles[0]?.email;
    const adminEmail = process.env.ORDER_ADMIN_EMAIL;
    const fromEmail = process.env.ORDER_FROM_EMAIL;
    const apiKey = process.env.BREVO_API_KEY;

    if (!apiKey || !adminEmail || !fromEmail) throw new Error("email_configuration_missing");
    if (!customerEmail) throw new Error("customer_email_missing");

    const customerName = order.customer_name || "Customer";
    const isRequest = eventType === "order_requested";
    const recipient = isRequest ? adminEmail : customerEmail;
    const subjectAction =
      eventType === "order_requested"
        ? "New order request"
        : eventType === "order_accepted"
          ? "Your order request was accepted"
          : "Your order request was declined";
    const safeOrderId = escapeHtml(order.id);
    const itemRows = items
      .map(
        (item) =>
          `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(item.product_name || "Product")} × ${item.quantity}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right">₹${(Number(item.price_at_time) * item.quantity).toFixed(2)}</td></tr>`,
      )
      .join("");
    const address = order.shipping_address || {};
    const addressText = [address.address, address.city, address.postal_code]
      .filter((part): part is string => typeof part === "string" && part.length > 0)
      .join(", ");
    const details = isRequest
      ? `<p><strong>Customer:</strong> ${escapeHtml(customerName)}</p><p><strong>Phone:</strong> ${escapeHtml(order.customer_phone || "")}</p><p><strong>Ship to:</strong> ${escapeHtml(addressText)}</p>`
      : `<p>Hello ${escapeHtml(customerName)},</p><p>${eventType === "order_accepted" ? "The JalPearl team has accepted your order request. We will contact you to arrange payment and delivery." : "The JalPearl team could not accept this order request. Any reserved stock has been released."}</p>`;
    const htmlContent = `<main style="font-family:Arial,sans-serif;color:#18302a;max-width:640px;margin:auto"><h1 style="color:#235c4b">${subjectAction}</h1><p>Order reference: <strong>${safeOrderId}</strong></p>${details}<table style="width:100%;border-collapse:collapse"><tbody>${itemRows}</tbody></table><p style="text-align:right;font-size:18px"><strong>Total: ₹${Number(order.total_amount).toFixed(2)}</strong></p><p style="color:#66746e;font-size:12px">No online payment was collected.</p></main>`;
    const textContent = [
      subjectAction,
      `Order reference: ${order.id}`,
      `Customer: ${customerName}`,
      ...(isRequest ? [`Phone: ${order.customer_phone || ""}`, `Ship to: ${addressText}`] : []),
      ...items.map((item) => `${item.product_name || "Product"} × ${item.quantity}`),
      `Total: INR ${Number(order.total_amount).toFixed(2)}`,
      "No online payment was collected.",
    ].join("\n");

    const brevoResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "api-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: process.env.ORDER_FROM_NAME || "JalPearl", email: fromEmail },
        to: [{ email: recipient }],
        replyTo: { email: isRequest ? customerEmail : adminEmail },
        subject: `${subjectAction} · ${order.id.slice(0, 8)}`,
        htmlContent,
        textContent,
      }),
      signal: AbortSignal.timeout(15_000),
    });

    if (!brevoResponse.ok) throw new Error(`brevo_http_${brevoResponse.status}`);

    await updateOutbox(url, key, event.id, {
      status: "sent",
      sent_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_error: null,
    });
    return { status: "sent" as const };
  } catch (error) {
    const reason =
      error instanceof Error && /^brevo_http_\d+$/.test(error.message)
        ? error.message
        : error instanceof Error && error.message === "email_configuration_missing"
          ? "email_configuration_missing"
          : error instanceof Error && error.message === "customer_email_missing"
            ? "customer_email_missing"
            : "email_delivery_failed";
    await updateOutbox(url, key, event.id, {
      status: "failed",
      last_error: reason,
      updated_at: new Date().toISOString(),
    });
    return { status: "failed" as const, reason };
  }
}

async function updateOutbox(
  url: string,
  key: string,
  eventId: string,
  patch: Record<string, unknown>,
) {
  const query = new URLSearchParams({ id: `eq.${eventId}` });
  await supabaseRest<unknown[]>(url, key, "order_email_outbox", query, "PATCH", patch);
}

async function supabaseRest<T>(
  url: string,
  key: string,
  table: string,
  query: URLSearchParams,
  method: "GET" | "PATCH" = "GET",
  body?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${table}?${query.toString()}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      accept: "application/json",
      ...(method === "PATCH"
        ? { "content-type": "application/json", prefer: "return=representation" }
        : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`database_http_${response.status}`);
  return (await response.json()) as T;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}
