"use client";

import { useEffect, useState } from "react";
import { adminAccessError, listAdminRequests, listOverallUsers } from "@/app/services/adminAccessService";

const otpStatus = {
  awaiting_verification: "Awaiting verification",
  pending_approval: "Verified",
  approved: "Verified",
  locked: "Locked",
  expired: "Expired",
};
const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const formatDate = (value: string | null) => value ? formatter.format(new Date(value)) : "—";

export default function ReadOnlyDirectory({ type }: { type: "users" | "otp" }) {
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [rows, setRows] = useState<{ key: number; cells: (string | number)[] }[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setRows(null);
      setError("");
      try {
        if (type === "users") {
          const result = await listOverallUsers(page, controller.signal);
          if (controller.signal.aborted) return;
          setRows(result.data.map((user) => {
            const accountType = user.user_type?.toLowerCase();
            const accountLabel = accountType === "i" ? "Individual" : accountType === "c" ? "Company / Corporate" : user.user_type;
            return {
              key: user.id,
              cells: [
                user.full_name || "—", user.email, accountLabel || "—",
                user.access_role === "sa" ? "Super Admin" : user.access_role === "a" ? "Admin" : "User",
                formatDate(user.created_at),
              ],
            };
          }));
          setLastPage(result.last_page);
        } else {
          const result = await listAdminRequests(page, controller.signal);
          if (controller.signal.aborted) return;
          setRows(result.data.map((request) => ({
            key: request.user_id,
            cells: [
              request.full_name || "—", request.email, otpStatus[request.status],
              formatDate(request.requested_at), formatDate(request.expires_at), request.attempts,
            ],
          })));
          setLastPage(result.last_page);
        }
      } catch (failure) {
        if (!controller.signal.aborted) setError(adminAccessError(failure, "Could not load this list."));
      }
    }

    void load();
    return () => controller.abort();
  }, [page, type]);

  const headings = type === "users"
    ? ["Full name", "Email", "Account type", "Role", "Created"]
    : ["Full name", "Email", "OTP status", "Requested", "Code expiry", "Failed attempts"];

  return (
    <section className="pt-5 text-[#082c28]">
      <h1 className="mb-5 text-2xl font-bold">{type === "users" ? "Overall Users" : "OTP generate list"}</h1>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        {error ? (
          <p role="alert" className="p-5 text-sm text-red-700">{error}</p>
        ) : rows?.length ? (
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-[#082c28] text-white">
              <tr>{headings.map((heading) => <th key={heading} scope="col" className="px-4 py-3">{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((row) => (
                <tr key={row.key}>
                  {row.cells.map((cell, index) => <td key={headings[index]} className="px-4 py-3">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p role="status" className="p-5 text-sm text-slate-600">{rows ? "No records found." : "Loading…"}</p>
        )}
      </div>
      {lastPage > 1 && (
        <nav aria-label="Result pages" className="mt-4 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1} className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => setPage((current) => current - 1)}>Previous</button>
          <span>Page {page} of {lastPage}</span>
          <button type="button" disabled={page >= lastPage} className="rounded-lg border px-3 py-2 disabled:opacity-50" onClick={() => setPage((current) => current + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
