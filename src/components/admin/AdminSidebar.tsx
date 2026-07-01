// src/components/admin/AdminSidebar.tsx
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";

type NavItem = {
  label: string;
  to: string;
};

const navItems: NavItem[] = [
  { label: "Dashboard", to: "/admin" },
  { label: "Guides", to: "/admin/guides" },
  { label: "Products", to: "/admin/products" },
  { label: "Settings", to: "/admin/settings" },
];

export default function AdminSidebar({ onClose }: { onClose?: () => void }) {
  return (
    <nav className="h-full flex flex-col p-4 text-bone">
      <div className="flex justify-between items-center mb-6">
        <Link to="/" className="font-display text-2xl text-bone hover:text-leaf transition-colors">
          Aqua Genius
        </Link>
        {onClose && (
          <button onClick={onClose} aria-label="Close navigation" className="text-bone hover:text-leaf transition-colors">
            <X className="size-5" />
          </button>
        )}
      </div>
      <ul className="space-y-2">
        {navItems.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              activeProps={{ className: "bg-aquarium-2/60 text-leaf" }}
              className="block px-3 py-2 rounded-md hover:bg-aquarium-2/40 hover:text-leaf transition-colors"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
