"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { adminAccessError, approveAdminRequest, listAdminRequests, signOutSuperadmin, type AdminRequest } from "@/app/services/adminAccessService";
import { useAuth } from "@/context/AuthContext";

const statuses = {
  awaiting_verification: "Awaiting email verification",
  pending_approval: "Ready for approval",
  approved: "Approved",
  locked: "Verification locked",
  expired: "Code expired",
};
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const formatDate = (value: string | null) => value ? dateFormat.format(new Date(value)) : "—";

export default function AdminApprovals() {
  const { logout } = useAuth();
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [requests, setRequests] = useState<AdminRequest[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setRequests(null);
    listAdminRequests(page, controller.signal)
      .then((response) => {
        setRequests(response.data);
        setLastPage(response.last_page);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(adminAccessError(failure, "Could not load admin requests."));
      });

    return () => controller.abort();
  }, [page, refresh]);

  async function approve(request: AdminRequest) {
    if (!window.confirm(`Approve admin access for ${request.email}?`)) return;

    setBusy(request.user_id);
    setError("");
    try {
      await approveAdminRequest(request.user_id);
      setRefresh((value) => value + 1);
    } catch (failure) {
      setError(adminAccessError(failure, "Could not approve the admin request."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="min-h-dvh bg-[#edf3f1] px-4 py-8 text-[#082c28] sm:px-8">
      <section className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-3 text-xl font-bold sm:text-2xl"><ShieldCheck className="shrink-0 text-[#056455]" aria-hidden="true" />Admin access requests</h1>
          <button type="button" className="shrink-0 rounded-lg border border-[#056455] px-3 py-2 text-sm font-semibold" onClick={() => void signOutSuperadmin().finally(logout).catch(() => undefined)}>Sign out</button>
        </header>
        {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          {requests?.length ? (
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-[#082c28] text-white">
                <tr>{["Email", "Status", "Requested", "Code expiry", "Verified", "Failed attempts", "Approved", "Action"].map((label) => <th key={label} scope="col" className="px-3 py-3 font-semibold">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {requests.map((request) => (
                  <tr key={request.user_id}>
                    <td className="px-3 py-3 font-semibold">{request.email}</td>
                    <td className="px-3 py-3">{statuses[request.status]}</td>
                    <td className="px-3 py-3">{formatDate(request.requested_at)}</td>
                    <td className="px-3 py-3">{formatDate(request.expires_at)}</td>
                    <td className="px-3 py-3">{formatDate(request.verified_at)}</td>
                    <td className="px-3 py-3">{request.attempts}</td>
                    <td className="px-3 py-3">{formatDate(request.approved_at)}</td>
                    <td className="px-3 py-3">{request.status === "pending_approval" && (
                      <button type="button" disabled={busy !== null} onClick={() => void approve(request)} className="rounded-lg bg-green-700 px-3 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-60">
                        {busy === request.user_id ? "Approving…" : "Approve"}
                      </button>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : !error && (
            <p role="status" className="p-5 text-sm text-slate-600">{requests ? "No admin access requests yet." : "Loading admin requests…"}</p>
          )}
        </div>
        {lastPage > 1 && (
          <nav aria-label="Request pages" className="mt-4 flex items-center justify-between text-sm">
            <button type="button" disabled={page <= 1} className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => { setError(""); setPage(page - 1); }}>Previous</button>
            <span>Page {page} of {lastPage}</span>
            <button type="button" disabled={page >= lastPage} className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => { setError(""); setPage(page + 1); }}>Next</button>
          </nav>
        )}
      </section>
    </main>
  );
}
