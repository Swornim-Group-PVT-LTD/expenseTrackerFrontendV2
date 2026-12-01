"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, KeyRound } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import {
  changeForgottenPassword,
  requestPasswordReset,
  verifyPasswordResetCode,
} from "@/app/services/passwordResetService";

type Step = "email" | "code" | "password" | "complete";

const inputClass = "mt-1.5 h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-base text-[#082c28] focus:border-[#056455] focus:ring-2 focus:ring-[#056455]/20 focus:outline-none";
const linkClass = "inline-flex items-center gap-2 rounded font-semibold text-[#056455] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455]";
const buttonClass = "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f7bd51] px-4 py-2.5 text-sm font-bold text-[#12332d] transition-colors enabled:hover:bg-[#edaf3c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455] disabled:cursor-not-allowed disabled:opacity-70";

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const resetToken = useRef("");

  useEffect(() => {
    if (seconds === 0) return;

    const timer = window.setTimeout(() => setSeconds((remaining) => remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  async function sendCode() {
    const destination = email.trim();
    await requestPasswordReset(destination);
    setEmail(destination);
    setCode("");
    setSeconds(60);
    setNotice(t("If the address is registered, a six-digit code will arrive by email."));
    setStep("code");
  }

  async function run(action: () => Promise<void>) {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? t(failure.message) : t("Please try again."));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function restart() {
    resetToken.current = "";
    setCode("");
    setPassword("");
    setConfirmation("");
    setError("");
    setNotice("");
    setStep("email");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    void run(async () => {
      if (step === "email") {
        await sendCode();
      } else if (step === "code") {
        const { reset_token } = await verifyPasswordResetCode(email, code);
        resetToken.current = reset_token;
        setCode("");
        setStep("password");
      } else if (step === "password") {
        if (password !== confirmation) throw new Error("Passwords do not match.");

        await changeForgottenPassword(email, resetToken.current, password, confirmation);
        resetToken.current = "";
        setPassword("");
        setConfirmation("");
        setStep("complete");
      }
    });
  }

  const title = {
    email: t("Reset your password"),
    code: t("Enter your reset code"),
    password: t("Choose a new password"),
    complete: t("Password changed"),
  }[step];

  return (
    <main className="grid min-h-dvh place-items-center bg-[#edf3f1] px-4 py-8 dark:bg-[#071f1d] sm:px-6">
      <section aria-labelledby="reset-title" className="w-full max-w-md overflow-hidden rounded-3xl border border-[#dbe7e3] bg-white shadow-[0_16px_48px_rgba(8,44,40,0.12)]">
        <div className="grid place-items-center border-b-4 border-[#f7bd51] bg-linear-to-br from-[#082c28] to-[#056455] px-6 py-7 sm:py-9">
          <img src="/app-logo.png" alt={t("Expense Tracker")} className="h-14 max-w-full object-contain sm:h-16" />
        </div>
        <div className="px-6 py-7 sm:px-9 sm:py-8">
          <div className="mb-4 grid size-11 place-items-center rounded-xl bg-[#e5f3ee] text-[#056455]">
            {step === "complete" ? <CheckCircle2 className="size-5" aria-hidden="true" /> : <KeyRound className="size-5" aria-hidden="true" />}
          </div>
          <h1 id="reset-title" className="text-2xl font-bold tracking-tight text-[#082c28] sm:text-3xl">{title}</h1>

          {step === "complete" ? (
            <p role="status" className="mt-2 text-sm text-slate-600">{t("You can now sign in with your new password.")}</p>
          ) : (
            <form onSubmit={submit} aria-busy={busy} className="mt-4">
              <fieldset disabled={busy} className="space-y-4">
                {step === "email" && (
                  <label className="block text-sm font-semibold text-[#082c28]">
                    {t("Email")}
                    <input type="email" name="email" autoComplete="email" maxLength={255} required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
                  </label>
                )}
                {step === "code" && (
                  <>
                    {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
                    <p className="break-all text-sm font-medium text-[#082c28]">{email}</p>
                    <label className="block text-sm font-semibold text-[#082c28]">
                      {t("Six-digit code")}
                      <input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={code} onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, ""))} className={`${inputClass} font-mono tracking-[0.35em]`} />
                    </label>
                  </>
                )}
                {step === "password" && (
                  <>
                    <label className="block text-sm font-semibold text-[#082c28]">
                      {t("New password")}
                      <input type="password" name="password" autoComplete="new-password" minLength={6} maxLength={72} required autoFocus value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
                    </label>
                    <label className="block text-sm font-semibold text-[#082c28]">
                      {t("Confirm new password")}
                      <input type="password" name="password_confirmation" autoComplete="new-password" minLength={6} maxLength={72} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={inputClass} />
                    </label>
                  </>
                )}
                {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</p>}
                <button className={buttonClass} type="submit">
                  {busy ? t("Please wait…") : step === "email" ? t("Send reset code") : step === "code" ? t("Verify code") : t("Change password")}
                  {!busy && <ArrowRight className="size-4" aria-hidden="true" />}
                </button>
                {step === "code" && (
                  <div className="flex flex-wrap justify-between gap-2 text-sm">
                    <button type="button" onClick={restart} className={linkClass}>{t("Change email")}</button>
                    <button type="button" disabled={seconds > 0 || busy} onClick={() => void run(sendCode)} className={`${linkClass} disabled:text-slate-500`}>
                      {seconds > 0 ? t("Resend in {{seconds}}s", { seconds }) : t("Resend code")}
                    </button>
                  </div>
                )}
                {step === "password" && <button type="button" onClick={restart} className={`${linkClass} text-sm`}>{t("Request a new code")}</button>}
              </fieldset>
            </form>
          )}
          <div className="mt-6 border-t border-slate-200 pt-5 text-sm">
            <Link href="/authentication/login" className={linkClass}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t("Back to sign in")}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
