"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Mail, Eye, EyeOff } from "lucide-react";
import { t } from "@/content/t";
import { TurnstileWidget, isTurnstileConfigured } from "@/components/TurnstileWidget";
import { FlowButton } from "@/components/ui/flow-button";
import { SignInPageLayout } from "@/components/ui/sign-in";

type AccountFormProps = {
  mode: "signup" | "login";
  defaultRole?: "host" | "helper";
  turnstileSiteKey: string;
  initialError?: string;
  initialVerified?: boolean;
};

export function AccountForm({
  mode,
  defaultRole = "host",
  turnstileSiteKey,
  initialError,
  initialVerified,
}: AccountFormProps) {
  const signup = mode === "signup";
  const [selectedRole, setSelectedRole] = useState<"host" | "helper">(defaultRole);
  const turnstileActive = isTurnstileConfigured(turnstileSiteKey);
  const [statusTone, setStatusTone] = useState<"error" | "success">(
    initialVerified ? "success" : "error"
  );
  const [message, setMessage] = useState(() => {
    if (initialVerified) return t("account.verified");
    if (initialError) {
      const err = initialError.toLowerCase();
      if (
        err.includes("expired") ||
        err.includes("auth_verify_failed") ||
        err.includes("otp_expired")
      ) {
        return t("account.link_expired");
      }
      return t("account.error");
    }
    return "";
  });
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);
  const [challengeRequired, setChallengeRequired] = useState(signup);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const token = formData.get("turnstileToken");
    if (
      (signup || challengeRequired) &&
      turnstileActive &&
      (!token || String(token).trim() === "" || token === "unconfigured")
    ) {
      setStatusTone("error");
      setMessage("Please complete the verification check before continuing.");
      return;
    }
    setPending(true);
    setStatusTone("error");
    setMessage("");
    try {
      const response = await fetch(
        signup ? "/api/auth/signup" : "/api/auth/login",
        {
          method: "POST",
          body: formData,
          headers: { Accept: "application/json" },
          credentials: "same-origin",
        }
      );
      const result = (await response.json()) as {
        ok?: boolean;
        data?: { destination?: string };
        error?: { code?: string; message?: string };
      };
      if (result.error?.code === "challenge_required") {
        setChallengeRequired(true);
      } else {
        try {
          window.turnstile?.reset();
        } catch {
          /* ignore */
        }
      }
      if (signup && response.status === 202 && result.ok) {
        setComplete(true);
        setMessage(t("account.success"));
      } else if (
        !signup &&
        response.ok &&
        result.ok &&
        (result.data?.destination === "/app" ||
          result.data?.destination === "/helper")
      ) {
        window.location.assign(result.data.destination);
      } else {
        setMessage(result.error?.message ?? t("account.error"));
      }
    } catch {
      setMessage(t("account.error"));
    } finally {
      setPending(false);
    }
  }

  const roleLabel =
    selectedRole === "host"
      ? t("account.role.host")
      : t("account.role.helper");

  return (
    <SignInPageLayout role={selectedRole} mode={mode}>
      {/* Interactive Liquid Glass Space Card */}
      <div className="relative z-10 w-full p-6 sm:p-9 md:p-10 rounded-3xl bg-neutral-950/65 backdrop-blur-[8px] border border-white/20 shadow-2xl before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/30 before:to-transparent">
        {/* Brand Eyebrow Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-md mb-6">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] font-bold tracking-wider text-white uppercase">
            siZa. {signup ? `${roleLabel} Setup` : "Sign In"}
          </span>
        </div>

        {/* Heading & Subtitle */}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
          {t(signup ? "account.signup.title" : "account.login.title")}
        </h1>
        <p className="text-sm text-neutral-200 mt-2 leading-relaxed font-normal">
          {t(signup ? "account.signup.body" : "account.login.body")}
        </p>

        {complete ? (
          <div className="mt-8 p-5 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md text-center space-y-4">
            <Mail className="size-10 text-white mx-auto" />
            <p className="text-sm text-white font-medium" role="status">
              {message}
            </p>
            <Link
              href="/login"
              className="inline-block mt-2 px-6 py-2.5 rounded-xl bg-white text-black text-xs font-semibold uppercase tracking-wider hover:bg-neutral-200 transition-all"
            >
              Go to log in →
            </Link>
          </div>
        ) : (
          <>
            {/* When signing up, show role picker FIRST so user chooses before proceeding */}
            {signup && (
              <div className="mt-6 space-y-2">
                <span className="block text-xs font-bold uppercase tracking-wider text-neutral-100">
                  {t("account.label.role")}
                </span>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white/10 border border-white/20">
                  <button
                    type="button"
                    onClick={() => setSelectedRole("host")}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all text-center cursor-pointer ${
                      selectedRole === "host"
                        ? "bg-white text-black font-bold shadow-md"
                        : "text-neutral-300 hover:text-white hover:bg-white/5"
                    }`}
                    aria-pressed={selectedRole === "host"}
                  >
                    <span className="text-xs font-bold">Book a Helper</span>
                    <span className="text-[10px] opacity-80 font-normal">I need help at home/office</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole("helper")}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all text-center cursor-pointer ${
                      selectedRole === "helper"
                        ? "bg-white text-black font-bold shadow-md"
                        : "text-neutral-300 hover:text-white hover:bg-white/5"
                    }`}
                    aria-pressed={selectedRole === "helper"}
                  >
                    <span className="text-xs font-bold">Work as a Helper</span>
                    <span className="text-[10px] opacity-80 font-normal">Earn direct pay on rotation</span>
                  </button>
                </div>
              </div>
            )}

            {/* Social OAuth Options */}
            <div className="mt-5 space-y-3">
              <a
                href={`/api/auth/oauth?provider=apple&role=${selectedRole}`}
                className="w-full h-12 rounded-xl bg-black hover:bg-neutral-900 text-white border border-white/25 font-semibold text-xs tracking-wider flex items-center justify-center gap-3 transition-all shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                aria-label={`Continue with Apple as ${roleLabel}`}
              >
                <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                </svg>
                <span>Continue with Apple ({roleLabel})</span>
              </a>

              <a
                href={`/api/auth/oauth?provider=google&role=${selectedRole}`}
                className="w-full h-12 rounded-xl bg-white hover:bg-neutral-100 text-black font-semibold text-xs tracking-wider flex items-center justify-center gap-3 transition-all shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                aria-label={`Continue with Google as ${roleLabel}`}
              >
                <svg className="size-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Continue with Google ({roleLabel})</span>
              </a>

              <div className="relative flex items-center justify-center my-4 pt-1">
                <div className="border-t border-white/15 w-full" />
                <span className="bg-neutral-950 px-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-400 absolute">
                  or with email
                </span>
              </div>
            </div>

            <form
              className="space-y-4"
              onSubmit={submit}
            >
              {signup ? (
                <>
                  <input type="hidden" name="role" value={selectedRole} />

                  {/* First and Last Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="firstName"
                        className="block text-xs font-bold uppercase tracking-wider text-neutral-100"
                      >
                        {t("account.label.first_name")}
                      </label>
                      <input
                        id="firstName"
                        name="firstName"
                        required
                        maxLength={80}
                        autoComplete="given-name"
                        placeholder="e.g. Sipho"
                        className="w-full h-12 px-4 rounded-xl bg-neutral-900/90 hover:bg-neutral-900 border border-neutral-700 focus:border-white focus:bg-neutral-950 focus:ring-1 focus:ring-white text-white placeholder:text-neutral-400 backdrop-blur-md transition-all text-sm outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="lastName"
                        className="block text-xs font-bold uppercase tracking-wider text-neutral-100"
                      >
                        {t("account.label.last_name")}
                      </label>
                      <input
                        id="lastName"
                        name="lastName"
                        required
                        maxLength={120}
                        autoComplete="family-name"
                        placeholder="e.g. Dlamini"
                        className="w-full h-12 px-4 rounded-xl bg-neutral-900/90 hover:bg-neutral-900 border border-neutral-700 focus:border-white focus:bg-neutral-950 focus:ring-1 focus:ring-white text-white placeholder:text-neutral-400 backdrop-blur-md transition-all text-sm outline-none"
                      />
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="phone"
                      className="block text-xs font-bold uppercase tracking-wider text-neutral-100"
                    >
                      {t("account.label.phone")}
                    </label>
                    <input
                      id="phone"
                      name="phone"
                      required
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="082 123 4567"
                      className="w-full h-12 px-4 rounded-xl bg-neutral-900/90 hover:bg-neutral-900 border border-neutral-700 focus:border-white focus:bg-neutral-950 focus:ring-1 focus:ring-white text-white placeholder:text-neutral-400 backdrop-blur-md transition-all text-sm outline-none"
                    />
                  </div>
                </>
              ) : null}

              {/* Email */}
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-xs font-bold uppercase tracking-wider text-neutral-100"
                >
                  {t("account.label.email")}
                </label>
                <input
                  id="email"
                  name="email"
                  required
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  placeholder="name@example.com"
                  className="w-full h-12 px-4 rounded-xl bg-neutral-900/90 hover:bg-neutral-900 border border-neutral-700 focus:border-white focus:bg-neutral-950 focus:ring-1 focus:ring-white text-white placeholder:text-neutral-400 backdrop-blur-md transition-all text-sm outline-none"
                />
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs font-bold uppercase tracking-wider text-neutral-100"
                  >
                    {t("account.label.password")}
                  </label>
                  {!signup && (
                    <Link
                      href="/reset-password"
                      className="text-xs text-neutral-400 hover:text-white transition-colors"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    required
                    type={showPassword ? "text" : "password"}
                    minLength={signup ? 12 : 1}
                    maxLength={128}
                    autoComplete={signup ? "new-password" : "current-password"}
                    placeholder={signup ? "At least 12 characters" : "••••••••••••"}
                    className="w-full h-12 pl-4 pr-11 rounded-xl bg-neutral-900/90 hover:bg-neutral-900 border border-neutral-700 focus:border-white focus:bg-neutral-950 focus:ring-1 focus:ring-white text-white placeholder:text-neutral-400 backdrop-blur-md transition-all text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white p-1 rounded-md transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {signup ? (
                <>
                  <input type="hidden" name="termsVersion" value="v1" />
                  <input type="hidden" name="privacyVersion" value="v1" />

                  <div className="space-y-2.5 pt-1">
                    <label className="flex items-start gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        name="termsAccepted"
                        required
                        className="mt-0.5 size-4 rounded border-white/30 bg-neutral-900 text-white focus:ring-white/30"
                      />
                      <span className="text-xs text-neutral-200 leading-relaxed group-hover:text-white transition-colors">
                        {t("account.label.terms")}
                      </span>
                    </label>
                    <label className="flex items-start gap-3 cursor-pointer group">
                      <input
                        type="checkbox"
                        name="privacyAccepted"
                        required
                        className="mt-0.5 size-4 rounded border-white/30 bg-neutral-900 text-white focus:ring-white/30"
                      />
                      <span className="text-xs text-neutral-200 leading-relaxed group-hover:text-white transition-colors">
                        {t("account.label.privacy")}
                      </span>
                    </label>
                  </div>
                  <p className="text-xs text-neutral-300 leading-relaxed">
                    {t("account.notice")}
                  </p>
                </>
              ) : null}

              {/* Honeypot */}
              <input
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                name="honeypot"
                autoComplete="off"
              />

              {/* Turnstile verification check */}
              {signup || challengeRequired ? (
                <div className="pt-1 flex justify-center">
                  <TurnstileWidget siteKey={turnstileSiteKey} />
                </div>
              ) : null}

              {/* Error or validation message */}
              {message ? (
                <p
                  className={`p-3 rounded-xl ${
                    statusTone === "success"
                      ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-200"
                      : "bg-red-500/15 border border-red-500/30 text-red-200"
                  } text-xs text-center font-medium`}
                  role="alert"
                  aria-live="polite"
                >
                  {message}
                </p>
              ) : null}

              {/* Submit FlowButton */}
              <div className="pt-2">
                <FlowButton
                  type="submit"
                  variant="secondary"
                  size="md"
                  fullWidth
                  loading={pending}
                  disabled={pending}
                  text={t(pending ? "button.sending" : "button.continue")}
                />
              </div>

              {/* Switch between Login and Signup */}
              <div className="pt-4 border-t border-white/10 text-center">
                {signup ? (
                  <p className="text-xs text-neutral-400">
                    Already have an account?{" "}
                    <Link
                      href="/login"
                      className="text-white font-medium underline underline-offset-4 hover:text-neutral-200 transition-colors"
                    >
                      Log in
                    </Link>
                  </p>
                ) : (
                  <p className="text-xs text-neutral-400">
                    Don&apos;t have an account?{" "}
                    <Link
                      href={`/signup?role=${defaultRole}`}
                      className="text-white font-medium underline underline-offset-4 hover:text-neutral-200 transition-colors"
                    >
                      Create account
                    </Link>
                  </p>
                )}
              </div>
            </form>
          </>
        )}
      </div>
    </SignInPageLayout>
  );
}
