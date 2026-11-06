import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { PageLoader } from "@/components/feedback/states";
import { EmptyState } from "@/components/feedback/states";
import { useAuth, type Permission } from "@/features/auth";
import { ShieldAlert } from "lucide-react";

/** Requires a session; redirects to /login (remembering the target) or to the forced password change. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageLoader />;
  if (!user)
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  return <>{children}</>;
}

/** UI-level permission gate. The API enforces the same permission independently. */
export function RequirePermission({
  permission,
  children,
}: {
  permission: Permission;
  children: ReactNode;
}) {
  const { can } = useAuth();
  if (!can(permission)) {
    return (
      <EmptyState
        icon={<ShieldAlert className="size-6" />}
        title="Access restricted"
        description="Your role does not have access to this page. Ask a manager if you need it."
      />
    );
  }
  return <>{children}</>;
}

/** Landing route: managers see the dashboard, cashiers go straight to the POS. */
export function HomeRedirect({ dashboard }: { dashboard: ReactNode }) {
  const { can } = useAuth();
  return can("reports:read") ? <>{dashboard}</> : <Navigate to="/pos" replace />;
}
