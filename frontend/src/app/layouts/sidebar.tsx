import { NavLink } from "react-router";
import { Coffee } from "lucide-react";
import { navigation } from "@/app/config/navigation";
import { useAuth } from "@/features/auth";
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
    <nav aria-label="Main" className="flex flex-col gap-5">
      {navigation.map((section, sectionIndex) => {
        const items = section.items.filter((item) => !item.permission || can(item.permission));
        if (!items.length) return null;
        return (
          <div key={section.title ?? sectionIndex}>
            {section.title && !collapsed && (
              <p className="mb-1.5 px-3 text-xs font-semibold tracking-wide text-stone-400 uppercase">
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
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        collapsed && "justify-center px-2",
                        isActive
                          ? "bg-stone-800 text-white"
                          : "text-stone-300 hover:bg-stone-800/60 hover:text-white",
                      )
                    }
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
  return (
    <div className={cn("flex items-center gap-2.5 px-2", collapsed && "justify-center px-0")}>
      <div className="bg-brand-600 rounded-lg p-1.5 text-white">
        <Coffee className="size-5" />
      </div>
      {!collapsed && <span className="text-lg font-semibold text-white">Chaubato POS</span>}
    </div>
  );
}
