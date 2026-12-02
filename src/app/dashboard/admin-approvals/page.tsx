"use client";

import { useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { adminAccessError, approveAdminRequest, listAdminRequests, type AdminRequest } from "@/app/services/adminAccessService";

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
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [requests, setRequests] = useState<AdminRequest[] | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState<AdminRequest | null>(null);
  const [approvalError, setApprovalError] = useState("");
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogOpen = selected !== null;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (dialogOpen && !element.open) element.showModal();
    if (!dialogOpen && element.open) element.close();
  }, [dialogOpen]);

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

  function review(request: AdminRequest) {
    setApprovalError("");
    setNotice("");
    setSelected(request);
  }

  async function approve() {
    if (!selected || busy !== null) return;

    const request = selected;

    setBusy(request.user_id);
    setApprovalError("");
    setError("");
    try {
      await approveAdminRequest(request.user_id);
      setSelected(null);
      setNotice(`Admin access approved for ${request.email}.`);
      setRefresh((value) => value + 1);
    } catch (failure) {
      setApprovalError(adminAccessError(failure, "Could not approve the admin request."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="pt-5 text-[#082c28]">
      <section className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-3 text-xl font-bold sm:text-2xl"><ShieldCheck className="shrink-0 text-[#056455]" aria-hidden="true" />Admin access requests</h1>
        </header>
        {notice && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
        <dialog
          ref={dialog}
          aria-labelledby="approve-access-title"
          aria-describedby="approve-access-description"
          onCancel={(event) => {
            event.preventDefault();
            if (busy === null) setSelected(null);
          }}
          className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-2xl border border-[#dbe7e3] bg-white p-0 text-[#082c28] shadow-2xl backdrop:bg-[#071f1d]/60"
        >
          {selected && (
            <>
              <div className="border-b border-[#dbe7e3] bg-[#f3f8f6] p-5 sm:p-6">
                <span className="mb-3 grid size-11 place-items-center rounded-xl bg-[#dceee8] text-[#056455]">
                  <ShieldCheck className="size-5" aria-hidden="true" />
                </span>
                <h2 id="approve-access-title" className="text-xl font-bold">Approve admin access?</h2>
                <p id="approve-access-description" className="mt-2 text-sm leading-relaxed text-slate-600">
                  This account will be able to sign in on the Admin page.
                </p>
              </div>
              <div className="space-y-4 p-5 sm:p-6">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold text-slate-600">Verified account</p>
                  <p className="mt-1 break-words text-sm font-semibold">{selected.email}</p>
                </div>
                {approvalError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{approvalError}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" autoFocus disabled={busy !== null} onClick={() => setSelected(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#056455] disabled:opacity-50">
                    Cancel
                  </button>
                  <button type="button" disabled={busy !== null} onClick={() => void approve()} className="rounded-lg bg-[#056455] px-4 py-2 text-sm font-semibold text-white hover:bg-[#082c28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#056455] disabled:opacity-60">
                    {busy !== null ? "Approving…" : "Approve access"}
                  </button>
                </div>
              </div>
            </>
          )}
        </dialog>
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
                      <button type="button" disabled={busy !== null} onClick={() => review(request)} className="rounded-lg bg-green-700 px-3 py-2 font-semibold text-white hover:bg-green-800 disabled:opacity-60">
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
    </div>
  );
}
