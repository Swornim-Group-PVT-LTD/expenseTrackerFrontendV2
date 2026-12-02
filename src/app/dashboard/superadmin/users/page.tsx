"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  adminAccessError,
  deleteOverallUser,
  listOverallUsers,
  setOverallUserStatus,
  updateOverallUser,
  type OverallUser,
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

export default function OverallUsers() {
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [users, setUsers] = useState<OverallUser[] | null>(null);
  const [edit, setEdit] = useState<{ id: number; details: UserDetails } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setUsers(null);
    setError("");
    listOverallUsers(page, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) {
          setUsers(response.data);
          setLastPage(response.last_page);
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(adminAccessError(failure, "Could not load users."));
      });
    return () => controller.abort();
  }, [page]);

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
      setUsers((current) => current?.map((user) => user.id === id ? saved : user) ?? null);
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

  return (
    <section className="pt-5 text-[#082c28]">
      <h1 className="mb-5 text-2xl font-bold">Overall Users</h1>
      {notice && <p role="status" className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {edit && (
        <form onSubmit={save} className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-bold">Edit user</h2>
          <fieldset disabled={busy !== null}>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
              <button type="button" onClick={() => setEdit(null)} className={secondary}>Cancel</button>
              <button type="submit" className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50">
                {busy === edit.id ? "Saving…" : "Save changes"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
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
                          <button
                            type="button"
                            disabled={busy !== null}
                            aria-label={`Delete user ${user.email}`}
                            title="Delete user"
                            className={`${iconButton} text-red-700 hover:bg-red-50 focus-visible:outline-red-700`}
                            onClick={() => {
                              if (window.confirm(`Delete ${user.email}? Their account will be disabled and their records will be retained.`)) {
                                void mutate(user.id, () => deleteOverallUser(user.id), "User deleted.");
                              }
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
          <p role="status" className="p-5 text-sm text-slate-600">{users ? "No users found." : "Loading users…"}</p>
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
