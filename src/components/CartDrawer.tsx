import { motion, AnimatePresence } from "framer-motion";
import { X, Minus, Plus, Trash2, ShoppingCart } from "lucide-react";
import { useCart } from "../contexts/CartContext";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { items, totalItems, totalPrice, updateQuantity, removeFromCart } = useCart();
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    returnFocusRef.current = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], [tabindex="0"]',
        ),
      ];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === dialogRef.current)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-aquarium/75 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            tabIndex={-1}
            className="flex h-full w-full max-w-lg flex-col border-l border-border/50 bg-aquarium-2 p-5 text-foreground shadow-2xl sm:p-7"
            onClick={(event) => event.stopPropagation()}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <div className="mb-5 flex items-center justify-between border-b border-border/40 pb-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-leaf">
                  Your selection
                </p>
                <h2 id="cart-drawer-title" className="mt-1 text-2xl font-display italic text-bone">
                  Shopping cart
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close shopping cart"
                className="rounded-full p-2 text-stone-soft transition hover:bg-aquarium/60 hover:text-bone focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center text-stone-soft">
                <ShoppingCart className="size-9 text-leaf/70" aria-hidden="true" />
                <p className="mt-4 font-medium text-bone">Your cart is empty</p>
                <p className="mt-1 max-w-xs text-sm">
                  Explore the collection and add something for your aquarium.
                </p>
                <Link
                  to="/products"
                  onClick={onClose}
                  className="mt-5 inline-flex min-h-11 items-center rounded-md bg-leaf px-5 font-semibold text-aquarium transition hover:bg-leaf/90"
                >
                  Browse products
                </Link>
              </div>
            ) : (
              <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain pr-1">
                {items.map((item) => (
                  <article key={item.id} className="flex gap-4 border-b border-border/30 pb-4">
                    <img
                      src={item.image}
                      alt=""
                      className="size-20 shrink-0 rounded-lg border border-border/30 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-medium leading-snug text-bone">{item.name}</h3>
                      <p className="mt-1 text-sm text-stone-soft">₹{item.price.toFixed(2)} each</p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="rounded-md border border-border/50 p-2 text-bone transition hover:border-leaf/50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="size-4" aria-hidden="true" />
                        </button>
                        <span
                          className="min-w-7 text-center text-sm tabular-nums text-bone"
                          aria-live="polite"
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          disabled={item.quantity >= 50}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="rounded-md border border-border/50 p-2 text-bone transition hover:border-leaf/50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          aria-label={`Remove ${item.name} from cart`}
                          className="ml-auto rounded-md p-2 text-stone-soft transition hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-2 text-right text-sm font-semibold text-leaf">
                        ₹{(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="border-t border-border/40 pt-5">
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="text-stone-soft">Items ({totalItems})</span>
                <span className="font-medium text-bone">{totalItems}</span>
              </div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold text-bone">Subtotal</span>
                <span className="text-2xl font-display italic text-leaf">
                  ₹{totalPrice.toFixed(2)}
                </span>
              </div>
              <p className="mb-5 text-xs leading-5 text-stone-soft">
                Shipping and availability are confirmed by our team. No payment is collected at
                checkout.
              </p>
              <div className="grid gap-3">
                <Link
                  to="/checkout"
                  onClick={onClose}
                  aria-disabled={items.length === 0}
                  className={`flex min-h-12 items-center justify-center rounded-md px-4 py-3 text-center font-semibold transition ${items.length ? "bg-leaf text-aquarium hover:bg-leaf/90" : "pointer-events-none bg-border text-stone-soft"}`}
                >
                  Continue to order request
                </Link>
              </div>
              {items.length > 0 && (
                <Link
                  to="/cart"
                  onClick={onClose}
                  className="mt-4 inline-flex min-h-10 w-full items-center justify-center text-sm font-medium text-leaf transition hover:underline"
                >
                  View full cart
                </Link>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
