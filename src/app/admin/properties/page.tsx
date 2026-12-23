"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { History, Sparkles, X } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { FieldChange, formatChangeValue, formatMoney, humanizeCode, SerializedProperty } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader, Spinner } from "@/components/Spinner";

interface AdminProp extends SerializedProperty {
  wishlistCount: number;
  inquiryCount: number;
  reportCount: number;
}

interface ChangeLogItem {
  id: string;
  action: string;
  summary: string;
  changedByName: string;
  changedByRole: string;
  changes: FieldChange[];
  createdAt: string;
}

export default function AdminPropertiesPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<AdminProp[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [historyProp, setHistoryProp] = useState<AdminProp | null>(null);
  const [historyLogs, setHistoryLogs] = useState<ChangeLogItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const openHistory = async (prop: AdminProp) => {
    setHistoryProp(prop);
    setHistoryLogs([]);
    setHistoryLoading(true);
    try {
      const res = await apiFetch<{ items: ChangeLogItem[] }>(
        `/api/v1/admin/property-logs?propertyId=${prop.id}`
      );
      setHistoryLogs(res.data.items);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setHistoryLoading(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const url = filter ? `/api/v1/admin/properties?status=${filter}` : "/api/v1/admin/properties";
      const res = await apiFetch<{ items: AdminProp[] }>(url);
      setItems(res.data.items);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [filter, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const review = async (id: string, body: Record<string, unknown>) => {
    if (busyId === id) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/v1/admin/properties/${id}/review`, {
        method: "PATCH",
        body,
      });
      notify("Property updated.", "success");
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
          <h1 className="text-2xl font-semibold tracking-tight">All Properties</h1>
          <p className="mt-1 text-xs text-zinc-500">Approve, disable, or boost listings to Show on Top (future paid feature).</p>
        </div>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className="input w-auto py-2">
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending</option>
          <option value="RENTED">Rented</option>
          <option value="SOLD_OUT">Sold Out</option>
          <option value="DISABLED">Disabled</option>
          <option value="DRAFT">Draft</option>
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead className="border-b border-zinc-200 dark:border-zinc-800">
            <tr className="text-zinc-500">
              <th className="p-4">Property</th>
              <th className="p-4">Owner</th>
              <th className="p-4">Rent</th>
              <th className="p-4">Status</th>
              <th className="p-4">Stats</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {loading ? (
              <tr><td colSpan={6} className="p-4"><PageLoader label="Loading properties..." /></td></tr>
            ) : items.map((p) => (
              <tr key={p.id}>
                <td className="p-4">
                  <Link href={`/properties/${p.id}`} className="font-semibold hover:underline">
                    {p.title}
                  </Link>
                  <p className="text-zinc-500">{p.locality}, {p.city} · {p.areaSqft} sqft</p>
                </td>
                <td className="p-4">{p.owner?.name}</td>
                <td className="p-4 font-medium">{formatMoney(p.rentAmount, p.currency)}/mo</td>
                <td className="p-4">
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
                    {humanizeCode(p.status)}
                  </span>
                </td>
                <td className="p-4 text-zinc-500">
                  {p.wishlistCount} saved · {p.inquiryCount} inq · {p.reportCount} rep
                </td>
                <td className="p-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    {busyId === p.id ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 text-zinc-500">
                        <Spinner className="h-3.5 w-3.5" />
                        Updating...
                      </span>
                    ) : (
                      <>
                        <button
                          onClick={() => void openHistory(p)}
                          className="btn-secondary px-2.5 py-1 text-[11px]"
                        >
                          <History className="h-3 w-3" />
                          History
                        </button>
                        <button
                          onClick={() => review(p.id, { isFeatured: !p.isFeatured, featuredDays: p.isFeatured ? 0 : 30 })}
                          className={`btn-secondary px-2.5 py-1 text-[11px] ${p.isFeatured ? "text-amber-600" : ""}`}
                        >
                          <Sparkles className="h-3 w-3" />
                          {p.isFeatured ? "Unfeature" : "Feature"}
                        </button>
                        {p.status !== "ACTIVE" ? (
                          <button onClick={() => review(p.id, { status: "ACTIVE" })} className="btn-primary px-2.5 py-1 text-[11px]">
                            Activate
                          </button>
                        ) : (
                          <button onClick={() => review(p.id, { status: "DISABLED", rejectionReason: "Disabled by Admin" })} className="btn-danger px-2.5 py-1 text-[11px]">
                            Disable
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Property Change History Modal (Before -> After Audit Log) */}
      {historyProp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => setHistoryProp(null)}
        >
          <div
            className="card flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold">Edit History — {historyProp.title}</h2>
                <p className="text-[11px] text-zinc-500">
                  Owner: {historyProp.owner?.name} · Full before &amp; after change log
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryProp(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {historyLoading ? (
                <PageLoader label="Loading change history..." />
              ) : historyLogs.length === 0 ? (
                <p className="py-10 text-center text-xs text-zinc-500">
                  No edit history logged for this property yet. Future edits will appear here automatically.
                </p>
              ) : (
                <div className="space-y-3">
                  {historyLogs.map((log) => (
                    <div key={log.id} className="rounded-xl border border-zinc-200 p-3.5 text-xs dark:border-zinc-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold dark:bg-zinc-800">
                            {humanizeCode(log.action)}
                          </span>
                          <span className="font-medium">{log.changedByName}</span>
                          <span className="text-zinc-400">({log.changedByRole})</span>
                        </div>
                        <span className="text-[11px] text-zinc-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <p className="mt-1.5 text-zinc-600 dark:text-zinc-300">{log.summary}</p>

                      {log.changes.length > 0 && (
                        <div className="mt-2.5 divide-y divide-zinc-100 rounded-lg bg-zinc-50 px-3 py-1 dark:divide-zinc-800 dark:bg-zinc-950">
                          {log.changes.map((c, idx) => (
                            <div key={`${log.id}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-[11px]">
                              <span className="font-medium text-zinc-600 dark:text-zinc-400">{c.label}</span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700 line-through dark:bg-rose-950/50 dark:text-rose-300">
                                  {formatChangeValue(c.oldValue)}
                                </span>
                                <span className="text-zinc-400">→</span>
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                  {formatChangeValue(c.newValue)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
