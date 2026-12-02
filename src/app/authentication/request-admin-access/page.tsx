"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { adminAccessError, requestAdminCode, verifyAdminCode } from "@/app/services/adminAccessService";

const inputClass = "mt-1.5 h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 focus:border-[#056455] focus:ring-2 focus:ring-[#056455]/20 focus:outline-none";
const linkClass = "inline-flex items-center gap-2 text-sm font-semibold text-[#056455] hover:underline";

export default function RequestAdminAccess() {
  const [step, setStep] = useState<"email" | "code" | "submitted">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  useEffect(() => {
    if (!remaining) return;

    const timer = setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  async function submit(event: { preventDefault: () => void }, resend = false) {
    event.preventDefault();
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setError("");

    try {
      if (step === "email" || resend) {
        const address = email.trim();
        await requestAdminCode(address);
        setEmail(address);
        setOtp("");
        setRemaining(60);
        setStep("code");
      } else {
        await verifyAdminCode(email, otp);
        setOtp("");
        setStep("submitted");
      }
    } catch (failure) {
      setError(adminAccessError(failure, "Unable to complete the request. Please try again."));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-[#edf3f1] px-4 py-8 dark:bg-[#071f1d]">
      <section aria-labelledby="admin-access-title" className="w-full max-w-md overflow-hidden rounded-3xl border border-[#dbe7e3] bg-white shadow-[0_16px_48px_rgba(8,44,40,0.12)]">
        <div className="grid place-items-center border-b-4 border-[#f7bd51] bg-linear-to-br from-[#082c28] to-[#056455] px-6 py-7">
          <img src="/app-logo.png" alt="Expense Tracker" className="h-14 max-w-full object-contain" />
        </div>
        <div className="p-6 sm:p-9">
          <ShieldCheck aria-hidden="true" className="mb-4 size-8 text-[#056455]" />
          <h1 id="admin-access-title" className="text-2xl font-bold text-[#082c28]">
            {step === "submitted" ? "Request submitted" : step === "code" ? "Verify your email" : "Request admin access"}
          </h1>
          {step === "submitted" ? (
            <p role="status" className="mt-3 text-sm text-slate-600">Your email is verified. A superadmin will review your request.</p>
          ) : (
            <form onSubmit={submit} aria-busy={busy} className="mt-4">
              <fieldset disabled={busy} className="space-y-4">
                {step === "email" ? (
                  <label className="block text-sm font-semibold text-[#082c28]">
                    Registered email
                    <input name="email" type="email" autoComplete="email" required maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
                  </label>
                ) : (
                  <>
                    <p className="break-words text-sm text-slate-600">If {email} is eligible, a six-digit code will arrive by email.</p>
                    <label className="block text-sm font-semibold text-[#082c28]">
                      Six-digit code
                      <span className="group relative mt-2 block">
                        <span aria-hidden="true" className="grid grid-cols-6 gap-1.5 sm:gap-2">
                          {Array.from({ length: 6 }, (_, index) => (
                            <span
                              key={index}
                              className={`grid h-12 min-w-0 place-items-center rounded-xl border bg-slate-50 font-mono text-xl font-semibold text-[#082c28] ${index === Math.min(otp.length, 5) ? "border-slate-300 group-focus-within:border-[#056455] group-focus-within:ring-2 group-focus-within:ring-[#056455]/20" : "border-slate-300"}`}
                            >
                              {otp[index] ?? ""}
                            </span>
                          ))}
                        </span>
                        <input
                          name="otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          required
                          autoFocus
                          value={otp}
                          onChange={(event) => setOtp(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
                          onPaste={(event) => {
                            event.preventDefault();
                            const digits = event.clipboardData.getData("text").replace(/[^0-9]/g, "");
                            if (!digits) return;

                            const { selectionStart, selectionEnd } = event.currentTarget;
                            const value = digits.length >= 6
                              ? digits
                              : otp.slice(0, selectionStart ?? otp.length) + digits + otp.slice(selectionEnd ?? otp.length);
                            setOtp(value.slice(0, 6));
                          }}
                          className="absolute inset-0 h-full w-full cursor-text opacity-0"
                        />
                      </span>
                    </label>
                  </>
                )}
                {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
                <button type="submit" className="min-h-12 w-full rounded-xl bg-[#f7bd51] px-4 font-bold text-[#12332d] enabled:hover:bg-[#edaf3c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455] disabled:opacity-70">
                  {busy ? "Please wait…" : step === "email" ? "Send code" : "Verify and submit request"}
                </button>
                {step === "code" && (
                  <div className="flex flex-wrap justify-between gap-3">
                    <button type="button" className={linkClass} onClick={() => { setStep("email"); setOtp(""); setError(""); }}>Change email</button>
                    <button type="button" className={`${linkClass} disabled:text-slate-500`} disabled={remaining > 0} onClick={(event) => void submit(event, true)}>
                      {remaining > 0 ? `Resend in ${remaining}s` : "Resend code"}
                    </button>
                  </div>
                )}
              </fieldset>
            </form>
          )}
          <div className="mt-6 border-t border-slate-200 pt-5">
            <Link href="/authentication/login" className={linkClass}><ArrowLeft className="size-4" aria-hidden="true" />Back to sign in</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
