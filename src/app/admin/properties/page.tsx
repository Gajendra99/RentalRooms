"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatMoney, humanizeCode, SerializedProperty } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader, Spinner } from "@/components/Spinner";

interface AdminProp extends SerializedProperty {
  wishlistCount: number;
  inquiryCount: number;
  reportCount: number;
}

export default function AdminPropertiesPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<AdminProp[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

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
    </div>
  );
}
