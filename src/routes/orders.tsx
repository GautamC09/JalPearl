import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ClipboardList, LoaderCircle, RefreshCw } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { ProtectedRoute } from "../components/auth/ProtectedRoute";
import { getMyOrders } from "../lib/orders.functions";

export const Route = createFileRoute("/orders")({ component: MyOrdersPage });

type OrderItem = {
  product_name: string | null;
  quantity: number;
  price_at_time: number | string;
};

type Order = {
  id: string;
  created_at: string;
  status: string;
  total_amount: number | string;
  order_items: OrderItem[];
};

function MyOrdersPage() {
  return (
    <ProtectedRoute>
      <OrdersContent />
    </ProtectedRoute>
  );
}

function OrdersContent() {
  const ordersQuery = useQuery({
    queryKey: ["my-orders"],
    queryFn: async () => (await getMyOrders()) as Order[],
    refetchInterval: 30_000,
  });

  return (
    <main className="min-h-screen bg-aquarium pb-20 pt-28 text-foreground">
      <Navbar />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-10">
        <Link
          to="/products"
          className="inline-flex min-h-10 items-center gap-2 text-sm text-stone-soft transition hover:text-leaf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Continue shopping
        </Link>
        <header className="mt-7 border-b border-border/40 pb-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-leaf">
            Your account
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-4xl italic text-bone sm:text-5xl">My orders</h1>
              <p className="mt-2 text-sm leading-6 text-stone-soft">
                Review your order requests and the latest status.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void ordersQuery.refetch()}
              disabled={ordersQuery.isFetching}
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border/50 px-3 text-sm text-stone-soft transition hover:border-leaf/50 hover:text-leaf disabled:opacity-50"
            >
              <RefreshCw
                className={`size-4 ${ordersQuery.isFetching ? "animate-spin" : ""}`}
                aria-hidden="true"
              />{" "}
              Refresh
            </button>
          </div>
        </header>

        {ordersQuery.isLoading ? (
          <div
            role="status"
            className="mt-8 flex items-center justify-center gap-3 rounded-xl border border-border/40 bg-aquarium-2/40 py-16 text-sm text-stone-soft"
          >
            <LoaderCircle className="size-5 animate-spin text-leaf" aria-hidden="true" /> Loading
            your orders…
          </div>
        ) : ordersQuery.isError ? (
          <section className="mt-8 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <h2 className="font-semibold text-bone">We couldn’t load your orders</h2>
            <p className="mt-2 text-sm text-stone-soft">Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => void ordersQuery.refetch()}
              className="mt-4 min-h-10 rounded-md bg-leaf px-4 text-sm font-semibold text-aquarium"
            >
              Try again
            </button>
          </section>
        ) : ordersQuery.data?.length ? (
          <section aria-label="Your orders" className="mt-7 space-y-4">
            {ordersQuery.data.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </section>
        ) : (
          <section className="mx-auto flex max-w-lg flex-col items-center py-20 text-center">
            <ClipboardList className="size-10 text-leaf" aria-hidden="true" />
            <h2 className="mt-5 text-2xl font-semibold text-bone">No orders yet</h2>
            <p className="mt-2 text-sm leading-6 text-stone-soft">
              When you send an order request, you can follow its review status here.
            </p>
            <Link
              to="/products"
              className="mt-6 inline-flex min-h-11 items-center rounded-md bg-leaf px-5 font-semibold text-aquarium"
            >
              Browse products
            </Link>
          </section>
        )}

        <p className="mt-8 rounded-xl border border-leaf/20 bg-leaf/5 p-4 text-xs leading-5 text-stone-soft">
          Order requests are reviewed by the JalPearl team. No online payment is taken; if accepted,
          the team will contact you to arrange payment and delivery.
        </p>
      </div>
    </main>
  );
}

function OrderCard({ order }: { order: Order }) {
  const status = statusInfo(order.status);
  return (
    <article className="overflow-hidden rounded-2xl border border-border/40 bg-aquarium-2/40">
      <header className="flex flex-col gap-3 border-b border-border/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-xs text-stone-soft">
            Order placed {new Date(order.created_at).toLocaleString()}
          </p>
          <p className="mt-1 break-all font-mono text-xs text-bone">Reference {order.id}</p>
        </div>
        <span
          aria-live="polite"
          className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
        >
          {status.label}
        </span>
      </header>
      <div className="p-4 sm:px-6">
        <p className="text-sm text-stone-soft">{status.description}</p>
        <ul className="mt-4 divide-y divide-border/30">
          {(order.order_items ?? []).map((item, index) => (
            <li
              key={`${item.product_name}-${index}`}
              className="flex justify-between gap-4 py-3 text-sm"
            >
              <span className="min-w-0 break-words text-bone">
                {item.product_name || "Product"}
                <span className="ml-2 text-stone-soft">× {item.quantity}</span>
              </span>
              <span className="shrink-0 tabular-nums text-stone-soft">
                ₹{(Number(item.price_at_time) * item.quantity).toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex justify-between border-t border-border/40 pt-4 font-semibold">
          <span className="text-bone">Order total</span>
          <span className="tabular-nums text-leaf">₹{Number(order.total_amount).toFixed(2)}</span>
        </div>
      </div>
    </article>
  );
}

function statusInfo(status: string) {
  switch (status) {
    case "pending_review":
      return {
        label: "Under review",
        description: "The team is checking availability and your order details.",
        className: "bg-amber-400/10 text-amber-200",
      };
    case "accepted":
      return {
        label: "Accepted",
        description:
          "Your request was accepted. The team will contact you to arrange payment and delivery.",
        className: "bg-leaf/10 text-leaf",
      };
    case "declined":
      return {
        label: "Declined",
        description:
          "The team couldn’t accept this request. Any stock reserved for it has been released.",
        className: "bg-destructive/10 text-destructive",
      };
    case "processing":
      return {
        label: "Processing",
        description: "Your order is being prepared.",
        className: "bg-sky-400/10 text-sky-200",
      };
    case "shipped":
      return {
        label: "Shipped",
        description: "Your order has been marked as shipped.",
        className: "bg-sky-400/10 text-sky-200",
      };
    case "delivered":
      return {
        label: "Delivered",
        description: "Your order has been marked as delivered.",
        className: "bg-leaf/10 text-leaf",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        description: "This order has been cancelled.",
        className: "bg-stone-soft/10 text-stone-soft",
      };
    default:
      return {
        label: status.replaceAll("_", " "),
        description: "The team is updating your order.",
        className: "bg-stone-soft/10 text-stone-soft",
      };
  }
}
