import { KeyRound, ShieldCheck } from "lucide-react";
import { Card, CardBody } from "@/components/ui";
import { ChangePasswordForm } from "./change-password-form";

export function AccountSecurityPanel() {
  return (
    <>
      <Card
        id="account-security"
        className="scroll-mt-24 overflow-hidden rounded-3xl"
        aria-labelledby="account-security-heading"
      >
        <div className="border-b border-stone-100 px-6 py-6 sm:px-8 sm:py-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="border-brand-100 bg-brand-50 text-brand-700 flex size-11 items-center justify-center rounded-2xl border">
              <KeyRound className="size-5" aria-hidden />
            </div>
            <span className="text-[10px] font-semibold tracking-[0.18em] text-stone-500 uppercase">
              Security & sign-in
            </span>
          </div>
          <h2 id="account-security-heading" className="cafe-display text-3xl text-stone-900">
            Keep your account yours.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-500">
            Refresh your password here. A strong, unique password helps protect your workspace.
          </p>
        </div>
        <CardBody className="px-6 py-6 sm:px-8 sm:py-7">
          <ChangePasswordForm />
        </CardBody>
        <div className="flex items-start gap-3 border-t border-stone-100 bg-stone-50/70 px-6 py-4 sm:px-8">
          <ShieldCheck className="text-brand-600 mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="text-xs leading-relaxed text-stone-600">
            Changing your password signs out your other sessions. You’ll stay signed in on this
            device.
          </p>
        </div>
      </Card>

      <aside
        className="rounded-2xl border border-[#e8dbc4] bg-[#f5efe3] px-5 py-4"
        aria-label="Profile changes"
      >
        <p className="text-sm font-medium text-stone-800">Need to update your details?</p>
        <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
          Your name, email and role are managed by your workspace administrator. This page keeps
          your sign-in security in your hands.
        </p>
      </aside>
    </>
  );
}
