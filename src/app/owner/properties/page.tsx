"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Edit, Plus, Power, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatMoney, humanizeCode, isPropertyInactive, SerializedProperty } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader, Spinner } from "@/components/Spinner";

interface OwnerProperty extends SerializedProperty {
  wishlistCount: number;
  inquiryCount: number;
}

export default function OwnerPropertiesPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<OwnerProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: OwnerProperty[] }>("/api/v1/owner/properties");
      setItems(res.data.items);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: string, status: string, reason = "") => {
    if (busyId === id) return;
    setBusyId(id);
    try {
      const res = await apiFetch<{ affectedWishlists: number; markedInactiveInWishlists: boolean }>(
        `/api/v1/owner/properties/${id}/status`,
        {
          method: "PATCH",
          body: { status, disabledReason: reason },
        }
      );
      if (res.data.markedInactiveInWishlists && res.data.affectedWishlists > 0) {
        notify(
          `Marked ${humanizeCode(status)}. Now shown as Inactive in ${res.data.affectedWishlists} wishlist(s).`,
          "success"
        );
      } else {
        notify(`Property status updated to ${humanizeCode(status)}.`, "success");
      }
      await load();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const duplicate = async (id: string) => {
    if (busyId === id) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/v1/owner/properties/${id}/duplicate`, { method: "POST" });
      notify("Property duplicated as Draft.", "success");
      await load();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string) => {
    if (busyId === id || !confirm("Delete this property permanently?")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/v1/owner/properties/${id}`, { method: "DELETE" });
      notify("Property deleted.", "info");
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
          <h1 className="text-2xl font-semibold tracking-tight">My Properties</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Mark any sold-out property as Disabled/Rented — it will automatically become Inactive in users&apos; wishlists.
          </p>
        </div>
        <Link href="/owner/properties/new" className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Property
        </Link>
      </div>

      {loading ? (
        <PageLoader label="Loading your properties..." />
      ) : items.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-sm font-medium">You haven&apos;t added any properties yet.</p>
          <Link href="/owner/properties/new" className="btn-primary mt-4">
            Create Your First Listing
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((p) => {
            const inactive = isPropertyInactive(p.status);
            const cover =
              p.images.find((i) => i.isCover)?.url ||
              p.images[0]?.url ||
              "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80";

            return (
              <div key={p.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <img
                  src={cover}
                  alt={p.title}
                  className={`h-24 w-full rounded-xl object-cover sm:w-36 ${inactive ? "grayscale opacity-70" : ""}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/properties/${p.id}`} className="truncate text-sm font-semibold hover:underline">
                      {p.title}
                    </Link>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        p.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      {humanizeCode(p.status)}
                    </span>
                    {p.isFeatured && (
                      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-medium text-white">
                        Featured
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {p.locality}, {p.city} · {p.areaSqft} sqft ·{" "}
                    <strong>{formatMoney(p.rentAmount, p.currency)}/mo</strong>
                  </p>
                  <p className="mt-1 text-[11px] text-zinc-400">
                    {p.viewsCount} views · {p.wishlistCount} saved · {p.inquiryCount} inquiries
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {busyId === p.id ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs text-zinc-500 dark:border-zinc-800">
                      <Spinner className="h-3.5 w-3.5" />
                      Updating...
                    </span>
                  ) : (
                    <>
                      {inactive ? (
                        <button
                          onClick={() => updateStatus(p.id, "ACTIVE")}
                          className="btn-secondary px-2.5 py-1.5 text-xs text-emerald-600"
                        >
                          <Power className="h-3.5 w-3.5" />
                          Re-activate
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => updateStatus(p.id, "SOLD_OUT", "Property sold out / rented out.")}
                            className="btn-secondary px-2.5 py-1.5 text-xs text-amber-600"
                          >
                            Mark Sold Out
                          </button>
                          <button
                            onClick={() => updateStatus(p.id, "DISABLED", "Listing disabled by owner.")}
                            className="btn-secondary px-2.5 py-1.5 text-xs"
                          >
                            Disable
                          </button>
                        </>
                      )}
                      <Link href={`/owner/properties/${p.id}/edit`} className="btn-secondary px-2.5 py-1.5 text-xs">
                        <Edit className="h-3.5 w-3.5" />
                      </Link>
                      <button onClick={() => duplicate(p.id)} title="Duplicate" className="btn-secondary px-2.5 py-1.5 text-xs">
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => remove(p.id)} title="Delete" className="btn-secondary px-2.5 py-1.5 text-xs text-red-500">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
