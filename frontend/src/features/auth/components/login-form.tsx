import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useLogin } from "../hooks/use-auth";
import { loginSchema, type LoginValues } from "../schemas/auth-schema";

/** Input with a leading icon and optional trailing slot; props go to the <input> so FormField's id/aria apply. */
const IconInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { icon: ReactNode; trailing?: ReactNode }
>(({ icon, trailing, className, ...props }, ref) => (
  <div className="group relative">
    <span className="group-focus-within:text-brand-600 pointer-events-none absolute inset-y-0 left-3 flex items-center text-stone-400 transition-colors">
      {icon}
    </span>
    <Input
      ref={ref}
      className={cn("h-11 bg-stone-50 pl-10 focus:bg-white", trailing && "pr-11", className)}
      {...props}
    />
    {trailing && <span className="absolute inset-y-0 right-1 flex items-center">{trailing}</span>}
  </div>
));
IconInput.displayName = "IconInput";

export function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const loginMutation = useLogin();
  const [showPassword, setShowPassword] = useState(false);
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const handleLoginSubmit = form.handleSubmit((values) =>
    loginMutation.mutate(values, {
      onSuccess,
      onError: (err) => {
        if (!applyServerErrors(err, form.setError)) form.setError("root", { message: err.message });
      },
    }),
  );

  return (
    <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
      {form.formState.errors.root && (
        <div
          role="alert"
          className="rounded-lg border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {form.formState.errors.root.message}
        </div>
      )}
      <FormField label="Email" error={form.formState.errors.email?.message} required>
        <IconInput
          icon={<Mail className="size-4" />}
          type="email"
          autoComplete="username"
          placeholder="you@cafe.com"
          autoFocus
          {...form.register("email")}
        />
      </FormField>
      <FormField label="Password" error={form.formState.errors.password?.message} required>
        <IconInput
          icon={<Lock className="size-4" />}
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="••••••••"
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((wasPasswordVisible) => !wasPasswordVisible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="rounded-md p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
          {...form.register("password")}
        />
      </FormField>
      <Button
        type="submit"
        size="lg"
        variant="secondary"
        className="group w-full"
        loading={loginMutation.isPending}
      >
        Login
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Button>
    </form>
  );
}
