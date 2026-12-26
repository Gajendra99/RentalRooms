"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileUp, RefreshCw, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useApp } from "@/components/Providers";
import { PageLoader } from "@/components/Spinner";
import {
  computePathDistanceKm,
  LocationPathMap,
  TrackPoint,
} from "@/components/LocationPathMap";

interface DeviceSummary {
  deviceId: string;
  deviceLabel: string;
  count: number;
  lastRecordedAt: string | null;
  lastLatitude: number | null;
  lastLongitude: number | null;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeImportedPoint(raw: Record<string, unknown>, idx: number): TrackPoint | null {
  const lat = Number(raw.latitude ?? raw.lat);
  const lng = Number(raw.longitude ?? raw.lng ?? raw.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  const tsRaw = raw.recordedAt ?? raw.timestamp ?? raw.recorded_at ?? raw.time;
  let recordedAt = new Date().toISOString();
  if (typeof tsRaw === "number" && Number.isFinite(tsRaw)) {
    recordedAt = new Date(tsRaw).toISOString();
  } else if (typeof tsRaw === "string" && tsRaw.trim()) {
    const parsed = new Date(tsRaw.trim());
    if (!Number.isNaN(parsed.getTime())) recordedAt = parsed.toISOString();
  }

  const numOrNull = (v: unknown) => {
    if (v === undefined || v === null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  return {
    id: String(raw.clientId ?? raw.client_id ?? raw.id ?? `file-${idx}`),
    clientId: raw.clientId ? String(raw.clientId) : raw.client_id ? String(raw.client_id) : undefined,
    deviceId: raw.deviceId ? String(raw.deviceId) : raw.device_id ? String(raw.device_id) : undefined,
    deviceLabel: raw.deviceLabel ? String(raw.deviceLabel) : raw.device_label ? String(raw.device_label) : null,
    latitude: lat,
    longitude: lng,
    accuracy: numOrNull(raw.accuracy),
    altitude: numOrNull(raw.altitude),
    speed: numOrNull(raw.speed),
    provider: raw.provider ? String(raw.provider) : null,
    batteryPct: numOrNull(raw.batteryPct ?? raw.battery_pct),
    source: raw.source ? String(raw.source) : "RECOVERY_FILE",
    notes: raw.notes ? String(raw.notes) : null,
    recordedAt,
  };
}

function parseRecoveryFileContent(fileName: string, content: string): TrackPoint[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  const looksJson = fileName.toLowerCase().endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[");
  if (looksJson) {
    const parsed = JSON.parse(trimmed);
    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.points)
        ? parsed.points
        : Array.isArray(parsed?.data)
          ? parsed.data
          : [];
    return list
      .map((item, idx) =>
        item && typeof item === "object"
          ? normalizeImportedPoint(item as Record<string, unknown>, idx)
          : null
      )
      .filter((p): p is TrackPoint => p !== null);
  }

  // CSV fallback
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.replace(/^\uFEFF/, ""));
  const points: TrackPoint[] = [];

  for (let i = 1; i < lines.length; i++) {
    const vals = parseCsvLine(lines[i]);
    const row: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      row[h] = vals[idx] ?? "";
    });
    const pt = normalizeImportedPoint(row, i);
    if (pt) points.push(pt);
  }
  return points;
}

function PointsTable({ points }: { points: TrackPoint[] }) {
  if (points.length === 0) return null;
  const recentFirst = [...points].reverse();
  return (
    <div className="mt-4 max-h-72 overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-zinc-50 text-[11px] text-zinc-500 dark:bg-zinc-900">
          <tr>
            <th className="px-3 py-2 font-medium">#</th>
            <th className="px-3 py-2 font-medium">Recorded At</th>
            <th className="px-3 py-2 font-medium">Coordinates</th>
            <th className="px-3 py-2 font-medium">Accuracy</th>
            <th className="px-3 py-2 font-medium">Provider</th>
            <th className="px-3 py-2 font-medium">Battery</th>
            <th className="px-3 py-2 font-medium">Source</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {recentFirst.map((p, idx) => (
            <tr key={`${p.clientId ?? p.id ?? idx}-${p.recordedAt}`} className="hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40">
              <td className="px-3 py-2 text-zinc-400">{points.length - idx}</td>
              <td className="whitespace-nowrap px-3 py-2">{new Date(p.recordedAt).toLocaleString()}</td>
              <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px]">
                {p.latitude.toFixed(6)}, {p.longitude.toFixed(6)}
              </td>
              <td className="px-3 py-2 text-zinc-500">
                {p.accuracy != null ? `±${Math.round(p.accuracy)}m` : "—"}
              </td>
              <td className="px-3 py-2 text-zinc-500">{p.provider || "—"}</td>
              <td className="px-3 py-2 text-zinc-500">
                {p.batteryPct != null ? `${p.batteryPct}%` : "—"}
              </td>
              <td className="px-3 py-2">
                <span
                  className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-medium ${
                    p.source === "OFFLINE_SYNC"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                      : p.source === "RECOVERY_FILE"
                        ? "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200"
                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                  }`}
                >
                  {p.source || "LIVE"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminLocationsPage() {
  const { notify } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [devices, setDevices] = useState<DeviceSummary[]>([]);
  const [points, setPoints] = useState<TrackPoint[]>([]);
  const [selectedDevice, setSelectedDevice] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Separate recovery file state (never touches live points or database)
  const [recoveryPoints, setRecoveryPoints] = useState<TrackPoint[]>([]);
  const [recoveryFileName, setRecoveryFileName] = useState<string | null>(null);

  const loadLocations = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedDevice) params.set("deviceId", selectedDevice);
        if (fromDate) params.set("from", fromDate);
        if (toDate) params.set("to", toDate);
        params.set("limit", "2000");

        const res = await apiFetch<{ devices: DeviceSummary[]; points: TrackPoint[] }>(
          `/api/v1/locations?${params.toString()}`
        );
        setDevices(res.data.devices);
        setPoints(res.data.points);
      } catch (err) {
        if (!silent) notify((err as Error).message, "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedDevice, fromDate, toDate, notify]
  );

  useEffect(() => {
    loadLocations(false);
  }, [loadLocations]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      loadLocations(true);
    }, 30000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadLocations]);

  const liveDistanceKm = useMemo(() => computePathDistanceKm(points), [points]);
  const offlineSyncedCount = useMemo(
    () => points.filter((p) => p.source === "OFFLINE_SYNC").length,
    [points]
  );
  const latestPoint = points[points.length - 1] ?? null;

  const recoveryDistanceKm = useMemo(
    () => computePathDistanceKm(recoveryPoints),
    [recoveryPoints]
  );

  const handleDownloadLiveJson = () => {
    if (points.length === 0) return;
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), count: points.length, points }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `locations-${selectedDevice || "all"}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRecoveryFile = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseRecoveryFileContent(file.name, text);
      if (parsed.length === 0) {
        notify("No valid latitude/longitude records found in that file.", "error");
        return;
      }
      setRecoveryFileName(file.name);
      setRecoveryPoints(parsed);
      notify(`Loaded ${parsed.length} points into the separate recovery map.`, "success");
    } catch (err) {
      notify(`Could not read file: ${(err as Error).message}`, "error");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/dashboard"
            className="mb-1 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Location Tracker</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Live database path on the main map, plus a separate viewer for uploaded recovery files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs dark:border-zinc-800">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded"
            />
            Auto-refresh (30s)
          </label>
          <button
            type="button"
            onClick={() => loadLocations(true)}
            className="btn-secondary inline-flex items-center gap-1.5 text-xs"
            disabled={refreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleDownloadLiveJson}
            className="btn-secondary inline-flex items-center gap-1.5 text-xs"
            disabled={points.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
        </div>
      </div>

      {/* SECTION 1: MAIN LIVE / SAVED PATH MAP */}
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Live Path Map (Database)</h2>
            <p className="text-xs text-zinc-500">
              Updates automatically as your phone posts new or offline-synced coordinates.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-500">Device</span>
              <select
                value={selectedDevice}
                onChange={(e) => setSelectedDevice(e.target.value)}
                className="input h-8 min-w-[160px] py-1 text-xs"
              >
                <option value="">All Devices ({devices.length})</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.deviceLabel} ({d.count})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-500">From</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="input h-8 py-1 text-xs"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-zinc-500">To</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="input h-8 py-1 text-xs"
              />
            </label>
            {(selectedDevice || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDevice("");
                  setFromDate("");
                  setToDate("");
                }}
                className="btn-secondary h-8 text-xs"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="text-[11px] text-zinc-500">Saved Points</p>
            <p className="mt-1 text-xl font-semibold">{points.length}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="text-[11px] text-zinc-500">Offline-Synced</p>
            <p className="mt-1 text-xl font-semibold">{offlineSyncedCount}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="text-[11px] text-zinc-500">Path Distance</p>
            <p className="mt-1 text-xl font-semibold">{liveDistanceKm.toFixed(2)} km</p>
          </div>
          <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="text-[11px] text-zinc-500">Latest Update</p>
            <p className="mt-1 truncate text-xs font-semibold">
              {latestPoint ? new Date(latestPoint.recordedAt).toLocaleString() : "—"}
            </p>
            {latestPoint && (
              <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                {latestPoint.latitude.toFixed(5)}, {latestPoint.longitude.toFixed(5)}
              </p>
            )}
          </div>
        </div>

        {loading ? (
          <PageLoader label="Loading location history..." />
        ) : (
          <>
            <LocationPathMap
              points={points}
              accentColor="#2563eb"
              emptyLabel="No coordinates saved for the selected filters yet."
            />
            <PointsTable points={points} />
          </>
        )}
      </section>

      {/* SECTION 2: SEPARATE RECOVERY FILE MAP */}
      <section className="card mt-6 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Recovery File Map (Separate Viewer)</h2>
            <p className="text-xs text-zinc-500">
              Upload a `.json` or `.csv` file exported from the Flutter app to inspect its path separately without altering the live map or database.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="hidden"
              onChange={(e) => handleRecoveryFile(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary inline-flex items-center gap-1.5 text-xs"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload Recovery File
            </button>
            {recoveryPoints.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRecoveryPoints([]);
                  setRecoveryFileName(null);
                }}
                className="btn-secondary inline-flex items-center gap-1.5 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear File
              </button>
            )}
          </div>
        </div>

        {recoveryFileName && (
          <div className="mb-3 flex flex-wrap items-center gap-4 rounded-lg border border-orange-200 bg-orange-50/70 px-3 py-2 text-xs text-orange-900 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-orange-200">
            <span className="font-medium">File: {recoveryFileName}</span>
            <span>{recoveryPoints.length} points</span>
            <span>Distance: {recoveryDistanceKm.toFixed(2)} km</span>
          </div>
        )}

        <LocationPathMap
          points={recoveryPoints}
          accentColor="#f97316"
          emptyLabel="Upload an exported .json or .csv file from the mobile app to plot its separate path here."
          heightClass="h-[380px]"
        />
        <PointsTable points={recoveryPoints} />
      </section>
    </div>
  );
}
