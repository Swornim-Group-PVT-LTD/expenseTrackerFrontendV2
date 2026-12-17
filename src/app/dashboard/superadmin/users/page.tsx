"use client";

import { Pencil, Search, ShieldMinus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  adminAccessError,
  deleteOverallUser,
  listOverallUsers,
  revokeOverallUserAdminRole,
  setOverallUserStatus,
  updateOverallUser,
  type AccountGroup,
  type OverallUser,
  type UserFilters,
  type UserDetails,
} from "@/app/services/adminAccessService";

const editFields: { name: keyof UserDetails; label: string }[] = [
  { name: "first_name", label: "First name" },
  { name: "middle_name", label: "Middle name" },
  { name: "last_name", label: "Last name" },
  { name: "email", label: "Email" },
];
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const iconButton = "grid size-9 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";
const secondary = "rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50";

const accountTabs: { value: AccountGroup; label: string }[] = [
  { value: "all", label: "All Users" },
  { value: "individual", label: "Individual" },
  { value: "corporate", label: "Corporate" },
  { value: "admin", label: "Admin" },
  { value: "superadmin", label: "Super Admin" },
];
const filterInput = "mt-1 block h-10 w-full min-w-0 max-w-full appearance-none box-border rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal focus:border-[#056455] focus:outline-2 focus:outline-[#056455]/20";

function getAccountGroup(user: OverallUser): AccountGroup | null {
  if (user.access_role === "a") return "admin";
  if (user.access_role === "sa") return "superadmin";

  const type = user.user_type?.trim().toLowerCase();
  if (type === "i" || type === "individual") return "individual";
  if (type === "c" || type === "company" || type === "corporate" || type === "company/corporate") {
    return "corporate";
  }

  return null;
}

function toApiDate(value: string, endOfDay = false) {
  if (!value) return undefined;

  const localTime = endOfDay ? "23:59:59" : "00:00:00";
  const date = new Date(`${value}T${localTime}`);

  return `${date.toISOString().slice(0, 19)}+00:00`;
}

export default function OverallUsers() {
  const [group, setGroup] = useState<AccountGroup>("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filters, setFilters] = useState<UserFilters>({});
  const [filterError, setFilterError] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [tabFilterMismatch, setTabFilterMismatch] = useState(false);
  const [users, setUsers] = useState<OverallUser[] | null>(null);
  const [edit, setEdit] = useState<{ id: number; details: UserDetails } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<{ kind: "delete" | "revoke"; user: OverallUser } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogVisible = edit !== null || confirmation !== null;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (dialogVisible && !element.open) element.showModal();
    if (!dialogVisible && element.open) element.close();
  }, [dialogVisible]);

  useEffect(() => {
    const controller = new AbortController();
    setUsers(null);
    setTabFilterMismatch(false);
    setError("");
    listOverallUsers(page, controller.signal, "current", {
      ...filters,
      account_group: group === "all" ? undefined : group,
    })
      .then((response) => {
        if (!controller.signal.aborted) {
          if (page > response.last_page) {
            setPage(response.last_page);
            return;
          }

          const current = response.data.filter((user) => !user.deleted_at);
          const matching = group === "all" ? current : current.filter((user) => getAccountGroup(user) === group);
          setTabFilterMismatch(matching.length !== current.length);
          setUsers(matching);
          setLastPage(response.last_page);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(adminAccessError(failure, "Could not load users."));
      });
    return () => controller.abort();
  }, [page, refresh, group, filters]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (from && to && from > to) {
      setFilterError("Created to must be at or after Created from.");
      return;
    }

    setFilterError("");
    setNotice("");
    setPage(1);
    setFilters({
      search: search.trim() || undefined,
      created_from: toApiDate(from),
      created_to: toApiDate(to, true),
    });
  }

  function clearFilters() {
    setSearch("");
    setFrom("");
    setTo("");
    setFilterError("");
    setNotice("");
    setPage(1);
    setFilters({});
  }

  function startEdit(user: OverallUser) {
    setError("");
    setNotice("");
    setEdit({
      id: user.id,
      details: {
        first_name: user.first_name ?? "",
        middle_name: user.middle_name,
        last_name: user.last_name ?? "",
        email: user.email,
      },
    });
  }

  async function mutate(id: number, operation: () => Promise<OverallUser>, message: string) {
    setBusy(id);
    setError("");
    setNotice("");
    try {
      const saved = await operation();
      if (saved.deleted_at || (group !== "all" && getAccountGroup(saved) !== group)) {
        setUsers((current) => current?.filter((user) => user.id !== id) ?? null);
        setRefresh((current) => current + 1);
      } else {
        setUsers((current) => current?.map((user) => user.id === id ? saved : user) ?? null);
      }
      setConfirmation(null);
      setEdit((current) => current?.id === id ? null : current);
      setNotice(message);
    } catch (failure) {
      setError(adminAccessError(failure, "Could not save the change."));
    } finally {
      setBusy(null);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit || busy !== null) return;

    void mutate(edit.id, () => updateOverallUser(edit.id, edit.details), "User details updated.");
  }

  function closePopup() {
    setEdit(null);
    setConfirmation(null);
    setError("");
  }

  return (
    <section className="pt-5 text-[#082c28]">
      <h1 className="mb-5 text-2xl font-bold">Overall Users</h1>
      <div className="mb-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div role="group" aria-label="Filter by account group" className="flex flex-wrap gap-1 border-b border-slate-200 px-3 py-2">
          {accountTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={group === tab.value}
              disabled={busy !== null}
              onClick={() => {
                if (tab.value === group) return;
                setUsers(null);
                setTabFilterMismatch(false);
                setGroup(tab.value);
                setPage(1);
                setNotice("");
              }}
              className={`rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#056455] disabled:opacity-50 ${group === tab.value ? "bg-[#082c28] text-white" : "text-slate-700 hover:bg-slate-100"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <form onSubmit={applyFilters} className="p-4">
          <fieldset disabled={busy !== null} className="grid min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <label className="min-w-0 text-sm font-semibold">
              Search users
              <input type="search" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or email" className={filterInput} />
            </label>
            <label className="min-w-0 text-sm font-semibold">
              Created from
              <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className={filterInput} aria-describedby="user-filter-timezone" />
            </label>
            <label className="min-w-0 text-sm font-semibold">
              Created to
              <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className={filterInput} aria-describedby="user-filter-timezone" />
            </label>
            <div className="flex items-center gap-2">
              <button type="submit" className="flex min-h-10 items-center gap-2 rounded-lg bg-[#056455] px-3 text-sm font-semibold text-white hover:bg-[#082c28] disabled:opacity-50">
                <Search className="size-4" aria-hidden="true" /> Search
              </button>
              <button type="button" onClick={clearFilters} className={`min-h-10 ${secondary}`}>Clear</button>
            </div>
          </fieldset>
          <p id="user-filter-timezone" className="mt-2 text-xs text-slate-600">Dates use your device’s time zone.</p>
          {filterError && <p role="alert" className="mt-2 text-sm text-red-700">{filterError}</p>}
        </form>
      </div>
      {tabFilterMismatch && (
        <p role="status" className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          The server returned accounts outside this tab. Matching accounts may be split across multiple pages.
        </p>
      )}
      {notice && <p role="status" className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
      {error && !dialogVisible && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <dialog
        ref={dialog}
        aria-labelledby="user-action-title"
        onCancel={(event) => {
          event.preventDefault();
          if (busy === null) closePopup();
        }}
        className="fixed inset-0 m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-[#082c28] shadow-2xl backdrop:bg-slate-950/55"
      >
        <h2 id="user-action-title" className="mb-3 text-lg font-bold">{confirmation?.kind === "delete" ? "Delete account?" : confirmation?.kind === "revoke" ? "Revoke admin access?" : "Edit account?"}</h2>
        {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {edit && (
          <form onSubmit={save}>
            <fieldset disabled={busy !== null}>
              <div className="grid gap-3 sm:grid-cols-2">
                {editFields.map(({ name, label }) => (
                  <label key={name} className="text-sm font-semibold">
                    {label}
                    <input
                      type={name === "email" ? "email" : "text"}
                      value={edit.details[name] ?? ""}
                      maxLength={255}
                      required={name !== "middle_name"}
                      onChange={(event) => setEdit({ ...edit, details: { ...edit.details, [name]: event.target.value } })}
                      className="mt-1 block w-full rounded-lg border border-slate-300 p-2 font-normal"
                    />
                  </label>
                ))}
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={closePopup} className={secondary}>Cancel</button>
                <button type="submit" className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50">
                  {busy === edit.id ? "Saving…" : "Save changes"}
                </button>
              </div>
            </fieldset>
          </form>
        )}
        {confirmation && (
          <>
            <p className="text-sm text-slate-700">
              {confirmation.kind === "delete" ? (
                <>Delete <strong>{confirmation.user.email}</strong>? The account will be disabled and moved to the Deleted Account log.</>
              ) : (
                <>Revoke admin access for <strong>{confirmation.user.email}</strong>? Their current sessions will end. They’ll use regular sign-in with the same password.</>
              )}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" disabled={busy !== null} onClick={closePopup} className={secondary}>Cancel</button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => {
                  const { kind, user } = confirmation;
                  void mutate(
                    user.id,
                    () => kind === "delete" ? deleteOverallUser(user.id) : revokeOverallUserAdminRole(user.id),
                    kind === "delete" ? "User deleted." : "Admin access revoked.",
                  );
                }}
                className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {confirmation.kind === "delete"
                  ? busy !== null ? "Deleting…" : "Delete account"
                  : busy !== null ? "Revoking…" : "Revoke admin access"}
              </button>
            </div>
          </>
        )}
      </dialog>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        {users?.length ? (
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[#082c28] text-white">
              <tr>{["Full name", "Email", "Account type", "Role", "Created", "Status", "Actions"].map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((user) => {
                const accountType = user.user_type?.trim().toLowerCase();
                const accountLabel = accountType === "i" ? "Individual" : accountType === "c" ? "Company / Corporate" : user.user_type;
                const manageable = user.access_role !== "sa" && !user.deleted_at;
                const status = user.deleted_at ? "Deleted" : user.is_active ? "Active" : "Disabled";

                return (
                  <tr key={user.id}>
                    <td className="px-4 py-3">{user.full_name || "—"}</td>
                    <td className="px-4 py-3">{user.email}</td>
                    <td className="px-4 py-3">{accountLabel || "—"}</td>
                    <td className="px-4 py-3">{user.access_role === "sa" ? "Super Admin" : user.access_role === "a" ? "Admin" : "User"}</td>
                    <td className="px-4 py-3">{user.created_at ? dateFormat.format(new Date(user.created_at)) : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        {manageable && (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={user.is_active}
                            aria-label={`Account active for ${user.email}`}
                            disabled={busy !== null}
                            onClick={() => void mutate(user.id, () => setOverallUserStatus(user.id, !user.is_active), user.is_active ? "User disabled." : "User enabled.")}
                            className={`relative h-6 w-11 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:opacity-50 ${user.is_active ? "bg-green-700" : "bg-slate-400"}`}
                          >
                            <span aria-hidden="true" className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white transition-transform ${user.is_active ? "translate-x-5" : ""}`} />
                          </button>
                        )}
                        <span>{status}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {manageable && (
                        <div className="flex gap-3">
                          <button
                            type="button"
                            disabled={busy !== null}
                            aria-label={`Edit user ${user.email}`}
                            title="Edit user"
                            onClick={() => startEdit(user)}
                            className={`${iconButton} text-[#056455] hover:bg-teal-50 focus-visible:outline-[#056455]`}
                          >
                            <Pencil className="size-4" aria-hidden="true" />
                          </button>
                          {user.access_role === "a" && (
                            <button
                              type="button"
                              disabled={busy !== null}
                              aria-label={`Revoke admin access for ${user.email}`}
                              title="Revoke admin access"
                              className={group === "admin"
                                ? "inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-200 px-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:opacity-50"
                                : `${iconButton} text-amber-800 hover:bg-amber-50 focus-visible:outline-amber-700`}
                              onClick={() => {
                                setError("");
                                setNotice("");
                                setConfirmation({ kind: "revoke", user });
                              }}
                            >
                              <ShieldMinus className="size-4 shrink-0" aria-hidden="true" />
                              {group === "admin" && "Revoke admin access"}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy !== null}
                            aria-label={`Delete user ${user.email}`}
                            title="Delete user"
                            className={`${iconButton} text-red-700 hover:bg-red-50 focus-visible:outline-red-700`}
                            onClick={() => {
                              setError("");
                              setNotice("");
                              setConfirmation({ kind: "delete", user });
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : !error && (
          <p role="status" className="p-5 text-sm text-slate-600">
            {users
              ? group === "admin"
                ? "No admin accounts match this view. Revoke admin access appears beside each listed admin."
                : "No users found."
              : "Loading users…"}
          </p>
        )}
      </div>
      {lastPage > 1 && (
        <nav aria-label="User pages" className="mt-4 flex items-center justify-between text-sm">
          <button type="button" disabled={page <= 1 || busy !== null} className={secondary} onClick={() => { setEdit(null); setNotice(""); setPage(page - 1); }}>Previous</button>
          <span>Page {page} of {lastPage}</span>
          <button type="button" disabled={page >= lastPage || busy !== null} className={secondary} onClick={() => { setEdit(null); setNotice(""); setPage(page + 1); }}>Next</button>
        </nav>
      )}
    </section>
  );
}
