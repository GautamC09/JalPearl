import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpenText,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Package2,
  ShoppingBag,
  Store,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../../contexts/AuthContext";

const navItems = [
  { label: "Overview", to: "/admin", icon: LayoutDashboard, exact: true },
  { label: "Orders", to: "/admin/orders", icon: ShoppingBag },
  { label: "Products & stock", to: "/admin/products", icon: Package2 },
  { label: "Care guides", to: "/admin/guides", icon: BookOpenText },
] as const;

export default function AdminLayout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      void navigate({ to: "/", replace: true });
    } catch {
      toast.error("Could not sign out. Please try again.");
      setSigningOut(false);
    }
  };

  const navigation = (mobile = false) => (
    <nav aria-label={mobile ? "Admin navigation" : "Primary navigation"}>
      <ul className={mobile ? "flex min-w-max gap-2" : "space-y-1.5"}>
        {navItems.map(({ label, to, icon: Icon, ...options }) => {
          const active =
            options.exact === true
              ? pathname === to
              : pathname === to || pathname.startsWith(`${to}/`);
          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={`group flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${mobile ? "whitespace-nowrap" : "w-full"} ${active ? "bg-white/12 text-white shadow-sm" : "text-emerald-50/70 hover:bg-white/8 hover:text-white"}`}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f5f6f2] text-[#17261f]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[254px] flex-col bg-[#173b30] px-5 py-6 text-white lg:flex">
        <Link
          to="/"
          className="mb-10 inline-flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          <span className="grid size-10 place-items-center rounded-2xl bg-[#c5dfc6] text-[#173b30]">
            <Store size={19} aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-xl tracking-tight">JalPearl</span>
            <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-100/80">
              Store studio
            </span>
          </span>
        </Link>

        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100/75">
          Workspace
        </p>
        {navigation()}

        <div className="mt-auto rounded-2xl border border-white/10 bg-white/[0.06] p-4">
          <p className="text-sm font-semibold">Need the storefront?</p>
          <p className="mt-1 text-xs leading-5 text-emerald-50/80">
            Preview the customer experience whenever you need.
          </p>
          <Link
            to="/"
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-xs font-semibold text-[#c5dfc6] transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
          >
            Open storefront <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[254px]">
        <header className="sticky top-0 z-20 border-b border-[#20372c]/8 bg-[#f9faf7]/90 backdrop-blur-xl">
          <div className="mx-auto flex min-h-[68px] max-w-[1480px] items-center justify-between gap-4 px-4 sm:px-7 xl:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e4eee3] text-[#315b43] lg:hidden">
                <Store size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold uppercase tracking-[0.13em] text-[#638070]">
                  JalPearl <span className="px-1 text-[#5f7064]">/</span> Admin
                </p>
                <p className="mt-0.5 truncate text-sm font-medium text-[#243b2f]">
                  Store operations
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <Link
                to="/"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[#496454] transition hover:bg-[#e9eee7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#427454] lg:hidden"
              >
                <Store size={16} aria-hidden="true" />{" "}
                <span className="hidden sm:inline">Store</span>
              </Link>
              <span className="hidden h-7 w-px bg-[#20372c]/10 sm:block" aria-hidden="true" />
              <button
                type="button"
                onClick={() => void handleSignOut()}
                disabled={signingOut}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#526459] transition hover:bg-[#e9eee7] hover:text-[#9b3d35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#427454] disabled:opacity-60"
              >
                {signingOut ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut size={16} aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{signingOut ? "Signing out…" : "Sign out"}</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto border-t border-[#20372c]/[0.06] px-4 py-2.5 lg:hidden">
            {navigation(true)}
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-7 sm:py-8 xl:px-10 xl:py-10"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
