import { useEffect, useState } from "react";
import { Coffee, Receipt, ShieldCheck, Zap } from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../hooks/use-auth";
import { LoginForm } from "../components/login-form";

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
      <div className="bg-brand-500 flex size-16 items-center justify-center rounded-2xl text-stone-950 shadow-lg shadow-amber-900/40">
        <Coffee className="size-8" strokeWidth={2.25} />
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = (location.state as { from?: string } | null)?.from ?? "/";
  const now = useNow();

  if (user) return <Navigate to={user.mustChangePassword ? "/change-password" : redirectPath} replace />;

  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });

  return (
    <main className="grid min-h-dvh bg-stone-950 lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel */}
      <section className="relative isolate flex flex-col justify-between overflow-hidden px-5 pt-10 pb-6 text-stone-100 sm:px-12 sm:pt-12 lg:py-14">
        <div className="pointer-events-none absolute -top-40 -left-32 -z-10 size-[32rem] rounded-full bg-amber-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 -z-10 size-80 rounded-full bg-orange-900/40 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{
            backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />

        <div className="flex items-center justify-center gap-4 lg:justify-start">
          <SteamingCup />
          <div>
            <p className="text-xl font-semibold tracking-tight">Café POS</p>
            <p className="text-xs tracking-[0.2em] text-amber-200/60 uppercase">Point of sale</p>
          </div>
        </div>

        <div className="motion-safe:animate-rise mt-6 text-center lg:my-0 lg:text-left">
          <p className="hidden font-mono text-6xl font-light text-amber-100 tabular-nums lg:block xl:text-7xl">
            {time}
          </p>
          <p className="mt-2 hidden text-sm text-stone-400 lg:block">{date}</p>
          <h1 className="text-2xl leading-tight font-semibold sm:text-3xl lg:mt-8 lg:max-w-md lg:text-4xl">
            {getTimeOfDayGreeting(now.getHours())}. <span className="text-stone-400">Welcome back.</span>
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
          <div className="rounded-2xl bg-white px-5 py-7 shadow-2xl shadow-black/30 sm:px-7 sm:py-9 lg:shadow-stone-400/40">
            <h2 className="text-xl font-semibold tracking-tight">Login</h2>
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
