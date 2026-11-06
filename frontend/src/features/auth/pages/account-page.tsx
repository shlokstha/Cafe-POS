import { PageHeader } from "@/components/common/page-header";
import { RoleBadge } from "@/components/common/status-badges";
import { Card, CardBody, CardHeader } from "@/components/ui";
import { useAuth } from "../hooks/use-auth";
import { ChangePasswordForm } from "../components/change-password-form";

export default function AccountPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader title="My account" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" />
          <CardBody className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-500">Name</span>
              <span className="font-medium">{user.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Email</span>
              <span className="font-medium">{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Role</span>
              <RoleBadge role={user.role} />
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Change password"
            description="Signing in elsewhere will be ended after the change."
          />
          <CardBody>
            <ChangePasswordForm />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
