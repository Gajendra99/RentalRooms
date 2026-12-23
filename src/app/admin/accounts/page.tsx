"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Registered Users & Owners</h1>
          <p className="mt-1 text-xs text-zinc-500">Verify owners, monitor activity, or suspend accounts.</p>
        </div>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name/email..." className="input w-48 py-2" />
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="input w-auto py-2">
            <option value="">All Roles</option>
            <option value="OWNER">Owners</option>
            <option value="USER">Users</option>
          </select>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-xs">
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
                          className={a.status === "ACTIVE" ? "btn-danger px-2.5 py-1 text-[11px]" : "btn-primary px-2.5 py-1 text-[11px]"}
                        >
                          {a.status === "ACTIVE" ? "Suspend" : "Activate"}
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
    </div>
  );
}
