import { createFileRoute, Link } from '@tanstack/react-router';
import { useCart } from '../contexts/CartContext';
import { X, Plus, Minus, Trash2 } from 'lucide-react';

export const Route = createFileRoute('/cart')({
  component: CartPage,
});

function CartPage() {
  const { items, totalItems, totalPrice, updateQuantity, removeFromCart, clearCart } = useCart();

  if (items.length === 0) {
    return (
      <main className="bg-aquarium text-foreground font-sans antialiased min-h-screen pt-28 p-4">
        <h2 className="text-2xl font-bold text-bone mb-4">Your Cart is Empty</h2>
        <Link to="/products" className="text-leaf hover:underline">
          Browse Products
        </Link>
      </main>
    );
  }

  return (
    <main className="bg-aquarium text-foreground font-sans antialiased min-h-screen pt-28 p-4">
      <h2 className="text-2xl font-bold text-bone mb-4">Shopping Cart</h2>
      <div className="space-y-4">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-4 bg-aquarium-2 p-3 rounded-sm border border-border/40">
            <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded" />
            <div className="flex-1">
              <h3 className="font-medium text-bone">{item.name}</h3>
              <p className="text-sm text-leaf">₹{item.price.toFixed(2)} each</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))}
                className="p-1 hover:text-leaf transition-colors"
              >
                <Minus className="size-4" />
              </button>
              <span className="w-6 text-center font-mono">{item.quantity}</span>
              <button
                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                className="p-1 hover:text-leaf transition-colors"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <button
              onClick={() => removeFromCart(item.id)}
              className="p-1 text-destructive hover:text-destructive/80 transition-colors"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-6 border-t border-border/40 pt-4 flex justify-between items-center">
        <div>
          <span className="text-bone font-medium">Items:</span> {totalItems}
        </div>
        <div className="text-leaf font-bold text-xl">
          Total: ₹{totalPrice.toFixed(2)}
        </div>
      </div>
      <div className="mt-4 flex gap-4">
        <button
          onClick={clearCart}
          className="px-4 py-2 bg-destructive text-aquarium rounded-sm hover:bg-destructive/80 transition-colors"
        >
          Clear Cart
        </button>
        <Link
          to="/checkout"
          className="px-4 py-2 bg-leaf text-aquarium rounded-sm hover:bg-leaf/80 transition-colors"
        >
          Proceed to Checkout
        </Link>
      </div>
    </main>
  );
}
