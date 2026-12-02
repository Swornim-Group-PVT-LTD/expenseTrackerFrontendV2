"use client";
import { useTranslation } from "react-i18next";
import { useId, useRef, useState } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, LockKeyhole, Mail, MessageSquare, Phone, ShieldAlert, X } from "lucide-react";
import Link from "next/link";
import LanguageSelector from "@/app/components/LanguageSelector";
import { useRouter } from "next/navigation";
import { AccountDisabledError, InvalidCredentialsError, loginService } from "@/app/services/loginService";

import { useAuth } from "@/context/AuthContext";

const LoginForm = ({ role }: { role?: "a" | "sa" }) => {
  const { t } = useTranslation();
  const label = role === "sa" ? t("Sign In as Super Admin") : role === "a" ? t("Sign In as Admin") : t("Sign in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const formId = useId();
  const [message, setMessage] = useState("");
  const [invalidCredentials, setInvalidCredentials] = useState(false);
  const credentialsHint = role === "sa"
    ? t("Check the email and password for your Super Admin account.")
    : role === "a"
      ? t("Check the email and password for your Admin account.")
      : t("Check your email and password, then try again.");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const loginInProgress = useRef(false);
  const disabledDialog = useRef<HTMLDialogElement>(null);

  const { login } = useAuth();

  const router = useRouter();

  function clearFeedback() {
    setMessage("");
    setInvalidCredentials(false);
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (loginInProgress.current) return;

    loginInProgress.current = true;
    setIsSubmitting(true);
    clearFeedback();

    try {
      const loginType = role === "sa" ? "superadmin" : role === "a" ? "admin" : "main";
      const { access_token: token, user } = await loginService({ email, password, login_type: loginType });

      if ((user.access_role ?? null) !== (role ?? null)) {
        throw new InvalidCredentialsError();
      }

      document.cookie = `access_token=${token}; path=/; Secure; SameSite=Strict`;
      login(user);
      router.replace(user.access_role === "sa" ? "/dashboard/admin-approvals" : "/dashboard");
    } catch (error) {
      loginInProgress.current = false;
      setIsSubmitting(false);
      if (error instanceof AccountDisabledError) {
        disabledDialog.current?.showModal();
        return;
      }

      if (error instanceof InvalidCredentialsError) {
        setInvalidCredentials(true);
        return;
      }

      setMessage(error instanceof Error ? error.message : t("Login failed"));
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-[#edf3f1] px-4 py-8 dark:bg-[#071f1d] sm:px-6">
      <section
        aria-labelledby={`${formId}-title`}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#dbe7e3] bg-white shadow-[0_16px_48px_rgba(8,44,40,0.12)]"
      >
        <div className="relative isolate grid place-items-center overflow-hidden border-b-4 border-[#f7bd51] bg-linear-to-br from-[#082c28] to-[#056455] px-6 py-7 sm:py-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -bottom-36 -z-10 size-64 rounded-full border border-white/15 bg-white/5 ring-24 ring-white/5"
          />
          <img src="/app-logo.png" alt={t("Expense Tracker")} className="h-14 max-w-full object-contain sm:h-16" />
        </div>

        <div className="px-6 py-7 sm:px-9 sm:py-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 id={`${formId}-title`} className="text-2xl font-bold tracking-tight text-[#082c28] sm:text-3xl">
            {label}
            </h1>
            <LanguageSelector />
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4" aria-busy={isSubmitting}>
            <div>
              <label htmlFor={`${formId}-email`} className="mb-1.5 block text-sm font-semibold text-[#082c28]">
                {t("Email")}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#056455]" aria-hidden="true" />
                <input
                  id={`${formId}-email`}
                  name="email"
                  type="email"
                  autoComplete="username"
                  className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pr-3.5 pl-10 text-base text-[#082c28] transition-colors focus:border-[#056455] focus:ring-2 focus:ring-[#056455]/20 focus:outline-none"
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); clearFeedback(); }}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor={`${formId}-password`} className="mb-1.5 block text-sm font-semibold text-[#082c28]">
                {t("Password")}
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#056455]" aria-hidden="true" />
                <input
                  id={`${formId}-password`}
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 pr-12 pl-10 text-base text-[#082c28] transition-colors focus:border-[#056455] focus:ring-2 focus:ring-[#056455]/20 focus:outline-none"
                  value={password}
                  onChange={(event) => { setPassword(event.target.value); clearFeedback(); }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? t("Hide password") : t("Show password")}
                  className="absolute inset-y-0 right-0.5 grid w-11 cursor-pointer place-items-center rounded-lg text-[#056455] hover:bg-teal-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#056455]"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {!invalidCredentials && (
              <div className="text-right text-sm">
                <Link href="/authentication/forgot-password" className="rounded font-semibold text-[#056455] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455]">
                  {t("Forgot password?")}
                </Link>
              </div>
            )}

            {(invalidCredentials || message) && (
              <div className="rounded-xl border border-rose-200 border-l-4 border-l-rose-600 bg-rose-50/80 px-3.5 py-3 sm:px-4">
                <div role="alert" className="flex items-start gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rose-100 text-rose-700" aria-hidden="true">
                    <CircleAlert className="size-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-5 text-rose-950">
                      {invalidCredentials ? t("Check your sign-in details") : t("Unable to sign in")}
                    </p>
                    <p className="mt-1 break-words text-sm leading-5 text-rose-900">
                      {invalidCredentials ? credentialsHint : message}
                    </p>
                  </div>
                </div>
                {invalidCredentials && (
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 pl-11 text-sm font-semibold text-[#056455]">
                    <Link href="/authentication/forgot-password" className="rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">
                      {t("Reset password")}
                    </Link>
                    {role && (
                      <Link href="/authentication/login" className="rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2">
                        {t("Regular sign-in")}
                      </Link>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#f7bd51] text-[#12332d] enabled:hover:bg-[#edaf3c] flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? t("Signing in…") : label}
              {!isSubmitting && <ArrowRight className="size-4" aria-hidden="true" />}
            </button>
          </form>

          <Link href="/authentication/request-admin-access" className="mt-4 block text-center text-sm font-semibold text-[#056455] underline-offset-4 hover:underline">
            {t("Request Admin Access")}
          </Link>

          <p className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
            {t("Don’t have an account?")}{" "}
            <Link href="/authentication/register" className="rounded font-semibold text-[#056455] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455]">
              {t("Register")}
            </Link>
          </p>
        </div>
      </section>
      <dialog
        ref={disabledDialog}
        aria-labelledby={`${formId}-disabled-title`}
        aria-describedby={`${formId}-disabled-description`}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-[26rem] overflow-y-auto rounded-3xl border border-[#dbe7e3] bg-white p-0 text-[#082c28] shadow-[0_24px_80px_rgba(8,44,40,0.28)] backdrop:bg-[#071f1d]/60"
      >
        <div className="relative border-b border-[#e5eeeb] bg-[#f3f8f6] px-5 pt-6 pb-5 sm:px-7">
          <form method="dialog" className="absolute top-3.5 right-3.5">
            <button
              type="submit"
              aria-label={t("Close dialog")}
              autoFocus
              className="grid size-10 cursor-pointer place-items-center rounded-full text-slate-600 transition-colors hover:bg-[#e5eeeb] hover:text-[#082c28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455]"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </form>
          <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-2xl bg-[#fff2d8] text-[#8a520c]">
            <ShieldAlert className="size-6" />
          </span>
          <h2 id={`${formId}-disabled-title`} className="text-2xl font-bold tracking-tight">
            {t("Account disabled")}
          </h2>
          <p id={`${formId}-disabled-description`} className="mt-1.5 max-w-[34ch] text-sm leading-relaxed text-slate-600">
            {t("Contact Head Office to request access to your Expense Tracker account.")}
          </p>
        </div>

        <div className="space-y-2.5 px-5 py-5 sm:px-7">
          <a
            href={`sms:+9779861198648?body=${encodeURIComponent(t("Hello Head Office, I would like to request activation of my Expense Tracker account."))}`}
            className="flex min-h-12 items-center gap-3 rounded-xl bg-[#056455] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#082c28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455]"
          >
            <MessageSquare className="size-[18px] shrink-0" aria-hidden="true" />
            <span>{t("Request activation via SMS")}</span>
            <ArrowRight className="ml-auto size-4 shrink-0" aria-hidden="true" />
          </a>
          <a
            href="tel:+9779861198648"
            className="flex min-h-12 items-center gap-3 rounded-xl border border-[#dbe7e3] px-4 py-3 text-sm font-semibold text-[#056455] transition-colors hover:bg-[#f3f8f6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455]"
          >
            <Phone className="size-[18px] shrink-0" aria-hidden="true" />
            <span>{t("Call Head Office")}</span>
            <span className="ml-auto whitespace-nowrap text-xs tabular-nums sm:text-sm" dir="ltr">+977-9861198648</span>
          </a>
        </div>
      </dialog>
    </main>
  );
};

export default LoginForm;
