import { Link } from '@tanstack/react-router';
import { ShoppingCart, User, Menu, X, LogOut, Settings } from 'lucide-react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { CartDrawer } from './CartDrawer';

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, isAdmin, signOut } = useAuth();
  const { totalItems, clearCart } = useCart();
  const [isCartOpen, setIsCartOpen] = useState(false);

  const handleSignOut = async () => {
    clearCart();
    await signOut();
  };

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 bg-aquarium/80 backdrop-blur-md border-b border-border/40">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-5 flex items-center justify-between">
          <Link to="/" className="font-display italic text-xl tracking-tight text-bone z-50">
            JalPearl
          </Link>
          
          <nav className="hidden md:flex gap-10 text-[10px] uppercase tracking-[0.3em] text-stone-soft font-medium">
            <Link to="/" className="hover:text-bone transition-colors [&.active]:text-bone">Home</Link>
            <Link to="/products" className="hover:text-bone transition-colors [&.active]:text-bone">Products</Link>
            <Link to="/about" className="hover:text-bone transition-colors [&.active]:text-bone">About</Link>
          </nav>

          <div className="hidden md:flex items-center gap-6 text-bone">
            {user ? (
              <>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 rounded-full border border-leaf/30 bg-leaf/10 px-4 py-2 text-xs font-medium uppercase tracking-[0.22em] text-leaf transition-colors hover:bg-leaf/15 hover:border-leaf/50"
                  >
                    <Settings className="size-4" />
                    Dashboard
                  </Link>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger className="flex items-center gap-2 hover:text-leaf transition-colors text-sm font-medium outline-none">
                    <User className="size-5" />
                    <span className="max-w-[100px] truncate">{user.email?.split('@')[0]}</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 bg-aquarium-2 border-border/40 text-bone">
                    {isAdmin && (
                      <DropdownMenuItem asChild className="hover:bg-aquarium hover:text-leaf focus:bg-aquarium focus:text-leaf cursor-pointer">
                        <Link to="/admin" className="flex items-center gap-2 w-full">
                          <Settings className="size-4" />
                          Dashboard
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={handleSignOut} className="text-destructive hover:bg-aquarium focus:bg-aquarium focus:text-destructive cursor-pointer flex items-center gap-2">
                      <LogOut className="size-4" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Link to="/login" className="text-[10px] uppercase tracking-[0.3em] text-stone-soft hover:text-bone transition-colors font-medium">
                Sign In
              </Link>
            )}
            <button onClick={() => setIsCartOpen(true)} className="relative hover:text-leaf transition-colors flex items-center gap-1 group">
              <ShoppingCart className="size-5" />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-leaf text-aquarium text-[10px] font-bold h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </button>
          </div>

          <div className="flex md:hidden items-center gap-4 z-50">
            <button className="relative text-bone hover:text-leaf transition-colors">
              <ShoppingCart className="size-5" />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-leaf text-aquarium text-[10px] font-bold h-4 min-w-[16px] px-1 rounded-full flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </button>
            <button 
              className="text-bone p-2"
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Cart Drawer */}
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

      {/* Mobile Side Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: "100%" }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-40 bg-aquarium/95 backdrop-blur-xl flex flex-col items-center justify-center md:hidden"
          >
            <nav className="flex flex-col gap-8 text-center">
              <Link
                to="/"
                onClick={() => setIsOpen(false)}
                className="text-lg uppercase tracking-[0.3em] text-stone-soft hover:text-bone transition-colors [&.active]:text-bone"
              >
                Home
              </Link>
              <Link
                to="/products"
                onClick={() => setIsOpen(false)}
                className="text-lg uppercase tracking-[0.3em] text-stone-soft hover:text-bone transition-colors [&.active]:text-bone"
              >
                Products
              </Link>
              <Link
                to="/about"
                onClick={() => setIsOpen(false)}
                className="text-lg uppercase tracking-[0.3em] text-stone-soft hover:text-bone transition-colors [&.active]:text-bone"
              >
                About
              </Link>
              
              <div className="w-12 h-px bg-border/40 mx-auto my-4" />
              
              {user ? (
                <>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setIsOpen(false)}
                      className="text-lg uppercase tracking-[0.3em] text-leaf hover:text-leaf/80 transition-colors"
                    >
                      Admin Panel
                    </Link>
                  )}
                  <button
                    onClick={async () => {
                      await handleSignOut();
                      setIsOpen(false);
                    }}
                    className="text-lg uppercase tracking-[0.3em] text-destructive hover:text-destructive/80 transition-colors"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setIsOpen(false)}
                  className="text-lg uppercase tracking-[0.3em] text-leaf hover:text-leaf/80 transition-colors"
                >
                  Sign In
                </Link>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
