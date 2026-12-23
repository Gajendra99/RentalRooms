"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatMoney, humanizeCode, SerializedProperty } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader } from "@/components/Spinner";

interface WishlistEntry {
  isInactive: boolean;
  property: SerializedProperty;
}

export default function ComparePage() {
  const { notify } = useApp();
  const [items, setItems] = useState<WishlistEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ items: WishlistEntry[] }>("/api/v1/wishlist")
      .then((res) => setItems(res.data.items.filter((i) => !i.isInactive).slice(0, 4)))
      .catch((err) => notify((err as Error).message, "error"))
      .finally(() => setLoading(false));
  }, [notify]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Compare Saved Properties</h1>
      <p className="mt-1 text-xs text-zinc-500">Side-by-side comparison of up to 4 active properties from your wishlist.</p>

      {loading ? (
        <PageLoader label="Loading comparison..." />
      ) : items.length === 0 ? (
        <div className="card mt-6 p-10 text-center">
          <p className="text-sm font-medium">Save at least 2 active rooms to compare.</p>
          <Link href="/search" className="btn-primary mt-4">Search Rooms</Link>
        </div>
      ) : (
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className="p-4 text-zinc-500">Feature</th>
                {items.map(({ property: p }) => (
                  <th key={p.id} className="p-4">
                    <Link href={`/properties/${p.id}`} className="font-semibold hover:underline">
                      {p.title}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              <tr><td className="p-4 font-medium text-zinc-500">Rent</td>{items.map(({ property: p }) => <td key={p.id} className="p-4 font-semibold">{formatMoney(p.rentAmount, p.currency)}/mo</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Est. Total (fixed extras)</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{formatMoney(p.estimatedMonthlyTotal, p.currency)}/mo</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Area (sq ft)</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{p.areaSqft} sqft</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Type</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{humanizeCode(p.propertyType)}</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Bathroom / Kitchen</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{humanizeCode(p.bathroomType)} / {humanizeCode(p.kitchenType)}</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Parking</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{p.hasParking ? `${humanizeCode(p.parkingType || "Yes")} (${humanizeCode(p.parkingCover || "Open")})` : "No"}</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Shared Area</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{p.hasSharedArea ? p.sharedAreaDetails.join(", ") || "Yes" : "No"}</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Available For</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{p.availableFor.map(humanizeCode).join(", ")}</td>)}</tr>
              <tr><td className="p-4 font-medium text-zinc-500">Restrictions</td>{items.map(({ property: p }) => <td key={p.id} className="p-4">{p.restrictions.join(", ") || "None"}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
