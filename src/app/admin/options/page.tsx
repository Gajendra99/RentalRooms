"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { humanizeCode } from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader, Spinner } from "@/components/Spinner";

interface OptRow {
  id: string;
  category: string;
  code: string;
  label: string;
  isActive: boolean;
}

const CATEGORIES = [
  "PROPERTY_TYPE",
  "RESTRICTION",
  "AMENITY",
  "COST_TYPE",
  "AVAILABLE_FOR",
  "CURRENCY",
];

export default function AdminOptionsPage() {
  const { notify } = useApp();
  const [items, setItems] = useState<OptRow[]>([]);
  const [activeCat, setActiveCat] = useState("RESTRICTION");
  const [newLabel, setNewLabel] = useState("");
  const [newCode, setNewCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: OptRow[] }>("/api/v1/admin/options");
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

  const addOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || adding) return;
    setAdding(true);
    const code = (newCode.trim() || newLabel.trim()).toUpperCase().replace(/[^A-Z0-9]+/g, "_");
    try {
      await apiFetch("/api/v1/admin/options", {
        method: "POST",
        body: { category: activeCat, code, label: newLabel.trim() },
      });
      setNewLabel("");
      setNewCode("");
      notify("Option saved!", "success");
      await load();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setAdding(false);
    }
  };

  const remove = async (id: string) => {
    if (deletingId === id) return;
    setDeletingId(id);
    try {
      await apiFetch(`/api/v1/admin/options?id=${id}`, { method: "DELETE" });
      notify("Option removed.", "info");
      await load();
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = items.filter((i) => i.category === activeCat);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">Master Lists & Dropdown Options</h1>
      <p className="mt-1 text-xs text-zinc-500">
        Manage property types, default restrictions, amenities, cost types, available-for groups, and currencies.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setActiveCat(c)}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
              activeCat === c
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-200 dark:border-zinc-800"
            }`}
          >
            {humanizeCode(c)}
          </button>
        ))}
      </div>

      <form onSubmit={addOption} className="card mt-4 flex flex-col gap-2 p-4 sm:flex-row">
        <input
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          placeholder={`Add new ${humanizeCode(activeCat)} label...`}
          className="input flex-1"
          required
        />
        <input
          value={newCode}
          onChange={(e) => setNewCode(e.target.value)}
          placeholder="Code (optional)"
          className="input sm:w-44"
        />
        <button type="submit" disabled={adding} className="btn-primary">
          {adding ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {adding ? "Adding..." : "Add"}
        </button>
      </form>

      <div className="card mt-4 divide-y divide-zinc-100 dark:divide-zinc-800">
        {loading ? (
          <PageLoader label="Loading master list..." />
        ) : filtered.map((opt) => (
          <div key={opt.id} className="flex items-center justify-between px-4 py-3 text-sm">
            <div>
              <span className="font-medium">{opt.label}</span>
              <span className="ml-2 text-xs text-zinc-400">{opt.code}</span>
            </div>
            <button disabled={deletingId === opt.id} onClick={() => remove(opt.id)} className="text-zinc-400 hover:text-red-500 disabled:opacity-50">
              {deletingId === opt.id ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
