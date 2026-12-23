"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { formatMoney, humanizeCode } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader } from "@/components/Spinner";

interface InquiryItem {
  id: string;
  message: string;
  moveInDate: string | null;
  preferredVisitDate: string | null;
  occupants: number;
  status: string;
  ownerReply: string | null;
  createdAt: string;
  property: {
    id: string;
    title: string;
    city: string;
    locality: string;
    rentAmount: number;
    currency: string;
    status: string;
  };
  owner: { name: string; phone?: string | null; isVerified: boolean };
}

export default function UserInquiriesPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<InquiryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ items: InquiryItem[] }>("/api/v1/inquiries?scope=sent")
      .then((res) => setItems(res.data.items))
      .catch((err) => notify((err as Error).message, "error"))
      .finally(() => setLoading(false));
  }, [notify]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">My Inquiries</h1>
      <p className="mt-1 text-xs text-zinc-500">Track messages and visit requests sent to owners.</p>

      {loading ? (
        <PageLoader label="Loading inquiries..." />
      ) : items.length === 0 ? (
        <div className="card mt-6 p-10 text-center">
          <p className="text-sm font-medium">No inquiries yet.</p>
          <Link href="/search" className="btn-primary mt-4">Find a Room</Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((inq) => (
            <div key={inq.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link href={`/properties/${inq.property.id}`} className="text-sm font-semibold hover:underline">
                    {inq.property.title}
                  </Link>
                  <p className="text-xs text-zinc-500">
                    {inq.property.locality}, {inq.property.city} · {formatMoney(inq.property.rentAmount, inq.property.currency)}/mo
                  </p>
                </div>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium dark:bg-zinc-800">
                  {humanizeCode(inq.status)}
                </span>
              </div>
              <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300">{inq.message}</p>
              <p className="mt-2 text-xs text-zinc-500">
                Owner: {inq.owner.name} · Occupants: {inq.occupants}
                {inq.preferredVisitDate ? ` · Visit: ${new Date(inq.preferredVisitDate).toLocaleDateString()}` : ""}
              </p>
              {inq.ownerReply && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <strong>Owner Reply:</strong> {inq.ownerReply}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
