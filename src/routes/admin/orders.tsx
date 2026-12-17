import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, LoaderCircle, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { getAdminOrders, resolveManualOrder } from "../../lib/orders.functions";
import { getAdminOrderEmailStatuses, sendOrderNotification } from "../../lib/order-email.functions";

export const Route = createFileRoute("/admin/orders")({
  component: AdminOrders,
});

type OrderItem = {
  product_name: string | null;
  quantity: number;
  price_at_time: number | string;
};

type OrderRow = {
  id: string;
  user_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  shipping_address: Record<string, string>;
  total_amount: number | string;
  status: string;
  created_at: string;
  order_items: OrderItem[];
};
type OrderEmailEvent = "order_requested" | "order_accepted" | "order_declined";
type OrderEmailStatus = {
  order_id: string;
  event_type: OrderEmailEvent;
  status: string;
  attempts: number;
  last_error: string | null;
};

function AdminOrders() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "pending_review" | "accepted" | "declined">(
    "pending_review",
  );
  const ordersQuery = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      return (await getAdminOrders()) as OrderRow[];
    },
    refetchInterval: 30_000,
  });

  const decisionMutation = useMutation({
    mutationFn: async ({
      orderId,
      decision,
    }: {
      orderId: string;
      decision: "accepted" | "declined";
    }) => {
      await resolveManualOrder({
        data: { orderId, decision },
      });
      let notificationStatus = "failed";
      try {
        const notification = await sendOrderNotification({
          data: {
            orderId,
            eventType: decision === "accepted" ? "order_accepted" : "order_declined",
          },
        });
        notificationStatus = notification.status;
      } catch {
        notificationStatus = "failed";
      }
      return { decision, notificationStatus };
    },
    onSuccess: async ({ decision, notificationStatus }) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-order-emails"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      const message =
        decision === "accepted" ? "Order accepted." : "Order declined and stock released.";
      if (notificationStatus === "sent") toast.success(`${message} Customer email sent.`);
      else
        toast.warning(
          `${message} The notification email could not be confirmed; retry it from this order.`,
        );
    },
    onError: () => toast.error("The order could not be updated. Refresh and try again."),
  });

  const orders = ordersQuery.data ?? [];
  const orderIds = orders.map((order) => order.id);
  const emailStatusesQuery = useQuery({
    queryKey: ["admin-order-emails", orderIds],
    queryFn: async () => getAdminOrderEmailStatuses({ data: { orderIds } }),
    enabled: orderIds.length > 0,
    refetchInterval: 30_000,
  });
  const emailStatuses = new Map(
    (emailStatusesQuery.data ?? []).map((status: OrderEmailStatus) => [
      `${status.order_id}:${status.event_type}`,
      status,
    ]),
  );
  const retryEmailMutation = useMutation({
    mutationFn: async ({ orderId, eventType }: { orderId: string; eventType: OrderEmailEvent }) =>
      sendOrderNotification({ data: { orderId, eventType } }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-order-emails"] });
      if (result.status === "sent") toast.success("Email notification sent.");
      else toast.error("Email could not be sent. Check the email configuration and try again.");
    },
    onError: () => toast.error("Email retry failed. Check the email configuration and try again."),
  });
  const pendingCount = orders.filter((order) => order.status === "pending_review").length;
  const visibleOrders = orders.filter((order) => filter === "all" || order.status === filter);

  return (
    <div className="space-y-7 sm:space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#68816e]">
            Customer orders
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#18372a] sm:text-4xl">
            Order requests
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#65786b]">
            Review customer requests, confirm availability, then accept or decline. Payment is
            handled manually outside the site.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void ordersQuery.refetch()}
          disabled={ordersQuery.isFetching}
          className="min-h-11 self-start rounded-xl border-[#dce4da] bg-white text-[#3c5946] hover:bg-[#f8faf7] sm:self-auto"
        >
          <RefreshCw className={`mr-2 size-4 ${ordersQuery.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric title="Awaiting review" value={pendingCount} description="Inventory is reserved" />
        <Metric
          title="Accepted"
          value={orders.filter((order) => order.status === "accepted").length}
          description="Payment follow-up is manual"
        />
        <Metric
          title="Declined"
          value={orders.filter((order) => order.status === "declined").length}
          description="Reserved inventory was released"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter orders">
        {(["pending_review", "accepted", "declined", "all"] as const).map((status) => (
          <Button
            key={status}
            type="button"
            size="sm"
            variant={filter === status ? "default" : "outline"}
            onClick={() => setFilter(status)}
            aria-pressed={filter === status}
            className={`min-h-10 shrink-0 rounded-xl px-4 ${filter === status ? "bg-[#285b3e] text-white hover:bg-[#214b34]" : "border-[#dce4da] bg-white text-[#526c59] hover:bg-[#f2f6f0]"}`}
          >
            {status === "all" ? "All recent" : statusLabel(status)}
          </Button>
        ))}
      </div>

      {ordersQuery.isLoading ? (
        <div
          className="flex items-center gap-3 rounded-2xl border border-[#e2e8df] bg-white px-5 py-8 text-sm text-[#65786b]"
          role="status"
          aria-live="polite"
        >
          <LoaderCircle className="size-4 animate-spin" />
          Loading order requests…
        </div>
      ) : ordersQuery.isError ? (
        <Card className="rounded-2xl border-[#e8c4b7] bg-[#fff8f5] shadow-none">
          <CardContent className="flex flex-col gap-3 py-6 text-sm text-[#713a2d] sm:flex-row sm:items-center sm:justify-between">
            <span>
              Order requests could not be loaded. Check the connection and access policies, then
              retry.
            </span>
            <Button
              variant="outline"
              className="min-h-10 self-start rounded-xl border-[#d8b5a9] bg-white text-[#713a2d]"
              onClick={() => void ordersQuery.refetch()}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : visibleOrders.length === 0 ? (
        <Card className="rounded-2xl border-[#e2e8df] bg-white shadow-none">
          <CardContent className="py-12 text-center">
            <p className="font-semibold text-[#304637]">
              No {filter === "all" ? "" : `${statusLabel(filter).toLowerCase()} `}orders
            </p>
            <p className="mt-1 text-sm text-[#5f7064]">New customer requests will appear here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              busy={decisionMutation.isPending}
              emailStatus={emailStatuses.get(`${order.id}:${eventForStatus(order.status)}`)}
              emailBusy={retryEmailMutation.isPending}
              onDecision={(decision) => decisionMutation.mutate({ orderId: order.id, decision })}
              onRetryEmail={(eventType) =>
                retryEmailMutation.mutate({ orderId: order.id, eventType })
              }
            />
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Showing up to 100 newest requests. Email failures remain recorded for an admin retry.
      </p>
    </div>
  );
}

function OrderCard({
  order,
  busy,
  onDecision,
  emailStatus,
  emailBusy,
  onRetryEmail,
}: {
  order: OrderRow;
  busy: boolean;
  onDecision: (decision: "accepted" | "declined") => void;
  emailStatus: OrderEmailStatus | undefined;
  emailBusy: boolean;
  onRetryEmail: (eventType: OrderEmailEvent) => void;
}) {
  const address = order.shipping_address ?? {};
  return (
    <Card className="overflow-hidden rounded-2xl border-[#e2e8df] bg-white shadow-[0_10px_30px_-24px_rgba(22,54,37,0.35)]">
      <CardHeader className="gap-3 border-b border-[#edf0eb] bg-[#fbfcfa] sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <CardTitle className="break-all text-base text-[#284032]">Order {order.id}</CardTitle>
          <CardDescription className="mt-1 text-[#7b887d]">
            {new Date(order.created_at).toLocaleString()}
          </CardDescription>
        </div>
        <Badge
          variant={
            order.status === "pending_review"
              ? "secondary"
              : order.status === "declined"
                ? "destructive"
                : "default"
          }
        >
          {statusLabel(order.status)}
        </Badge>
      </CardHeader>
      <CardContent className="grid gap-6 p-5 text-[#34483a] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:p-6">
        <section aria-label="Customer details">
          <h3 className="text-sm font-semibold">Customer</h3>
          <p className="mt-2 break-words text-sm">{order.customer_name || "Name not provided"}</p>
          <a
            className="mt-1 inline-block text-sm text-primary underline-offset-4 hover:underline"
            href={`tel:${encodeURIComponent(order.customer_phone ?? "")}`}
          >
            {order.customer_phone || "Phone not provided"}
          </a>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm text-[#5f7064]">
            {[address.address, address.city, address.postal_code].filter(Boolean).join(", ") ||
              "No shipping address"}
          </p>
        </section>
        <section aria-label="Requested items">
          <h3 className="text-sm font-semibold">Items</h3>
          <ul className="mt-2 space-y-2">
            {(order.order_items ?? []).map((item, index) => (
              <li
                key={`${item.product_name}-${index}`}
                className="flex justify-between gap-4 text-sm"
              >
                <span className="min-w-0 break-words text-muted-foreground">
                  {item.product_name || "Product"} × {item.quantity}
                </span>
                <span className="shrink-0">
                  ₹{(Number(item.price_at_time) * item.quantity).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t pt-3 text-sm font-semibold">
            Total <span className="float-right">₹{Number(order.total_amount).toFixed(2)}</span>
          </p>
        </section>
        {order.status === "pending_review" ? (
          <div className="space-y-2 md:self-center">
            <div className="flex flex-row gap-2 md:flex-col">
              <Button
                className="min-h-11 flex-1 md:flex-none"
                disabled={busy}
                onClick={() => onDecision("accepted")}
              >
                <Check className="mr-2 size-4" />
                Accept
              </Button>
              <Button
                className="min-h-11 flex-1 md:flex-none"
                variant="destructive"
                disabled={busy}
                onClick={() => onDecision("declined")}
              >
                <X className="mr-2 size-4" />
                Decline
              </Button>
            </div>
            {emailStatus?.status === "failed" && (
              <div className="space-y-2">
                <p role="status" className="text-sm text-destructive">
                  Store alert failed to send.
                </p>
                <Button
                  variant="outline"
                  className="min-h-10 w-full"
                  disabled={emailBusy}
                  onClick={() => onRetryEmail("order_requested")}
                >
                  {emailBusy ? (
                    <LoaderCircle className="mr-2 size-4 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 size-4" />
                  )}
                  Retry email
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-sm text-muted-foreground md:self-center">
            <p>
              {order.status === "accepted"
                ? "Arrange payment with customer."
                : "Inventory released."}
            </p>
            {emailStatus?.status === "failed" && (
              <div className="space-y-2">
                <p role="status" className="text-destructive">
                  Customer email failed to send.
                </p>
                <Button
                  variant="outline"
                  className="min-h-10"
                  disabled={emailBusy}
                  onClick={() => onRetryEmail(eventForStatus(order.status))}
                >
                  {emailBusy ? (
                    <LoaderCircle className="mr-2 size-4 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 size-4" />
                  )}
                  Retry email
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({
  title,
  value,
  description,
}: {
  title: string;
  value: number;
  description: string;
}) {
  return (
    <Card className="rounded-2xl border-[#e2e8df] bg-white shadow-[0_8px_25px_-23px_rgba(22,54,37,0.4)]">
      <CardHeader className="pb-2">
        <CardDescription className="font-medium text-[#67796b]">{title}</CardDescription>
        <CardTitle className="text-3xl tabular-nums text-[#1d3a2b]">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-[#5f7064]">{description}</CardContent>
    </Card>
  );
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function eventForStatus(status: string): OrderEmailEvent {
  if (status === "accepted") return "order_accepted";
  if (status === "declined") return "order_declined";
  return "order_requested";
}
