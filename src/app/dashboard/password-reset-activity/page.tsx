"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import apiClient from "@/app/services/apiClient";
import BASE_URL from "@/app/urlConfig/urlConfig";
import { getSessionToken } from "@/lib/session";

type ResetActivity = {
  requested_at: string;
  expires_at: string;
  status: "pending" | "verified" | "expired" | "locked" | "used";
  failed_attempts: number;
};

export default function PasswordResetActivityPage() {
  const { t, i18n } = useTranslation();
  const [activity, setActivity] = useState<ResetActivity | null>();
  const [error, setError] = useState(false);

  useEffect(() => {
    const token = getSessionToken();
    if (!token) {
      setError(true);
      return;
    }

    const controller = new AbortController();
    apiClient.get<{ data: ResetActivity | null }>(`${BASE_URL}/api/password-reset/activity`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: controller.signal,
    }).then(({ data }) => setActivity(data.data))
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });

    return () => controller.abort();
  }, []);

  const dates = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const labels = {
    pending: t("Pending"),
    verified: t("Verified"),
    expired: t("Expired"),
    locked: t("Locked"),
    used: t("Used"),
  };

  return (
    <section aria-labelledby="reset-activity-title">
      <h1 id="reset-activity-title" className="text-2xl font-bold text-[#082c28]">
        {t("Password reset activity")}
      </h1>
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <h2 className="px-5 pt-5 text-base font-semibold text-[#082c28]">{t("Latest reset request")}</h2>
        {error ? (
          <p role="alert" className="px-5 py-4 text-sm text-red-700">{t("Could not load password reset activity.")}</p>
        ) : activity ? (
          <dl className="grid gap-5 p-5 text-sm sm:grid-cols-2 xl:grid-cols-4">
            {[
              [t("Requested"), dates.format(new Date(activity.requested_at))],
              [t("Expiry"), dates.format(new Date(activity.expires_at))],
              [t("Status"), labels[activity.status]],
              [t("Failed attempts"), activity.failed_attempts],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="font-medium text-slate-600">{label}</dt>
                <dd className="mt-1 font-semibold text-[#082c28]">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p role="status" className="px-5 py-4 text-sm text-slate-600">
            {activity === undefined ? t("Loading activity…") : t("No password reset activity found.")}
          </p>
        )}
      </div>
    </section>
  );
}
