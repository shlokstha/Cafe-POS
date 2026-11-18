import {
  BarChart3,
  ClipboardList,
  Coffee,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  Layers,
  ListPlus,
  Package,
  type LucideIcon,
  ScrollText,
  Settings,
  ShoppingCart,
  Table2,
  Users,
  UserCog,
  Wallet,
  Clock,
} from "lucide-react";
import type { Permission } from "@/features/auth";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

export const navigation: NavSection[] = [
  {
    items: [
      { to: "/pos", label: "Point of Sale", icon: ShoppingCart, permission: "orders:create" },
      { to: "/", label: "Dashboard", icon: LayoutDashboard, permission: "reports:read" },
      { to: "/orders", label: "Orders", icon: ClipboardList, permission: "orders:read" },
      { to: "/shifts", label: "Shifts", icon: Clock, permission: "payments:record" },
    ],
  },
  {
    title: "Menu",
    items: [
      { to: "/categories", label: "Categories", icon: FolderTree, permission: "menu:write" },
      { to: "/products", label: "Products", icon: Coffee, permission: "menu:write" },
      { to: "/variants", label: "Variants", icon: Layers, permission: "menu:write" },
      { to: "/addons", label: "Add-ons", icon: ListPlus, permission: "menu:write" },
    ],
  },
  {
    title: "Business",
    items: [
      { to: "/tables", label: "Tables", icon: Table2, permission: "tables:write" },
      { to: "/customers", label: "Customers", icon: Users, permission: "customers:read" },
      { to: "/payments", label: "Payments", icon: CreditCard, permission: "reports:read" },
      { to: "/expenses", label: "Expenses", icon: Wallet, permission: "expenses:read" },
      {
        to: "/inventory",
        label: "Inventory Purchases",
        icon: Package,
        permission: "inventory:read",
      },
      { to: "/reports", label: "Reports", icon: BarChart3, permission: "reports:read" },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/staff", label: "Staff", icon: UserCog, permission: "staff:read" },
      { to: "/settings", label: "Settings", icon: Settings, permission: "settings:write" },
      { to: "/audit-logs", label: "Audit logs", icon: ScrollText, permission: "audit:read" },
    ],
  },
];
