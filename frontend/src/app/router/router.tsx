import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import { AdminLayout } from "@/app/layouts/admin-layout";
import { PageLoader } from "@/components/feedback/states";
import type { Permission } from "@/features/auth";
import { HomeRedirect, RequireAuth, RequirePermission } from "./guards";

const LoginPage = lazy(() => import("@/features/auth/pages/login-page"));
const ChangePasswordPage = lazy(() => import("@/features/auth/pages/change-password-page"));
const AccountPage = lazy(() => import("@/features/auth/pages/account-page"));
const DashboardPage = lazy(() => import("@/features/dashboard/pages/dashboard-page"));
const PosPage = lazy(() => import("@/features/orders/pages/pos-page"));
const OrdersPage = lazy(() => import("@/features/orders/pages/orders-page"));
const OrderDetailPage = lazy(() => import("@/features/orders/pages/order-detail-page"));
const CategoriesPage = lazy(() => import("@/features/categories/pages/categories-page"));
const ProductsPage = lazy(() => import("@/features/products/pages/products-page"));
const ProductFormPage = lazy(() => import("@/features/products/pages/product-form-page"));
const VariantsPage = lazy(() => import("@/features/variants/pages/variants-page"));
const AddonsPage = lazy(() => import("@/features/addons/pages/addons-page"));
const AddonGroupFormPage = lazy(() => import("@/features/addons/pages/addon-group-form-page"));
const TablesPage = lazy(() => import("@/features/tables/pages/tables-page"));
const CustomersPage = lazy(() => import("@/features/customers/pages/customers-page"));
const CustomerDetailPage = lazy(() => import("@/features/customers/pages/customer-detail-page"));
const PaymentsPage = lazy(() => import("@/features/payments/pages/payments-page"));
const ShiftsPage = lazy(() => import("@/features/payments/pages/shifts-page"));
const ExpensesPage = lazy(() => import("@/features/expenses/pages/expenses-page"));
const InventoryPurchasesPage = lazy(
  () => import("@/features/inventory/pages/inventory-purchases-page"),
);
const ReportsPage = lazy(() => import("@/features/reports/pages/reports-page"));
const StaffPage = lazy(() => import("@/features/staff/pages/staff-page"));
const SettingsPage = lazy(() => import("@/features/settings/pages/settings-page"));
const AuditLogsPage = lazy(() => import("@/features/audit-logs/pages/audit-logs-page"));

const withSuspense = (node: ReactNode) => <Suspense fallback={<PageLoader />}>{node}</Suspense>;
const withPermissionGuard = (permission: Permission, node: ReactNode) => (
  <RequirePermission permission={permission}>{node}</RequirePermission>
);

export const router = createBrowserRouter([
  { path: "/login", element: withSuspense(<LoginPage />) },
  { path: "/change-password", element: withSuspense(<ChangePasswordPage />) },
  {
    // The POS is full-screen and separate from the admin shell.
    path: "/pos",
    element: <RequireAuth>{withSuspense(withPermissionGuard("orders:create", <PosPage />))}</RequireAuth>,
  },
  {
    path: "/",
    element: (
      <RequireAuth>
        <AdminLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <HomeRedirect dashboard={<DashboardPage />} /> },
      { path: "account", element: <AccountPage /> },
      { path: "orders", element: withPermissionGuard("orders:read", <OrdersPage />) },
      { path: "orders/:id", element: withPermissionGuard("orders:read", <OrderDetailPage />) },
      { path: "shifts", element: withPermissionGuard("payments:record", <ShiftsPage />) },
      { path: "categories", element: withPermissionGuard("menu:write", <CategoriesPage />) },
      { path: "products", element: withPermissionGuard("menu:write", <ProductsPage />) },
      { path: "products/new", element: withPermissionGuard("menu:write", <ProductFormPage />) },
      { path: "products/:id", element: withPermissionGuard("menu:write", <ProductFormPage />) },
      { path: "variants", element: withPermissionGuard("menu:write", <VariantsPage />) },
      { path: "addons", element: withPermissionGuard("menu:write", <AddonsPage />) },
      { path: "addons/groups/new", element: withPermissionGuard("menu:write", <AddonGroupFormPage />) },
      { path: "addons/groups/:id", element: withPermissionGuard("menu:write", <AddonGroupFormPage />) },
      { path: "tables", element: withPermissionGuard("tables:write", <TablesPage />) },
      { path: "customers", element: withPermissionGuard("customers:read", <CustomersPage />) },
      { path: "customers/:id", element: withPermissionGuard("customers:read", <CustomerDetailPage />) },
      { path: "payments", element: withPermissionGuard("reports:read", <PaymentsPage />) },
      { path: "expenses", element: withPermissionGuard("expenses:read", <ExpensesPage />) },
      { path: "inventory", element: withPermissionGuard("inventory:read", <InventoryPurchasesPage />) },
      { path: "reports", element: withPermissionGuard("reports:read", <ReportsPage />) },
      { path: "staff", element: withPermissionGuard("staff:read", <StaffPage />) },
      { path: "settings", element: withPermissionGuard("settings:write", <SettingsPage />) },
      { path: "audit-logs", element: withPermissionGuard("audit:read", <AuditLogsPage />) },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
