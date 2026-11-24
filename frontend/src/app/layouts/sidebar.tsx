import { NavLink } from "react-router";
import { Coffee } from "lucide-react";
import { navigation } from "@/app/config/navigation";
import { useAuth } from "@/features/auth";
import { useSettings } from "@/features/settings";
import { cn } from "@/lib/cn";

export function SidebarNav({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const { can } = useAuth();
  return (
    <nav aria-label="Main" className="flex flex-col gap-4">
      {navigation.map((section, sectionIndex) => {
        const items = section.items.filter((item) => !item.permission || can(item.permission));
        if (!items.length) return null;
        return (
          <div
            key={section.title ?? sectionIndex}
            className="border-t border-white/10 pt-4 first:border-t-0 first:pt-0"
          >
            {section.title && !collapsed && (
              <p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.18em] text-white/50 uppercase">
                {section.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/"}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "cafe-nav-link flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <item.icon className="size-[18px] shrink-0" aria-hidden />
                    {!collapsed && <span>{item.label}</span>}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export function Brand({ collapsed = false }: { collapsed?: boolean }) {
  const { data: settings } = useSettings();
  const businessName = settings?.businessName ?? "Café POS";

  return (
    <div className={cn("flex items-center gap-2.5 px-2", collapsed && "justify-center px-0")}>
      <div className="shrink-0 rounded-xl border border-white/20 bg-white/10 p-2 text-[#e4bd7b]">
        <Coffee className="size-5" />
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <span className="cafe-display block truncate text-xl text-white" title={businessName}>
            {businessName}
          </span>
          <span className="mt-0.5 block text-[9px] tracking-[0.24em] text-white/60 uppercase">
            Café workspace
          </span>
        </div>
      )}
    </div>
  );
}
