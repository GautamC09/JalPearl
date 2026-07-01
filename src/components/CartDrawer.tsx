import { motion, AnimatePresence } from 'framer-motion';
import { X, Minus, Plus, Trash2, ShoppingCart } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { Link } from '@tanstack/react-router';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { items, totalItems, totalPrice, updateQuantity, removeFromCart, clearCart } = useCart();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, x: '100%' }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: '100%' }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="fixed inset-0 z-50 flex justify-end bg-aquarium/90 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            className="w-full max-w-md h-full bg-aquarium-2 border-l border-border/40 p-6 flex flex-col"
            onClick={(e) => e.stopPropagation()}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-display italic text-bone">Your Cart</h2>
              <button onClick={onClose} className="p-2 rounded-full hover:bg-aquarium/60 transition-colors">
                <X className="size-5 text-bone" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-stone-soft">
                <p className="text-center">Your cart is empty.</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-4">
                {items.map((item) => (
                  <div key={item.id} className="flex items-center gap-4 border-b border-border/30 pb-3">
                    <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded-sm" />
                    <div className="flex-1">
                      <h3 className="font-medium text-bone">{item.name}</h3>
                      <p className="text-xs text-stone-soft">₹{item.price.toFixed(2)} each</p>
                      <div className="flex items-center mt-2">
                        <button onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1))} className="p-1 hover:text-bone transition-colors">
                          <Minus className="size-4" />
                        </button>
                        <span className="px-2 text-sm">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="p-1 hover:text-bone transition-colors">
                          <Plus className="size-4" />
                        </button>
                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="ml-2 p-1 hover:text-destructive transition-colors"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-border/30 pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="text-sm font-medium text-stone-soft">Items:</span>
                <span className="font-medium text-bone">{totalItems}</span>
              </div>
              <div className="flex justify-between items-center mb-6">
                <span className="text-sm font-medium text-stone-soft">Total:</span>
                <span className="text-xl font-display italic text-bone">₹{totalPrice.toFixed(2)}</span>
              </div>
              <div className="flex gap-3">
                <Link
                  to="/checkout"
                  onClick={clearCart}
                  className="flex-1 text-center bg-leaf text-aquarium hover:bg-leaf/80 py-3 rounded-sm font-semibold"
                >
                  Proceed to Checkout
                </Link>
                <button
                  onClick={clearCart}
                  className="flex-1 text-center bg-bone text-aquarium hover:bg-bone/80 py-3 rounded-sm font-semibold"
                >
                  Clear Cart
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
