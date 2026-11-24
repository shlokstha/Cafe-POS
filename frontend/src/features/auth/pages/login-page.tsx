import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Coffee, Receipt, ShieldCheck, Zap } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../hooks/use-auth";
import { LoginForm } from "../components/login-form";
import { authApi, authKeys } from "../api/auth-api";

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const clockIntervalId = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(clockIntervalId);
  }, [intervalMs]);
  return now;
}

function getTimeOfDayGreeting(hour: number) {
  if (hour < 5) return "Burning the midnight oil";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const highlights = [
  { icon: Zap, text: "Ring up orders in seconds" },
  { icon: Receipt, text: "Track every sale" },
  { icon: ShieldCheck, text: "Role-based staff access" },
];

function SteamingCup() {
  return (
    <div className="relative size-16" aria-hidden>
      <div className="absolute -top-5 left-1/2 flex -translate-x-1/2 gap-1.5">
        {[0, 0.8, 1.6].map((delay) => (
          <span
            key={delay}
            className="motion-safe:animate-steam h-5 w-1 rounded-full bg-amber-100/60 blur-[1px]"
            style={{ animationDelay: `${delay}s` }}
          />
        ))}
      </div>
      <div className="flex size-16 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-[#e4bd7b]">
        <Coffee className="size-8" strokeWidth={2.25} />
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { user } = useAuth();
  const { data: branding } = useQuery({
    queryKey: authKeys.branding(),
    queryFn: authApi.branding,
    enabled: !user,
  });
  const businessName = branding?.businessName ?? "Café POS";
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = (location.state as { from?: string } | null)?.from ?? "/";
  const now = useNow();

  if (user) return <Navigate to={redirectPath} replace />;

  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });

  return (
    <main className="bg-brand-800 grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative isolate flex flex-col justify-between overflow-hidden px-5 pt-10 pb-6 text-stone-100 sm:px-12 sm:pt-12 lg:py-14">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{
            backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="flex items-center justify-center gap-4 lg:justify-start">
          <SteamingCup />
          <div className="min-w-0">
            <p className="cafe-display text-3xl [overflow-wrap:anywhere]">{businessName}</p>
            <p className="text-xs tracking-[0.2em] text-amber-200/60 uppercase">Point of sale</p>
          </div>
        </div>

        <div className="motion-safe:animate-rise mt-6 text-center lg:my-0 lg:text-left">
          <p className="hidden font-mono text-6xl font-light text-amber-100 tabular-nums lg:block xl:text-7xl">
            {time}
          </p>
          <p className="mt-2 hidden text-sm text-stone-400 lg:block">{date}</p>
          <h1 className="cafe-display text-3xl leading-tight sm:text-4xl lg:mt-8 lg:max-w-md lg:text-5xl">
            {getTimeOfDayGreeting(now.getHours())}.{" "}
            <span className="text-white/60">Welcome back.</span>
          </h1>
        </div>

        <ul className="hidden gap-3 lg:flex lg:flex-wrap">
          {highlights.map(({ icon: Icon, text }) => (
            <li
              key={text}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-stone-300 backdrop-blur"
            >
              <Icon className="size-3.5 text-amber-400" />
              {text}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex items-start justify-center px-4 pb-10 sm:px-8 lg:items-center lg:bg-stone-100 lg:py-12">
        <div className="motion-safe:animate-rise w-full max-w-sm [animation-delay:120ms]">
          <div className="cafe-card rounded-3xl border border-stone-200 bg-white px-5 py-7 sm:px-7 sm:py-9">
            <h2 className="cafe-display text-3xl">Login</h2>
            <p className="mt-1 mb-6 text-sm text-stone-500">
              Enter your email and password to continue.
            </p>
            <LoginForm onSuccess={() => navigate(redirectPath, { replace: true })} />
          </div>
        </div>
      </section>
    </main>
  );
}
