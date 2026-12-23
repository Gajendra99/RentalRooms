"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";
import { humanizeCode } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader, Spinner } from "@/components/Spinner";

interface OwnerInquiry {
  id: string;
  message: string;
  occupants: number;
  status: string;
  ownerReply: string | null;
  moveInDate: string | null;
  preferredVisitDate: string | null;
  contactPhone: string | null;
  property: { id: string; title: string; city: string };
  user: { name: string; email: string; phone?: string | null };
}

export default function OwnerInquiriesPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<OwnerInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: OwnerInquiry[] }>("/api/v1/inquiries");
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

  const sendReply = async (id: string, status: string) => {
    if (busyId === id) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/v1/inquiries/${id}`, {
        method: "PATCH",
        body: { status, ownerReply: replies[id] || "" },
      });
      notify("Inquiry updated!", "success");
      await load();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Tenant Inquiries & Visits</h1>
      <p className="mt-1 text-xs text-zinc-500">Reply to users interested in your rooms.</p>

      {loading ? (
        <PageLoader label="Loading inquiries..." />
      ) : items.length === 0 ? (
        <div className="card mt-6 p-10 text-center text-sm text-zinc-500">
          No tenant inquiries received yet.
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {items.map((inq) => (
            <div key={inq.id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{inq.property.title}</p>
                  <p className="text-xs text-zinc-500">
                    From: <strong>{inq.user.name}</strong> ({inq.user.email})
                    {inq.contactPhone ? ` · ${inq.contactPhone}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] dark:bg-zinc-800">
                  {humanizeCode(inq.status)}
                </span>
              </div>

              <p className="text-sm text-zinc-700 dark:text-zinc-300">{inq.message}</p>
              <p className="text-xs text-zinc-500">
                Occupants: {inq.occupants}
                {inq.moveInDate ? ` · Move-in: ${new Date(inq.moveInDate).toLocaleDateString()}` : ""}
                {inq.preferredVisitDate ? ` · Visit: ${new Date(inq.preferredVisitDate).toLocaleDateString()}` : ""}
              </p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={replies[inq.id] ?? inq.ownerReply ?? ""}
                  onChange={(e) => setReplies((prev) => ({ ...prev, [inq.id]: e.target.value }))}
                  placeholder="Write a reply..."
                  className="input flex-1"
                />
                <button disabled={busyId === inq.id} onClick={() => sendReply(inq.id, "VISIT_SCHEDULED")} className="btn-secondary text-xs">
                  {busyId === inq.id && <Spinner className="h-3.5 w-3.5" />}
                  Schedule Visit
                </button>
                <button disabled={busyId === inq.id} onClick={() => sendReply(inq.id, "RESPONDED")} className="btn-primary text-xs">
                  {busyId === inq.id && <Spinner className="h-3.5 w-3.5" />}
                  Send Reply
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
