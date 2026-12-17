import { Link } from "@tanstack/react-router";
import { ShoppingCart, User, Menu, X, LogOut, Settings, ClipboardList } from "lucide-react";
import { useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { CartDrawer } from "./CartDrawer";
import { toast } from "sonner";

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { user, isAdmin, signOut } = useAuth();
  const { totalItems } = useCart();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      toast.success("You’re signed out.");
      return true;
    } catch {
      toast.error("Could not sign out. Please try again.");
      return false;
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 bg-aquarium/80 backdrop-blur-md border-b border-border/40">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-5 flex items-center justify-between">
          <Link to="/" className="font-display italic text-xl tracking-tight text-bone z-50">
            JalPearl
          </Link>

          <nav className="hidden md:flex gap-10 text-[10px] uppercase tracking-[0.3em] text-stone-soft font-medium">
            <Link to="/" className="hover:text-bone transition-colors [&.active]:text-bone">
              Home
            </Link>
            <Link to="/products" className="hover:text-bone transition-colors [&.active]:text-bone">
              Products
            </Link>
            <Link to="/about" className="hover:text-bone transition-colors [&.active]:text-bone">
              About
            </Link>
            <Link to="/guides" className="hover:text-bone transition-colors [&.active]:text-bone">
              Guides
            </Link>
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
                    <span className="max-w-25 truncate">{user.email?.split("@")[0]}</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-48 bg-aquarium-2 border-border/40 text-bone"
                  >
                    {isAdmin && (
                      <DropdownMenuItem
                        asChild
                        className="hover:bg-aquarium hover:text-leaf focus:bg-aquarium focus:text-leaf cursor-pointer"
                      >
                        <Link to="/admin" className="flex items-center gap-2 w-full">
                          <Settings className="size-4" />
                          Dashboard
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer hover:bg-aquarium hover:text-leaf focus:bg-aquarium focus:text-leaf"
                    >
                      <Link to="/orders" className="flex w-full items-center gap-2">
                        <ClipboardList className="size-4" />
                        My orders
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="text-destructive hover:bg-aquarium focus:bg-aquarium focus:text-destructive cursor-pointer flex items-center gap-2"
                    >
                      <LogOut className="size-4" />
                      {isSigningOut ? "Signing out…" : "Sign out"}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Link
                to="/login"
                className="text-[10px] uppercase tracking-[0.3em] text-stone-soft hover:text-bone transition-colors font-medium"
              >
                Sign In
              </Link>
            )}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Open shopping cart${totalItems ? `, ${totalItems} items` : ""}`}
              aria-haspopup="dialog"
              className="relative hover:text-leaf transition-colors flex items-center gap-1 group"
            >
              <ShoppingCart className="size-5" />
              {totalItems > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-2 bg-leaf text-aquarium text-[10px] font-bold h-4 min-w-4 px-1 rounded-full flex items-center justify-center"
                >
                  {totalItems}
                </span>
              )}
            </button>
          </div>

          <div className="flex md:hidden items-center gap-4 z-50">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsCartOpen(true);
              }}
              aria-label={`Open shopping cart${totalItems ? `, ${totalItems} items` : ""}`}
              aria-haspopup="dialog"
              className="relative text-bone hover:text-leaf transition-colors"
            >
              <ShoppingCart className="size-5" />
              {totalItems > 0 && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-2 bg-leaf text-aquarium text-[10px] font-bold h-4 min-w-4 px-1 rounded-full flex items-center justify-center"
                >
                  {totalItems}
                </span>
              )}
            </button>
            <button
              type="button"
              className="text-bone p-2"
              aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isOpen}
              onClick={() => setIsOpen(!isOpen)}
            >
              {isOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Cart Drawer */}
      <CartDrawer isOpen={isCartOpen} onClose={closeCart} />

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
              <Link
                to="/guides"
                onClick={() => setIsOpen(false)}
                className="text-lg uppercase tracking-[0.3em] text-stone-soft hover:text-bone transition-colors [&.active]:text-bone"
              >
                Guides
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
                  <Link
                    to="/orders"
                    onClick={() => setIsOpen(false)}
                    className="text-lg uppercase tracking-[0.3em] text-stone-soft transition-colors hover:text-bone"
                  >
                    My Orders
                  </Link>
                  <button
                    onClick={async () => {
                      const signedOut = await handleSignOut();
                      if (signedOut) setIsOpen(false);
                    }}
                    disabled={isSigningOut}
                    aria-busy={isSigningOut}
                    className="text-lg uppercase tracking-[0.3em] text-destructive hover:text-destructive/80 transition-colors disabled:cursor-wait disabled:opacity-60"
                  >
                    {isSigningOut ? "Signing out…" : "Sign Out"}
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
