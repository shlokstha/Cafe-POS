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
const guarded = (permission: Permission, node: ReactNode) => (
  <RequirePermission permission={permission}>{node}</RequirePermission>
);

export const router = createBrowserRouter([
  { path: "/login", element: withSuspense(<LoginPage />) },
  { path: "/change-password", element: withSuspense(<ChangePasswordPage />) },
  {
    // The POS is full-screen and separate from the admin shell.
    path: "/pos",
    element: <RequireAuth>{withSuspense(guarded("orders:create", <PosPage />))}</RequireAuth>,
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
      { path: "orders", element: guarded("orders:read", <OrdersPage />) },
      { path: "orders/:id", element: guarded("orders:read", <OrderDetailPage />) },
      { path: "shifts", element: guarded("payments:record", <ShiftsPage />) },
      { path: "categories", element: guarded("menu:write", <CategoriesPage />) },
      { path: "products", element: guarded("menu:write", <ProductsPage />) },
      { path: "products/new", element: guarded("menu:write", <ProductFormPage />) },
      { path: "products/:id", element: guarded("menu:write", <ProductFormPage />) },
      { path: "variants", element: guarded("menu:write", <VariantsPage />) },
      { path: "addons", element: guarded("menu:write", <AddonsPage />) },
      { path: "addons/groups/new", element: guarded("menu:write", <AddonGroupFormPage />) },
      { path: "addons/groups/:id", element: guarded("menu:write", <AddonGroupFormPage />) },
      { path: "tables", element: guarded("tables:write", <TablesPage />) },
      { path: "customers", element: guarded("customers:read", <CustomersPage />) },
      { path: "customers/:id", element: guarded("customers:read", <CustomerDetailPage />) },
      { path: "payments", element: guarded("reports:read", <PaymentsPage />) },
      { path: "expenses", element: guarded("expenses:read", <ExpensesPage />) },
      { path: "inventory", element: guarded("inventory:read", <InventoryPurchasesPage />) },
      { path: "reports", element: guarded("reports:read", <ReportsPage />) },
      { path: "staff", element: guarded("staff:read", <StaffPage />) },
      { path: "settings", element: guarded("settings:write", <SettingsPage />) },
      { path: "audit-logs", element: guarded("audit:read", <AuditLogsPage />) },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
