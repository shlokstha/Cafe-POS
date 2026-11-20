import { PageHeader } from "@/components/common/page-header";
import { AccountProfileCard } from "../components/account-profile-card";
import { AccountProfileDetails } from "../components/account-profile-details";
import { AccountSecurityPanel } from "../components/account-security-panel";
import { useAuth } from "../hooks/use-auth";

export default function AccountPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="mx-auto max-w-5xl">
      <p className="text-brand-700 mb-2 text-[10px] font-semibold tracking-[0.2em] uppercase">
        Your personal corner
      </p>
      <PageHeader
        title="My account"
        description="A little about you. A little peace of mind."
        actions={
          <span className="border-brand-200 bg-brand-50 text-brand-700 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium">
            <span className="bg-brand-600 size-1.5 rounded-full" aria-hidden />
            Signed in
          </span>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-8">
        <div className="min-w-0 space-y-5">
          <AccountProfileCard user={user} />
          <AccountProfileDetails user={user} />
        </div>

        <div className="min-w-0 space-y-5">
          <AccountSecurityPanel />
        </div>
      </div>
    </div>
  );
}
