import { ArrowDownRight, BadgeCheck, Coffee } from "lucide-react";
import { ROLE_LABEL } from "@/lib/format";
import type { SessionUser } from "../types/auth.types";

export function AccountProfileCard({ user }: { user: Pick<SessionUser, "name" | "role"> }) {
  const initials =
    user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U";

  return (
    <section
      aria-labelledby="account-profile-heading"
      className="bg-brand-800 relative isolate overflow-hidden rounded-3xl text-white shadow-[0_12px_35px_-18px_rgba(25,61,47,0.5)]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full border border-[#e4bd7b]/15"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-12 -right-12 size-56 rounded-full border border-[#e4bd7b]/15"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-4 -right-4 size-40 rounded-full border border-[#e4bd7b]/15"
      />
      <div className="relative p-6 sm:p-8">
        <div className="mb-10 flex items-center justify-between gap-4">
          <span className="text-[10px] font-semibold tracking-[0.22em] text-[#e4bd7b] uppercase">
            The people behind the café
          </span>
          <Coffee className="size-5 shrink-0 text-[#e4bd7b]" aria-hidden />
        </div>
        <div
          className="mb-5 flex size-20 items-center justify-center rounded-[1.75rem] border border-[#e4bd7b]/35 bg-white/5 font-serif text-3xl text-[#f6dfb8] shadow-[inset_0_0_0_5px_rgba(255,255,255,0.03)]"
          aria-hidden
        >
          {initials}
        </div>
        <p className="mb-1.5 text-xs text-white/60">Good to have you here,</p>
        <h2
          id="account-profile-heading"
          className="cafe-display text-4xl leading-tight break-words text-white"
        >
          {user.name}
        </h2>
        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#e4bd7b]/25 bg-[#e4bd7b]/10 px-3 py-1 text-xs text-[#f6dfb8]">
          <BadgeCheck className="size-3.5" aria-hidden />
          {ROLE_LABEL[user.role]}
        </span>
      </div>
      <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-white/20 bg-black/10 px-6 py-4 sm:px-8">
        <span className="text-[10px] tracking-[0.18em] text-white/60 uppercase">
          Your workspace profile
        </span>
        <a
          href="#account-security"
          className="inline-flex min-h-9 items-center gap-2 rounded-lg px-1 text-xs font-medium text-[#f6dfb8] transition-colors hover:text-white"
        >
          Account security
          <ArrowDownRight className="size-4" aria-hidden />
        </a>
      </div>
    </section>
  );
}
