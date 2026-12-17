import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./AuthContext";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  totalItems: number;
  totalPrice: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const GUEST_CART_KEY = "jalpearl:cart:guest:v1";
const MAX_ITEM_QUANTITY = 50;

function storageKey(userId: string | null) {
  return userId ? `jalpearl:cart:user:${userId}:v1` : GUEST_CART_KEY;
}

function readCart(key: string): CartItem[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(stored)) return [];
    const byId = new Map<string, CartItem>();
    for (const value of stored) {
      if (!value || typeof value !== "object") continue;
      const item = value as Partial<CartItem>;
      if (
        typeof item.id !== "string" ||
        !item.id ||
        typeof item.name !== "string" ||
        typeof item.price !== "number" ||
        !Number.isFinite(item.price) ||
        item.price < 0 ||
        typeof item.image !== "string" ||
        typeof item.quantity !== "number" ||
        !Number.isFinite(item.quantity)
      )
        continue;
      byId.set(item.id, {
        id: item.id,
        name: item.name.slice(0, 200),
        price: item.price,
        image: item.image,
        quantity: Math.max(1, Math.min(MAX_ITEM_QUANTITY, Math.floor(item.quantity))),
      });
    }
    return [...byId.values()];
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Keep shopping available if browser storage is blocked.
    }
    return [];
  }
}

function mergeCart(primary: CartItem[], secondary: CartItem[]) {
  const merged = new Map(primary.map((item) => [item.id, item]));
  for (const item of secondary) {
    const existing = merged.get(item.id);
    merged.set(
      item.id,
      existing
        ? { ...existing, quantity: Math.min(MAX_ITEM_QUANTITY, existing.quantity + item.quantity) }
        : item,
    );
  }
  return [...merged.values()];
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const key = storageKey(user?.id ?? null);
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);
  const lastHydratedKey = useRef<string | null>(null);
  const currentItems = useRef(items);
  currentItems.current = items;

  useEffect(() => {
    if (loading || typeof window === "undefined") return;
    const userKey = storageKey(user?.id ?? null);
    const saved = readCart(userKey);
    if (user?.id) {
      const guestItems = readCart(GUEST_CART_KEY);
      const combined = mergeCart(saved, guestItems);
      const hydratedItems = lastHydratedKey.current
        ? combined
        : mergeCart(combined, currentItems.current);
      setItems(hydratedItems);
      try {
        window.localStorage.setItem(userKey, JSON.stringify(hydratedItems));
        window.localStorage.removeItem(GUEST_CART_KEY);
      } catch {
        // The in-memory cart remains usable for this session.
      }
    } else {
      const previousKey = lastHydratedKey.current;
      if (previousKey && previousKey !== GUEST_CART_KEY) {
        const carriedItems = mergeCart(saved, readCart(previousKey));
        setItems(carriedItems);
        try {
          window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(carriedItems));
          window.localStorage.removeItem(previousKey);
        } catch {
          // Preserve the cart in memory when browser storage is unavailable.
        }
      } else {
        setItems(previousKey ? saved : mergeCart(saved, currentItems.current));
      }
    }
    lastHydratedKey.current = userKey;
    setHydratedKey(userKey);
  }, [loading, user?.id]);

  useEffect(() => {
    if (typeof window === "undefined" || loading || hydratedKey !== key) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(items));
    } catch {
      // Do not interrupt shopping when browser storage is unavailable.
    }
  }, [items, key, loading, hydratedKey]);

  const addToCart = useCallback((newItem: CartItem) => {
    if (!newItem.id || !newItem.name || !Number.isFinite(newItem.price) || newItem.price < 0)
      return;
    const quantity = Math.max(1, Math.min(MAX_ITEM_QUANTITY, Math.floor(newItem.quantity)));
    setItems((previous) => {
      const existing = previous.find((item) => item.id === newItem.id);
      if (existing) {
        return previous.map((item) =>
          item.id === newItem.id
            ? { ...item, quantity: Math.min(MAX_ITEM_QUANTITY, item.quantity + quantity) }
            : item,
        );
      }
      return [...previous, { ...newItem, name: newItem.name.slice(0, 200), quantity }];
    });
  }, []);

  const removeFromCart = useCallback(
    (id: string) => setItems((previous) => previous.filter((item) => item.id !== id)),
    [],
  );
  const updateQuantity = useCallback((id: string, quantity: number) => {
    if (!Number.isFinite(quantity)) return;
    if (quantity <= 0) {
      setItems((previous) => previous.filter((item) => item.id !== id));
      return;
    }
    const safeQuantity = Math.min(MAX_ITEM_QUANTITY, Math.floor(quantity));
    setItems((previous) =>
      previous.map((item) => (item.id === id ? { ...item, quantity: safeQuantity } : item)),
    );
  }, []);
  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
      totalPrice: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    }),
    [items, addToCart, removeFromCart, updateQuantity, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) throw new Error("useCart must be used within a CartProvider");
  return context;
}
