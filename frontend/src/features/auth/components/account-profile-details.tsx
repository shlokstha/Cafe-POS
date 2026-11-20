import { Mail, UserRound } from "lucide-react";
import { RoleBadge } from "@/components/common/status-badges";
import { Card, CardBody } from "@/components/ui";
import type { SessionUser } from "../types/auth.types";

export function AccountProfileDetails({
  user,
}: {
  user: Pick<SessionUser, "name" | "email" | "role">;
}) {
  return (
    <Card className="rounded-3xl">
      <CardBody className="p-6 sm:p-7">
        <div className="mb-5 flex items-center gap-2.5">
          <UserRound className="text-brand-600 size-4" aria-hidden />
          <h2 className="font-semibold text-stone-800">Profile details</h2>
        </div>
        <dl className="divide-y divide-stone-100 text-sm">
          <div className="pb-4">
            <dt className="mb-1.5 text-xs text-stone-500">Full name</dt>
            <dd className="font-medium break-words text-stone-900">{user.name}</dd>
          </div>
          <div className="py-4">
            <dt className="mb-1.5 flex items-center gap-1.5 text-xs text-stone-500">
              <Mail className="size-3.5" aria-hidden />
              Sign-in email
            </dt>
            <dd className="font-medium break-all text-stone-900">{user.email}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 pt-4">
            <dt className="text-xs text-stone-500">Account role</dt>
            <dd>
              <RoleBadge role={user.role} />
            </dd>
          </div>
        </dl>
      </CardBody>
    </Card>
  );
}
