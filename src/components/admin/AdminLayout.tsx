// src/components/admin/AdminLayout.tsx
import { Link, Outlet } from "@tanstack/react-router";

const navItems = [
  { label: "Dashboard", to: "/admin" },
  { label: "Guides", to: "/admin/guides" },
  { label: "Products", to: "/admin/products" },
] as const;

export default function AdminLayout() {
  return (
    <div className="admin-bg min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border/20 bg-aquarium-2/40 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
          <Link to="/" className="font-display text-xl text-bone hover:text-leaf transition-colors">
            JalPearl
          </Link>

          <nav className="flex items-center gap-2 overflow-x-auto pb-1 text-sm font-medium">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeProps={{ className: "border-leaf/60 bg-leaf/10 text-leaf" }}
                className="whitespace-nowrap rounded-full border border-border/30 bg-aquarium-2/20 px-4 py-2 text-bone transition-colors hover:border-leaf/40 hover:text-leaf"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 p-6 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
