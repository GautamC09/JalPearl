import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  CheckCircle2,
  Clock3,
  PackagePlus,
  RefreshCw,
  ShoppingBag,
} from "lucide-react";
import { getAdminProducts } from "../../lib/admin-products.functions";
import { getAdminOrders } from "../../lib/orders.functions";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

type ProductRow = {
  id: string;
  name: string;
  category: string;
  status: string;
  stock_quantity: number;
  reorder_level: number;
  archived_at: string | null;
  price: number | string;
  image_url: string | null;
};

type OrderRow = {
  id: string;
  customer_name: string | null;
  total_amount: number | string;
  status: string;
  created_at: string;
  order_items: { product_name: string; quantity: number }[];
};

function AdminDashboard() {
  const queryClient = useQueryClient();
  const productsQuery = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => (await getAdminProducts()) as ProductRow[],
  });
  const ordersQuery = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => (await getAdminOrders()) as OrderRow[],
    refetchInterval: 30_000,
  });
  const products = (productsQuery.data ?? []).filter((product) => !product.archived_at);
  const orders = ordersQuery.data ?? [];
  const pendingOrders = orders.filter((order) => order.status === "pending_review");
  const lowStock = products
    .filter(
      (product) => product.stock_quantity > 0 && product.stock_quantity <= product.reorder_level,
    )
    .sort((a, b) => a.stock_quantity - b.stock_quantity);
  const outOfStock = products.filter((product) => product.stock_quantity <= 0);
  const attentionCount = lowStock.length + outOfStock.length;
  const isLoading = productsQuery.isLoading || ordersQuery.isLoading;
  const isRefreshing = productsQuery.isFetching || ordersQuery.isFetching;
  const hasError = productsQuery.isError || ordersQuery.isError;

  const refresh = async () => {
    await Promise.all([productsQuery.refetch(), ordersQuery.refetch()]);
  };

  const latestOrders = orders.slice(0, 5);
  const today = new Date();
  const dailyOrders = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setHours(0, 0, 0, 0);
    day.setDate(today.getDate() - (6 - index));
    const nextDay = new Date(day);
    nextDay.setDate(day.getDate() + 1);
    const count = orders.filter((order) => {
      const createdAt = new Date(order.created_at).getTime();
      return createdAt >= day.getTime() && createdAt < nextDay.getTime();
    }).length;
    return {
      label: day.toLocaleDateString(undefined, { weekday: "short" }),
      count,
      isToday: index === 6,
    };
  });
  const maxDailyOrders = Math.max(1, ...dailyOrders.map((day) => day.count));

  return (
    <div className="space-y-7 sm:space-y-9">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#68816e]">
            <span className="size-1.5 rounded-full bg-[#6c9a71]" aria-hidden="true" />
            Store overview
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#18372a] sm:text-4xl">
            Good to see you.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#65786b] sm:text-base">
            A clear view of what needs attention across your orders and inventory.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={isRefreshing}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#dce4da] bg-white px-4 text-sm font-semibold text-[#3c5946] shadow-sm transition hover:border-[#b6cbb8] hover:bg-[#fbfcfa] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56] disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              size={15}
              className={isRefreshing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            Refresh
          </button>
          <Link
            to="/admin/products"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#285b3e] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#214b34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56] focus-visible:ring-offset-2"
          >
            <PackagePlus size={16} aria-hidden="true" /> Add a product
          </Link>
        </div>
      </div>

      {hasError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-[#e8c4b7] bg-[#fff8f5] p-4 text-sm text-[#713a2d] sm:flex-row sm:items-center sm:justify-between"
        >
          <p>Some dashboard information could not be loaded. Retry to get the latest store data.</p>
          <button
            type="button"
            onClick={() => void refresh()}
            className="min-h-10 self-start rounded-lg px-3 font-semibold underline decoration-[#bd816b] underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a65c44] sm:self-auto"
          >
            Try again
          </button>
        </div>
      )}

      <section aria-label="Store metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Orders to review"
          value={ordersQuery.isLoading || ordersQuery.isError ? "—" : pendingOrders.length}
          detail="Awaiting your decision"
          icon={ShoppingBag}
          tone="amber"
          to="/admin/orders"
        />
        <MetricCard
          label="Products listed"
          value={productsQuery.isLoading || productsQuery.isError ? "—" : products.length}
          detail="Across your catalog"
          icon={Boxes}
          tone="green"
          to="/admin/products"
        />
        <MetricCard
          label="Low stock"
          value={productsQuery.isLoading || productsQuery.isError ? "—" : lowStock.length}
          detail="Five units or fewer"
          icon={AlertTriangle}
          tone="orange"
          to="/admin/products"
        />
        <MetricCard
          label="Out of stock"
          value={productsQuery.isLoading || productsQuery.isError ? "—" : outOfStock.length}
          detail="Items unavailable"
          icon={PackagePlus}
          tone="rose"
          to="/admin/products"
        />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.8fr)]">
        <section className="overflow-hidden rounded-3xl border border-[#e2e8df] bg-white shadow-[0_10px_30px_-24px_rgba(22,54,37,0.35)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0eb] px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-base font-semibold text-[#203b2c]">Recent orders</h2>
              <p className="mt-1 text-xs text-[#5f7064]">Latest customer requests</p>
            </div>
            <Link
              to="/admin/orders"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-[#3c704c] transition hover:bg-[#f1f6ef] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56]"
            >
              All orders <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          {ordersQuery.isLoading ? (
            <LoadingRows />
          ) : ordersQuery.isError ? (
            <p className="px-5 py-8 text-center text-sm text-[#8a5145] sm:px-6">
              Order activity is unavailable until the connection is restored.
            </p>
          ) : latestOrders.length ? (
            <div className="divide-y divide-[#edf0eb]">
              {latestOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eff4ee] text-[#52745a]">
                      <ShoppingBag size={17} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#284032]">
                        {order.customer_name?.trim() || "Customer order"}
                      </p>
                      <p className="mt-1 text-xs text-[#7b887d]">
                        {order.order_items?.length ?? 0} line item
                        {order.order_items?.length === 1 ? "" : "s"}
                        <span className="px-1.5" aria-hidden="true">
                          ·
                        </span>
                        {formatDate(order.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="ml-auto flex items-center gap-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClasses(order.status)}`}
                    >
                      {statusLabel(order.status)}
                    </span>
                    <span className="min-w-[74px] text-right text-sm font-semibold tabular-nums text-[#284032]">
                      {formatMoney(order.total_amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ShoppingBag}
              title="No orders yet"
              text="New customer requests will appear here when they check out."
              linkTo="/admin/orders"
              linkText="Open orders"
            />
          )}
        </section>

        <section className="rounded-3xl border border-[#e2e8df] bg-white p-5 shadow-[0_10px_30px_-24px_rgba(22,54,37,0.35)] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#203b2c]">Inventory health</h2>
              <p className="mt-1 text-xs text-[#5f7064]">Stock that may need a restock</p>
            </div>
            <span className="grid size-9 place-items-center rounded-xl bg-[#f5f1e8] text-[#93743f]">
              <Boxes size={17} aria-hidden="true" />
            </span>
          </div>

          {productsQuery.isLoading ? (
            <div className="mt-6 space-y-4" aria-label="Loading inventory" aria-busy="true">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-11 animate-pulse rounded-xl bg-[#f0f3ee]" />
              ))}
            </div>
          ) : productsQuery.isError ? (
            <p
              role="status"
              className="mt-6 rounded-2xl bg-[#fff8f5] p-4 text-sm leading-6 text-[#713a2d]"
            >
              Inventory could not be loaded. Refresh the dashboard to retry.
            </p>
          ) : attentionCount === 0 ? (
            <div className="mt-6 rounded-2xl bg-[#f2f7f0] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#346144]">
                <CheckCircle2 size={17} aria-hidden="true" /> Stock looks healthy
              </div>
              <p className="mt-1.5 text-xs leading-5 text-[#6c7d70]">
                No products are currently low or out of stock.
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-2">
              {[...outOfStock, ...lowStock].slice(0, 5).map((product) => (
                <div
                  key={product.id}
                  className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-[#f7f9f6]"
                >
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt=""
                      className="size-10 rounded-lg bg-[#edf1eb] object-cover"
                    />
                  ) : (
                    <span className="grid size-10 place-items-center rounded-lg bg-[#edf1eb] text-[#69806d]">
                      <Boxes size={16} aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-[#34483a]">
                      {product.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-[#5f7064]">
                      {product.category}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-right text-xs font-semibold ${product.stock_quantity <= 0 ? "text-[#a1473c]" : "text-[#936b2a]"}`}
                  >
                    {product.stock_quantity <= 0
                      ? "Out of stock"
                      : `${product.stock_quantity} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
          <Link
            to="/admin/products"
            className="mt-4 inline-flex min-h-10 w-full items-center justify-between rounded-xl border border-[#e4ebe1] px-3.5 text-sm font-semibold text-[#43664b] transition hover:bg-[#f6f9f4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56]"
          >
            Manage inventory <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>
      </div>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.8fr)]">
        <div className="rounded-3xl border border-[#e2e8df] bg-white p-5 shadow-[0_10px_30px_-24px_rgba(22,54,37,0.35)] sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#203b2c]">Order activity</h2>
              <p className="mt-1 text-xs text-[#5f7064]">
                Requests by day, within the latest 100 orders
              </p>
            </div>
            <span className="grid size-9 place-items-center rounded-xl bg-[#edf4ee] text-[#477450]">
              <CalendarDays size={17} aria-hidden="true" />
            </span>
          </div>
          {ordersQuery.isLoading ? (
            <div
              className="mt-7 h-32 animate-pulse rounded-xl bg-[#f0f3ee]"
              aria-label="Loading order activity"
              aria-busy="true"
            />
          ) : ordersQuery.isError ? (
            <p
              role="status"
              className="mt-7 rounded-xl bg-white/70 p-4 text-sm leading-6 text-[#713a2d]"
            >
              Order activity could not be loaded. Refresh to retry.
            </p>
          ) : (
            <div
              className="mt-6 grid grid-cols-7 gap-2 sm:gap-4"
              role="img"
              aria-label={`Order counts by day: ${dailyOrders.map((day) => `${day.label} ${day.count}`).join(", ")}`}
            >
              {dailyOrders.map((day) => (
                <div key={day.label} className="flex min-w-0 flex-col items-center gap-2.5">
                  <span className="text-xs font-semibold tabular-nums text-[#65776a]">
                    {day.count}
                  </span>
                  <div className="flex h-24 w-full items-end justify-center rounded-xl bg-[#f5f7f3] p-1.5 sm:h-28 sm:p-2">
                    <div
                      className={`w-full max-w-10 rounded-lg transition-[height] ${day.isToday ? "bg-[#3f7650]" : "bg-[#a7c5a8]"}`}
                      style={{
                        height: `${day.count === 0 ? 4 : Math.max(12, (day.count / maxDailyOrders) * 100)}%`,
                      }}
                      title={`${day.count} order${day.count === 1 ? "" : "s"}`}
                    />
                  </div>
                  <span
                    className={`text-[11px] ${day.isToday ? "font-bold text-[#315e3f]" : "text-[#5f7064]"}`}
                  >
                    {day.isToday ? "Today" : day.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-[#e6eee3] p-5 sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#64806a]">
            Quick actions
          </p>
          <div className="mt-4 space-y-2.5">
            <QuickAction
              to="/admin/orders"
              icon={Clock3}
              title="Review new orders"
              text={`${pendingOrders.length} awaiting a decision`}
            />
            <QuickAction
              to="/admin/products"
              icon={PackagePlus}
              title="Update the catalog"
              text="Add products or adjust stock"
            />
            <QuickAction
              to="/admin/guides"
              icon={ArrowUpRight}
              title="Care guides"
              text="The guide editor is not available yet"
            />
          </div>
          <p className="mt-4 border-t border-[#cbd9c9] pt-3 text-[11px] leading-5 text-[#75887a]">
            Orders shown on this page are limited to the latest 100 records.
          </p>
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  to,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: typeof ShoppingBag;
  tone: "amber" | "green" | "orange" | "rose";
  to: "/admin/orders" | "/admin/products";
}) {
  const tones = {
    amber: "bg-[#f7f0df] text-[#92723a]",
    green: "bg-[#eaf2e8] text-[#4f7957]",
    orange: "bg-[#f7eee3] text-[#9a6a34]",
    rose: "bg-[#f7e9e5] text-[#a45545]",
  };
  return (
    <Link
      to={to}
      className="group rounded-2xl border border-[#e2e8df] bg-white p-4 shadow-[0_8px_25px_-23px_rgba(22,54,37,0.4)] transition hover:-translate-y-0.5 hover:border-[#c6d7c5] hover:shadow-[0_14px_28px_-22px_rgba(22,54,37,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56] sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-[#67796b]">{label}</span>
        <span className={`grid size-9 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon size={17} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums text-[#1d3a2b]">
        {value}
      </p>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <p className="text-xs text-[#5f7064]">{detail}</p>
        <ArrowUpRight
          size={15}
          className="text-[#9aab9a] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#477450]"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}

function QuickAction({
  to,
  icon: Icon,
  title,
  text,
}: {
  to: "/admin/orders" | "/admin/products" | "/admin/guides";
  icon: typeof Clock3;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="group flex min-h-[68px] items-center gap-3 rounded-xl bg-white/75 px-3.5 py-3 transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56]"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#edf3eb] text-[#4d7555]">
        <Icon size={16} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-[#304b37]">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-[#5f7064]">{text}</span>
      </span>
      <ArrowRight
        size={15}
        className="shrink-0 text-[#5f7064] transition group-hover:translate-x-0.5 group-hover:text-[#477450]"
        aria-hidden="true"
      />
    </Link>
  );
}

function EmptyState({
  icon: Icon,
  title,
  text,
  linkTo,
  linkText,
}: {
  icon: typeof ShoppingBag;
  title: string;
  text: string;
  linkTo: "/admin/orders";
  linkText: string;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-[#edf4ee] text-[#5d8063]">
        <Icon size={20} aria-hidden="true" />
      </span>
      <h3 className="mt-3 text-sm font-semibold text-[#304637]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-5 text-[#5f7064]">{text}</p>
      <Link
        to={linkTo}
        className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#3c704c] hover:bg-[#f1f6ef] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4b7c56]"
      >
        {linkText} <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="divide-y divide-[#edf0eb]" aria-label="Loading recent orders" aria-busy="true">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="flex items-center gap-3.5 px-5 py-4 sm:px-6">
          <div className="size-10 animate-pulse rounded-xl bg-[#edf1eb]" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-1/3 animate-pulse rounded bg-[#edf1eb]" />
            <div className="h-2.5 w-1/2 animate-pulse rounded bg-[#f1f3ef]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function statusLabel(status: string) {
  if (status === "pending_review") return "Needs review";
  if (status === "accepted") return "Accepted";
  if (status === "declined") return "Declined";
  return status.replaceAll("_", " ");
}

function statusClasses(status: string) {
  if (status === "pending_review") return "bg-[#fbf1dc] text-[#8c672b]";
  if (status === "accepted") return "bg-[#eaf3e9] text-[#48704e]";
  if (status === "declined") return "bg-[#f7e9e5] text-[#9b5144]";
  return "bg-[#eef0ed] text-[#68766c]";
}

function formatDate(date: string) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Date unavailable";
  return value.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatMoney(amount: number | string) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}
