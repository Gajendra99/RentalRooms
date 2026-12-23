"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Heart, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { PropertyCard } from "@/components/PropertyCard";
import { SerializedProperty, WISHLIST_MAX_LIMIT } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { CardSkeleton, Spinner } from "@/components/Spinner";

interface WishlistEntry {
  wishlistItemId: string;
  savedAt: string;
  isInactive: boolean;
  inactiveLabel: string | null;
  property: SerializedProperty;
}

export default function WishlistPage() {
  const { setWishlistCount, notify } = useApp();
  const [items, setItems] = useState<WishlistEntry[]>([]);
  const [inactiveCount, setInactiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        items: WishlistEntry[];
        inactiveCount: number;
      }>("/api/v1/wishlist");
      setItems(res.data.items);
      setInactiveCount(res.data.inactiveCount);
      setWishlistCount(res.data.items.length);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify, setWishlistCount]);

  useEffect(() => {
    void loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (propertyId: string) => {
    if (busyId === propertyId) return;
    setBusyId(propertyId);
    try {
      const res = await apiFetch<{ count: number }>(`/api/v1/wishlist/${propertyId}`, {
        method: "DELETE",
      });
      setItems((prev) => {
        const next = prev.filter((i) => i.property.id !== propertyId);
        setInactiveCount(next.filter((i) => i.isInactive).length);
        return next;
      });
      setWishlistCount(res.data.count);
      notify("Removed from wishlist.", "info");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleClearInactive = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      const res = await apiFetch<{ removedCount: number }>("/api/v1/wishlist", {
        method: "DELETE",
      });
      notify(`Removed ${res.data.removedCount} inactive propert${res.data.removedCount === 1 ? "y" : "ies"}.`, "success");
      await loadWishlist();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="inline-flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Heart className="h-5 w-5 text-rose-500" />
            My Wishlist ({items.length}/{WISHLIST_MAX_LIMIT})
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Save up to {WISHLIST_MAX_LIMIT} properties. If an owner disables or sells out a listing, it automatically turns Inactive here.
          </p>
        </div>

        <div className="flex gap-2">
          {inactiveCount > 0 && (
            <button onClick={handleClearInactive} disabled={clearing} className="btn-secondary text-xs">
              {clearing ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
              {clearing ? "Clearing..." : `Clear Inactive (${inactiveCount})`}
            </button>
          )}
          <Link href="/user/compare" className="btn-primary text-xs">
            Compare Saved
          </Link>
        </div>
      </div>

      {inactiveCount > 0 && (
        <div className="mb-6 flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {inactiveCount} saved propert{inactiveCount === 1 ? "y is" : "ies are"} now{" "}
            <strong>Inactive</strong> (rented out, sold out, or disabled by the owner). You can remove them anytime to free up space.
          </span>
        </div>
      )}

      {loading ? (
        <CardSkeleton count={4} />
      ) : items.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-sm font-medium">Your wishlist is empty.</p>
          <p className="mt-1 text-xs text-zinc-500">Tap the heart icon on any room to save it here (up to 20).</p>
          <Link href="/search" className="btn-primary mt-4">
            Browse Rooms
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((entry) => (
            <PropertyCard
              key={entry.wishlistItemId}
              property={{
                ...entry.property,
                ownerVerified: entry.property.owner?.isVerified,
                isInactive: entry.isInactive,
                inactiveLabel: entry.inactiveLabel,
              }}
              isSaved
              wishlistBusy={busyId === entry.property.id}
              onToggleWishlist={handleRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}
