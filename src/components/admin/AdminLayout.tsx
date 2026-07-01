// src/components/admin/AdminLayout.tsx
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, Outlet } from "@tanstack/react-router";
import AdminSidebar from "./AdminSidebar";

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="admin-bg min-h-screen flex flex-col md:flex-row">
      {/* Sidebar for desktop */}
      <aside className="hidden md:block w-64 border-r border-border/20 bg-aquarium-2/30 backdrop-blur-md">
        <AdminSidebar />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed inset-y-0 left-0 z-40 w-64 bg-aquarium-2/30 backdrop-blur-md border-r border-border/20 md:hidden"
          >
            <AdminSidebar onClose={() => setSidebarOpen(false)} />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="flex items-center justify-between p-4 md:hidden border-b border-border/20 bg-aquarium-2/30 backdrop-blur-md">
        <button onClick={() => setSidebarOpen(true)} aria-label="Open navigation" className="text-bone hover:text-leaf transition-colors">
          ☰
        </button>
        <Link to="/" className="font-display text-xl text-bone hover:text-leaf transition-colors">
          Aqua Genius
        </Link>
        <div /> {/* placeholder for alignment */}
      </header>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
