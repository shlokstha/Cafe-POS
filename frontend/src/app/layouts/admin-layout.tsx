import { Suspense, useState } from "react";
import { Link, Outlet } from "react-router";
import { Menu, PanelLeftClose, PanelLeftOpen, ShoppingCart, X } from "lucide-react";
import { PageLoader } from "@/components/feedback/states";
import { Button } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { cn } from "@/lib/cn";
import { Brand, SidebarNav } from "./sidebar";
import { UserMenu } from "./user-menu";

const COLLAPSE_KEY = "sidebar-collapsed";

export function AdminLayout() {
  const { can } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleSidebarCollapsed = () => {
    setCollapsed((wasCollapsed) => {
      localStorage.setItem(COLLAPSE_KEY, wasCollapsed ? "0" : "1");
      return !wasCollapsed;
    });
  };

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col bg-stone-900 py-4 transition-[width] lg:flex",
          collapsed ? "w-[72px] px-2" : "w-64 px-3",
        )}
      >
        <Brand collapsed={collapsed} />
        <div className="mt-6 flex-1 overflow-y-auto">
          <SidebarNav collapsed={collapsed} />
        </div>
        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          className="mt-2 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm text-stone-400 hover:bg-stone-800 hover:text-white"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          {!collapsed && "Collapse"}
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div className="absolute inset-0 bg-stone-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col overflow-y-auto bg-stone-900 px-3 py-4">
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 text-stone-300"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-6">
              <SidebarNav onNavigate={() => setMobileOpen(false)} />
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-stone-200 bg-white/90 px-4 backdrop-blur lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>
          <div className="flex-1" />
          {can("orders:create") && (
            <Link to="/pos">
              <Button size="sm">
                <ShoppingCart className="size-4" />
                Open POS
              </Button>
            </Link>
          )}
          <UserMenu />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
