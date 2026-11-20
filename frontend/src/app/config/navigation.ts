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
  Printer,
  type LucideIcon,
  ScrollText,
  Settings,
  ShoppingCart,
  Table2,
  Users,
  UserCog,
  Wallet,
  Clock,
  Percent,
  RotateCcw,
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
    items: [{ to: "/", label: "Dashboard", icon: LayoutDashboard, permission: "reports:read" }],
  },
  {
    title: "Sales",
    items: [
      { to: "/pos", label: "Point of Sale", icon: ShoppingCart, permission: "orders:create" },
      { to: "/orders", label: "Orders", icon: ClipboardList, permission: "orders:read" },
    ],
  },
  {
    title: "Payments",
    items: [
      { to: "/payments", label: "Payments", icon: CreditCard, permission: "reports:read" },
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
    items: [
      { to: "/tables", label: "Tables", icon: Table2, permission: "tables:write" },
      { to: "/customers", label: "Customers", icon: Users, permission: "customers:read" },
    ],
  },
  {
    title: "Expenses",
    items: [
      { to: "/discounts", label: "Order Discounts", icon: Percent, permission: "orders:read" },
      { to: "/refunds", label: "Order Refunds", icon: RotateCcw, permission: "reports:read" },
      { to: "/expenses", label: "Operating Expenses", icon: Wallet, permission: "expenses:read" },
      {
        to: "/inventory",
        label: "Inventory Purchases",
        icon: Package,
        permission: "inventory:read",
      },
    ],
  },
  {
    title: "Reports",
    items: [
      { to: "/reports/sales", label: "Sales Report", icon: BarChart3, permission: "reports:read" },
      {
        to: "/reports/profit-loss",
        label: "Profit / Loss",
        icon: Wallet,
        permission: "reports:read",
      },
      {
        to: "/reports/products",
        label: "Products Report",
        icon: Coffee,
        permission: "reports:read",
      },
      {
        to: "/reports/payments",
        label: "Payments Report",
        icon: CreditCard,
        permission: "reports:read",
      },
      { to: "/reports/staff", label: "Staff Report", icon: Users, permission: "reports:read" },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/staff", label: "Staff", icon: UserCog, permission: "staff:read" },
      { to: "/settings", label: "Settings", icon: Settings, permission: "settings:write" },
      { to: "/printers", label: "Printers", icon: Printer, permission: "settings:write" },
      { to: "/audit-logs", label: "Audit logs", icon: ScrollText, permission: "audit:read" },
    ],
  },
];
