import { KeyRound } from "lucide-react";
import { Navigate, useNavigate } from "react-router";
import { Button } from "@/components/ui";
import { useAuth, useLogout } from "../hooks/use-auth";
import { ChangePasswordForm } from "../components/change-password-form";

/** Forced password change for accounts with a temporary password. */
export default function ChangePasswordPage() {
  const { user } = useAuth();
  const logoutMutation = useLogout();
  const navigate = useNavigate();

  if (!user) return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to="/" replace />;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-stone-100 px-4">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="bg-brand-50 text-brand-700 rounded-xl p-2">
            <KeyRound className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold">Set a new password</h1>
            <p className="text-sm text-stone-500">
              Your account uses a temporary password. Choose a new one to continue.
            </p>
          </div>
        </div>
        <ChangePasswordForm onSuccess={() => navigate("/", { replace: true })} />
        <Button variant="ghost" size="sm" className="mt-4" onClick={() => logoutMutation.mutate()}>
          Sign out instead
        </Button>
      </div>
    </main>
  );
}
