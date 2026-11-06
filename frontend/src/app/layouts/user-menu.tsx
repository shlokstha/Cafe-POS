import { LogOut, UserRound } from "lucide-react";
import { useNavigate } from "react-router";
import { DropdownMenu } from "@/components/ui";
import { useAuth, useLogout } from "@/features/auth";
import { ROLE_LABEL } from "@/lib/format";

export function UserMenu() {
  const { user } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <DropdownMenu
      items={[
        {
          label: "My account",
          icon: <UserRound className="size-4" />,
          onSelect: () => navigate("/account"),
        },
        {
          label: "Sign out",
          icon: <LogOut className="size-4" />,
          onSelect: () => logout.mutate(),
          danger: true,
        },
      ]}
      trigger={(props) => (
        <button
          type="button"
          {...props}
          className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-stone-100"
        >
          <span className="bg-brand-100 text-brand-800 flex size-8 items-center justify-center rounded-full text-sm font-semibold">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="hidden text-left sm:block">
            <span className="block text-sm leading-tight font-medium">{user.name}</span>
            <span className="block text-xs leading-tight text-stone-500">
              {ROLE_LABEL[user.role]}
            </span>
          </span>
        </button>
      )}
    />
  );
}
