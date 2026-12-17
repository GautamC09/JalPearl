import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2, ArrowLeft, ShoppingBag, ShieldCheck } from "lucide-react";
import { useCart } from "../contexts/CartContext";
import { Navbar } from "../components/Navbar";

export const Route = createFileRoute("/cart")({ component: CartPage });

function CartPage() {
  const { items, totalItems, totalPrice, updateQuantity, removeFromCart } = useCart();

  return (
    <main className="min-h-screen overflow-x-hidden bg-aquarium pb-20 pt-28 text-foreground">
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <Link
          to="/products"
          className="inline-flex min-h-10 items-center gap-2 text-sm text-stone-soft transition hover:text-leaf focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Continue shopping
        </Link>
        <header className="mt-7 border-b border-border/40 pb-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-leaf">
            Your selection
          </p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <h1 className="font-display text-4xl italic text-bone sm:text-5xl">Shopping cart</h1>
            <p className="text-sm text-stone-soft" aria-live="polite">
              {totalItems} {totalItems === 1 ? "item" : "items"}
            </p>
          </div>
        </header>

        {items.length === 0 ? (
          <section className="mx-auto flex max-w-xl flex-col items-center py-20 text-center">
            <div className="flex size-16 items-center justify-center rounded-full border border-leaf/30 bg-leaf/10 text-leaf">
              <ShoppingBag className="size-7" aria-hidden="true" />
            </div>
            <h2 className="mt-6 text-2xl font-semibold text-bone">
              Your cart is waiting for its first find
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-stone-soft">
              Browse the collection and add the plants, shrimp, and aquarium essentials you need.
            </p>
            <Link
              to="/products"
              className="mt-7 inline-flex min-h-12 items-center justify-center rounded-md bg-leaf px-6 font-semibold text-aquarium transition hover:bg-leaf/90"
            >
              Explore products
            </Link>
          </section>
        ) : (
          <div className="mt-7 grid gap-7 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <section
              aria-label="Cart items"
              className="divide-y divide-border/40 rounded-2xl border border-border/40 bg-aquarium-2/35 px-4 sm:px-6"
            >
              {items.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center"
                >
                  <img
                    src={item.image}
                    alt=""
                    className="size-24 shrink-0 rounded-xl border border-border/30 bg-aquarium object-cover sm:size-28"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="break-words text-base font-medium text-bone sm:text-lg">
                      {item.name}
                    </h2>
                    <p className="mt-1 text-sm text-stone-soft">
                      ₹{item.price.toFixed(2)} <span className="text-xs">each</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.id)}
                      className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-stone-soft transition hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                      aria-label={`Remove ${item.name} from cart`}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" /> Remove
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="inline-flex items-center rounded-lg border border-border/50 bg-aquarium">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="grid size-10 place-items-center rounded-l-lg text-bone transition hover:bg-leaf/10 hover:text-leaf disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="size-4" aria-hidden="true" />
                      </button>
                      <span
                        className="min-w-10 text-center text-sm tabular-nums text-bone"
                        aria-live="polite"
                      >
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        disabled={item.quantity >= 50}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="grid size-10 place-items-center rounded-r-lg text-bone transition hover:bg-leaf/10 hover:text-leaf disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-right font-semibold tabular-nums text-leaf">
                      ₹{(item.price * item.quantity).toFixed(2)}
                    </p>
                  </div>
                </article>
              ))}
            </section>

            <aside className="h-fit rounded-2xl border border-border/50 bg-aquarium-2/55 p-5 sm:p-6 lg:sticky lg:top-28">
              <h2 className="text-xl font-semibold text-bone">Order summary</h2>
              <div className="mt-5 space-y-3 border-b border-border/40 pb-5 text-sm">
                <div className="flex justify-between gap-3 text-stone-soft">
                  <span>Items</span>
                  <span className="text-bone">{totalItems}</span>
                </div>
                <div className="flex justify-between gap-3 text-stone-soft">
                  <span>Subtotal</span>
                  <span className="tabular-nums text-bone">₹{totalPrice.toFixed(2)}</span>
                </div>
                <div className="flex justify-between gap-3 text-stone-soft">
                  <span>Shipping</span>
                  <span className="text-bone">Confirmed after review</span>
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-5">
                <span className="font-medium text-bone">Estimated total</span>
                <span className="text-2xl font-display italic tabular-nums text-leaf">
                  ₹{totalPrice.toFixed(2)}
                </span>
              </div>
              <Link
                to="/checkout"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-md bg-leaf px-5 text-center font-semibold text-aquarium transition hover:bg-leaf/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 focus-visible:ring-offset-aquarium-2"
              >
                Continue to checkout
              </Link>
              <div className="mt-4 flex gap-2 rounded-lg border border-border/40 bg-aquarium/50 p-3 text-xs leading-5 text-stone-soft">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-leaf" aria-hidden="true" />
                <p>
                  This creates an order request. No online payment is taken; the team confirms
                  availability and arranges payment with you.
                </p>
              </div>
              <Link
                to="/products"
                className="mt-4 inline-flex min-h-10 items-center text-sm font-medium text-leaf hover:underline"
              >
                Keep browsing
              </Link>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
