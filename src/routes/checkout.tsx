import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { CheckCircle2, LoaderCircle, ShieldCheck } from "lucide-react";
import { useCart } from "../contexts/CartContext";
import { ProtectedRoute } from "../components/auth/ProtectedRoute";
import { sendOrderNotification } from "../lib/order-email.functions";
import { requestManualOrder } from "../lib/orders.functions";
import { Navbar } from "../components/Navbar";

export const Route = createFileRoute("/checkout")({
  component: CheckoutPage,
});

type CheckoutFields = {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
};

const initialFields: CheckoutFields = {
  fullName: "",
  phone: "",
  address: "",
  city: "",
  postalCode: "",
};

function CheckoutPage() {
  return (
    <ProtectedRoute>
      <CheckoutContents />
    </ProtectedRoute>
  );
}

function CheckoutContents() {
  const { items, totalItems, totalPrice, clearCart } = useCart();
  const [fields, setFields] = useState(initialFields);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completedOrder, setCompletedOrder] = useState<{
    id: string;
    total: number;
    notificationWarning: boolean;
  } | null>(null);
  const requestId = useRef<string | null>(null);

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || items.length === 0) return;

    setSubmitting(true);
    setError("");
    requestId.current ??= crypto.randomUUID();

    let response: Awaited<ReturnType<typeof requestManualOrder>>;
    try {
      response = await requestManualOrder({
        data: {
          requestId: requestId.current,
          customerName: fields.fullName,
          customerPhone: fields.phone,
          shippingAddress: {
            address: fields.address,
            city: fields.city,
            postal_code: fields.postalCode,
          },
          items: items.map((item) => ({ product_id: item.id, quantity: item.quantity })),
        },
      });
    } catch {
      setSubmitting(false);
      setError("We could not submit your order request. Please try again in a moment.");
      return;
    }

    if (response.error) {
      setSubmitting(false);
      setError(toCustomerError(response.error));
      return;
    }

    if (!response.result) {
      setSubmitting(false);
      setError(
        "We could not confirm your order request. Please check with the team before retrying.",
      );
      return;
    }
    const result = response.result as { order_id: string; total_amount: number | string };
    let notificationWarning = false;
    try {
      const notification = await sendOrderNotification({
        data: { orderId: result.order_id, eventType: "order_requested" },
      });
      notificationWarning = notification.status !== "sent";
    } catch {
      notificationWarning = true;
    }
    setSubmitting(false);
    setCompletedOrder({
      id: result.order_id,
      total: Number(result.total_amount),
      notificationWarning,
    });
    clearCart();
  }

  if (completedOrder) {
    return (
      <main className="min-h-screen bg-aquarium px-4 pb-16 pt-28 text-foreground sm:px-6">
        <Navbar />
        <section className="mx-auto max-w-2xl rounded-2xl border border-leaf/30 bg-aquarium-2/50 p-6 text-center shadow-xl sm:p-10">
          <CheckCircle2 className="mx-auto size-12 text-leaf" aria-hidden="true" />
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.25em] text-leaf">
            Request received
          </p>
          <h1 className="mt-2 text-3xl font-bold text-bone">Your order is under review</h1>
          <p className="mx-auto mt-4 max-w-xl text-stone-soft">
            We have reserved the listed items while the team reviews availability. No payment has
            been taken. The team will contact you to confirm the order and arrange payment manually.
          </p>
          {completedOrder.notificationWarning && (
            <p
              role="status"
              className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-left text-sm text-amber-100"
            >
              Your order is saved, but the store email alert could not be confirmed. The team can
              still see your request in its order dashboard; please contact the store if you do not
              hear back.
            </p>
          )}
          <div className="mt-7 rounded-xl border border-border/40 bg-aquarium px-4 py-4 text-left">
            <p className="text-sm text-stone-soft">Order reference</p>
            <p className="mt-1 break-all font-mono text-sm text-bone">{completedOrder.id}</p>
            <p className="mt-3 text-sm text-stone-soft">Order total</p>
            <p className="mt-1 text-xl font-semibold text-leaf">
              ₹{completedOrder.total.toFixed(2)}
            </p>
          </div>
          <Link
            to="/products"
            className="mt-7 inline-flex min-h-11 items-center justify-center rounded-md bg-leaf px-6 py-3 font-semibold text-aquarium hover:bg-leaf/90"
          >
            Continue browsing
          </Link>
        </section>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="min-h-screen bg-aquarium px-4 pb-16 pt-28 text-foreground">
        <Navbar />
        <section className="mx-auto max-w-xl rounded-2xl border border-border/40 bg-aquarium-2/40 p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-bone">Your cart is empty</h1>
          <p className="mt-2 text-stone-soft">
            Add some products before submitting an order request.
          </p>
          <Link
            to="/products"
            className="mt-6 inline-flex min-h-11 items-center rounded-md bg-leaf px-5 py-3 font-semibold text-aquarium"
          >
            Browse products
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-aquarium px-4 pb-16 pt-28 text-foreground sm:px-6">
      <Navbar />
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(18rem,0.75fr)] lg:gap-8">
        <section className="rounded-2xl border border-border/40 bg-aquarium-2/40 p-5 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-leaf">
            Order request
          </p>
          <h1 className="mt-2 text-3xl font-bold text-bone">Where should we send it?</h1>
          <p className="mt-3 text-sm leading-6 text-stone-soft">
            Submit your details for review. We will confirm the order and arrange payment with you
            separately.
          </p>

          <form onSubmit={submitOrder} className="mt-7 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Full name"
                id="checkout-name"
                value={fields.fullName}
                maxLength={120}
                autoComplete="name"
                onChange={(value) => setFields({ ...fields, fullName: value })}
                required
              />
              <Field
                label="Phone number"
                id="checkout-phone"
                type="tel"
                value={fields.phone}
                maxLength={32}
                autoComplete="tel"
                onChange={(value) => setFields({ ...fields, phone: value })}
                required
              />
              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-address"
                  className="mb-1.5 block text-sm font-medium text-bone"
                >
                  Street address
                </label>
                <textarea
                  id="checkout-address"
                  value={fields.address}
                  onChange={(event) => setFields({ ...fields, address: event.target.value })}
                  maxLength={500}
                  autoComplete="street-address"
                  required
                  rows={3}
                  className="min-h-28 w-full resize-y rounded-md border border-border/50 bg-background px-3 py-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                />
              </div>
              <Field
                label="City"
                id="checkout-city"
                value={fields.city}
                maxLength={120}
                autoComplete="address-level2"
                onChange={(value) => setFields({ ...fields, city: value })}
                required
              />
              <Field
                label="Postal code"
                id="checkout-postal"
                value={fields.postalCode}
                maxLength={24}
                autoComplete="postal-code"
                onChange={(value) => setFields({ ...fields, postalCode: value })}
                required
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <div className="rounded-xl border border-leaf/20 bg-leaf/5 p-4 text-sm leading-6 text-stone-soft">
              <ShieldCheck className="mr-2 inline size-4 text-leaf" aria-hidden="true" />
              This submits an order request only. Payment is not collected online; inventory is
              reserved pending review.
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-leaf px-5 py-3 font-semibold text-aquarium transition hover:bg-leaf/90 disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:min-w-56"
            >
              {submitting && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
              {submitting ? "Submitting request…" : "Request order"}
            </button>
          </form>
        </section>

        <aside className="h-fit rounded-2xl border border-border/40 bg-aquarium-2/40 p-5 sm:p-7 lg:sticky lg:top-24">
          <h2 className="text-xl font-bold text-bone">Order summary</h2>
          <p className="mt-1 text-sm text-stone-soft">
            {totalItems} {totalItems === 1 ? "item" : "items"}
          </p>
          <ul className="mt-5 divide-y divide-border/30">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="break-words text-bone">{item.name}</p>
                  <p className="mt-1 text-stone-soft">Quantity {item.quantity}</p>
                </div>
                <p className="shrink-0 text-leaf">₹{(item.price * item.quantity).toFixed(2)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between border-t border-border/40 pt-4 text-lg font-bold">
            <span className="text-bone">Estimated total</span>
            <span className="text-leaf">₹{totalPrice.toFixed(2)}</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-stone-soft">
            Final price and availability are confirmed by the team before payment.
          </p>
          <Link
            to="/cart"
            className="mt-5 inline-flex min-h-11 items-center text-sm font-medium text-leaf hover:underline"
          >
            Back to cart
          </Link>
        </aside>
      </div>
    </main>
  );
}

function Field({
  label,
  id,
  value,
  onChange,
  type = "text",
  maxLength,
  autoComplete,
  required = false,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  maxLength: number;
  autoComplete: string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-bone">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        autoComplete={autoComplete}
        required={required}
        className="min-h-11 w-full rounded-md border border-border/50 bg-background px-3 py-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-leaf"
      />
    </div>
  );
}

function toCustomerError(message: string) {
  if (message.toLowerCase().includes("stock") || message.toLowerCase().includes("unavailable")) {
    return "One or more items are no longer available in the requested quantity. Please update your cart and try again.";
  }
  if (
    message.toLowerCase().includes("quantity") ||
    message.toLowerCase().includes("price") ||
    message.toLowerCase().includes("invalid cart items")
  ) {
    return "A cart item has invalid product details. Remove it and add it again, or contact the store for help.";
  }
  if (
    message.toLowerCase().includes("complete shipping address") ||
    message.toLowerCase().includes("valid")
  ) {
    return "Please check your contact and shipping details and try again.";
  }
  return "We could not submit your order request. Please try again in a moment.";
}
