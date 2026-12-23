"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BadgeCheck, Trash2, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useApp } from "@/components/Providers";
import { PageLoader, Spinner } from "@/components/Spinner";

interface AccountRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  isVerified: boolean;
  createdAt: string;
  _count: {
    properties: number;
    wishlistItems: number;
    sentInquiries: number;
    receivedInquiries: number;
  };
}

export default function AdminAccountsPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<AccountRow[]>([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AccountRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (roleFilter) sp.set("role", roleFilter);
      if (q.trim()) sp.set("q", q.trim());
      const res = await apiFetch<{ items: AccountRow[] }>(`/api/v1/admin/accounts?${sp.toString()}`);
      setItems(res.data.items);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [roleFilter, q, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateAccount = async (id: string, body: Record<string, unknown>) => {
    if (busyId === id) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/v1/admin/accounts/${id}`, { method: "PATCH", body });
      notify("Account updated.", "success");
      await load();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/admin/accounts/${deleteTarget.id}`, { method: "DELETE" });
      notify(`Deleted ${deleteTarget.name} and all related data.`, "success");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Registered Users &amp; Owners</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Verify owners, suspend accounts, or permanently delete a user and all related properties &amp; data.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name/email..." className="input w-48 py-2" />
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="input w-auto py-2">
            <option value="">All Roles</option>
            <option value="OWNER">Owners</option>
            <option value="USER">Users</option>
          </select>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-zinc-200 dark:border-zinc-800">
            <tr className="text-zinc-500">
              <th className="p-4">Name</th>
              <th className="p-4">Role</th>
              <th className="p-4">Status</th>
              <th className="p-4">Activity</th>
              <th className="p-4">Joined</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {loading ? (
              <tr><td colSpan={6} className="p-4"><PageLoader label="Loading accounts..." /></td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={6} className="p-8 text-center text-zinc-500">No accounts found.</td></tr>
            ) : items.map((a) => (
              <tr key={a.id}>
                <td className="p-4">
                  <p className="inline-flex items-center gap-1 font-semibold">
                    {a.name}
                    {a.isVerified && <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />}
                  </p>
                  <p className="text-zinc-500">{a.email} {a.phone ? `· ${a.phone}` : ""}</p>
                </td>
                <td className="p-4">{a.role}</td>
                <td className="p-4">
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">{a.status}</span>
                </td>
                <td className="p-4 text-zinc-500">
                  {a.role === "OWNER"
                    ? `${a._count.properties} properties · ${a._count.receivedInquiries} inq`
                    : `${a._count.wishlistItems} saved · ${a._count.sentInquiries} inq`}
                </td>
                <td className="p-4 text-zinc-500">{new Date(a.createdAt).toLocaleDateString()}</td>
                <td className="p-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    {busyId === a.id ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 text-zinc-500">
                        <Spinner className="h-3.5 w-3.5" />
                        Updating...
                      </span>
                    ) : (
                      <>
                        {a.role === "OWNER" && (
                          <button
                            onClick={() => updateAccount(a.id, { isVerified: !a.isVerified })}
                            className="btn-secondary px-2.5 py-1 text-[11px]"
                          >
                            {a.isVerified ? "Unverify" : "Verify"}
                          </button>
                        )}
                        <button
                          onClick={() => updateAccount(a.id, { status: a.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })}
                          className={a.status === "ACTIVE" ? "btn-secondary px-2.5 py-1 text-[11px] text-amber-600" : "btn-primary px-2.5 py-1 text-[11px]"}
                        >
                          {a.status === "ACTIVE" ? "Suspend" : "Activate"}
                        </button>
                        <button
                          onClick={() => setDeleteTarget(a)}
                          title="Delete account & all data"
                          className="btn-danger px-2.5 py-1 text-[11px]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Permanent Cascade Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div className="card w-full max-w-md space-y-4 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold">Delete account permanently?</h2>
                  <p className="text-xs text-zinc-500">This action cannot be undone.</p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
              <p>
                Deleting <strong>{deleteTarget.name}</strong> ({deleteTarget.email}) will permanently remove:
              </p>
              <ul className="mt-2 list-inside list-disc space-y-0.5">
                <li>{deleteTarget._count.properties} listed propert{deleteTarget._count.properties === 1 ? "y" : "ies"} (+ uploaded photos &amp; utility costs)</li>
                <li>{deleteTarget._count.wishlistItems} saved wishlist item{deleteTarget._count.wishlistItems === 1 ? "" : "s"}</li>
                <li>{deleteTarget._count.sentInquiries + deleteTarget._count.receivedInquiries} related inquir{deleteTarget._count.sentInquiries + deleteTarget._count.receivedInquiries === 1 ? "y" : "ies"}</li>
                <li>All reports &amp; property edit history linked to this ID</li>
              </ul>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="btn-secondary text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="btn-danger text-xs"
              >
                {deleting ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                {deleting ? "Deleting..." : "Delete Everything"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
