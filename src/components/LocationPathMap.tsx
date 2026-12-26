"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { ExternalLink, Maximize2, MapPin } from "lucide-react";
import { DARK_MAP_STYLES, ensureGoogleMapsLoaded } from "@/lib/google-maps";
import { getClientRuntimeConfig } from "@/lib/runtime-config";
import { Spinner } from "./Spinner";

export interface TrackPoint {
  id?: string;
  clientId?: string;
  deviceId?: string;
  deviceLabel?: string | null;
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  altitude?: number | null;
  speed?: number | null;
  provider?: string | null;
  batteryPct?: number | null;
  source?: string | null;
  notes?: string | null;
  recordedAt: string;
}

export function computePathDistanceKm(points: TrackPoint[]): number {
  if (points.length < 2) return 0;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dLat = toRad(b.latitude - a.latitude);
    const dLng = toRad(b.longitude - a.longitude);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h =
      sinLat * sinLat +
      Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLng * sinLng;
    total += 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  return total;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function LocationPathMap({
  points,
  accentColor = "#2563eb",
  emptyLabel = "No location coordinates to display yet.",
  heightClass = "h-[420px]",
}: {
  points: TrackPoint[];
  accentColor?: string;
  emptyLabel?: string;
  heightClass?: string;
}) {
  const apiKey = getClientRuntimeConfig().googleMapsApiKey;
  const { resolvedTheme } = useTheme();

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);
  const infoWindowRef = useRef<any>(null);

  const [loading, setLoading] = useState(Boolean(apiKey));
  const [error, setError] = useState<string | null>(null);

  const sortedPoints = useMemo(() => {
    return [...points]
      .filter(
        (p) =>
          Number.isFinite(p.latitude) &&
          Number.isFinite(p.longitude) &&
          p.latitude >= -90 &&
          p.latitude <= 90 &&
          p.longitude >= -180 &&
          p.longitude <= 180
      )
      .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime());
  }, [points]);

  const latest = sortedPoints[sortedPoints.length - 1] ?? null;

  useEffect(() => {
    if (!apiKey) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    ensureGoogleMapsLoaded(apiKey)
      .then(() => {
        if (cancelled || !containerRef.current) return;
        const win = window as any;
        const gmaps = win.google?.maps;
        if (!gmaps?.Map) {
          throw new Error("Google Maps SDK did not initialize.");
        }

        if (!mapRef.current) {
          const initialCenter = latest
            ? { lat: latest.latitude, lng: latest.longitude }
            : { lat: 20.5937, lng: 78.9629 };
          mapRef.current = new gmaps.Map(containerRef.current, {
            center: initialCenter,
            zoom: latest ? 13 : 5,
            mapTypeControl: true,
            streetViewControl: false,
            fullscreenControl: true,
            styles: resolvedTheme === "dark" ? DARK_MAP_STYLES : [],
          });
          infoWindowRef.current = new gmaps.InfoWindow();
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setError((err as Error).message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // Intentionally initialize once per apiKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setOptions({
      styles: resolvedTheme === "dark" ? DARK_MAP_STYLES : [],
    });
  }, [resolvedTheme]);

  const fitBounds = () => {
    const win = window as any;
    const gmaps = win.google?.maps;
    const map = mapRef.current;
    if (!map || !gmaps || sortedPoints.length === 0) return;

    if (sortedPoints.length === 1) {
      map.setCenter({ lat: sortedPoints[0].latitude, lng: sortedPoints[0].longitude });
      map.setZoom(15);
      return;
    }

    const bounds = new gmaps.LatLngBounds();
    for (const p of sortedPoints) {
      bounds.extend({ lat: p.latitude, lng: p.longitude });
    }
    map.fitBounds(bounds, 48);
  };

  useEffect(() => {
    const win = window as any;
    const gmaps = win.google?.maps;
    const map = mapRef.current;
    if (!map || !gmaps) return;

    for (const overlay of overlaysRef.current) {
      if (typeof overlay.setMap === "function") overlay.setMap(null);
    }
    overlaysRef.current = [];
    if (infoWindowRef.current) infoWindowRef.current.close();

    if (sortedPoints.length === 0) return;

    const path = sortedPoints.map((p) => ({ lat: p.latitude, lng: p.longitude }));

    if (path.length >= 2) {
      const polyline = new gmaps.Polyline({
        path,
        geodesic: true,
        strokeColor: accentColor,
        strokeOpacity: 0.9,
        strokeWeight: 4,
        icons: [
          {
            icon: {
              path: gmaps.SymbolPath.FORWARD_CLOSED_ARROW,
              scale: 2.8,
              fillColor: accentColor,
              fillOpacity: 1,
              strokeColor: "#ffffff",
              strokeWeight: 1,
            },
            offset: "60px",
            repeat: "120px",
          },
        ],
      });
      polyline.setMap(map);
      overlaysRef.current.push(polyline);
    }

    sortedPoints.forEach((p, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === sortedPoints.length - 1;

      const marker = new gmaps.Marker({
        position: { lat: p.latitude, lng: p.longitude },
        map,
        title: `#${idx + 1} · ${new Date(p.recordedAt).toLocaleString()}`,
        zIndex: isEnd ? 20 : isStart ? 15 : 5,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: isEnd ? 9 : isStart ? 7 : 4.5,
          fillColor: isEnd ? "#ef4444" : isStart ? "#10b981" : accentColor,
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: isEnd ? 3 : 2,
        },
      });

      marker.addListener("click", () => {
        const label = isEnd ? "Latest Point" : isStart ? "Start Point" : `Point #${idx + 1}`;
        const ts = escapeHtml(new Date(p.recordedAt).toLocaleString());
        const coords = `${p.latitude.toFixed(6)}, ${p.longitude.toFixed(6)}`;
        const details = [
          p.accuracy != null ? `Accuracy: ±${Math.round(p.accuracy)}m` : null,
          p.provider ? `Provider: ${escapeHtml(p.provider)}` : null,
          p.batteryPct != null ? `Battery: ${p.batteryPct}%` : null,
          p.source ? `Source: ${escapeHtml(p.source)}` : null,
          p.deviceLabel || p.deviceId
            ? `Device: ${escapeHtml(p.deviceLabel || p.deviceId || "")}`
            : null,
        ]
          .filter(Boolean)
          .join("<br/>");

        infoWindowRef.current?.setContent(
          `<div style="font-family:system-ui,sans-serif;color:#111;font-size:12px;line-height:1.45;min-width:180px;">` +
            `<div style="font-weight:600;margin-bottom:2px;">${label}</div>` +
            `<div style="color:#52525b;">${ts}</div>` +
            `<div style="margin-top:4px;font-family:ui-monospace,monospace;">${coords}</div>` +
            (details ? `<div style="margin-top:4px;color:#3f3f46;">${details}</div>` : "") +
            `</div>`
        );
        infoWindowRef.current?.open(map, marker);
      });

      overlaysRef.current.push(marker);
    });

    fitBounds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedPoints, accentColor, loading]);

  if (!apiKey || error) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-zinc-900/50">
        <MapPin className="mx-auto h-6 w-6 text-zinc-400" />
        <p className="mt-2 text-sm font-medium">
          {error ? `Map could not load: ${error}` : "Google Maps API key not configured"}
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          {sortedPoints.length > 0
            ? `${sortedPoints.length} coordinates loaded below. Open the latest point directly in Google Maps.`
            : emptyLabel}
        </p>
        {latest && (
          <a
            href={`https://www.google.com/maps?q=${latest.latitude},${latest.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary mt-3 inline-flex items-center gap-1.5 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open latest ({latest.latitude.toFixed(5)}, {latest.longitude.toFixed(5)})
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
      <div ref={containerRef} className={`w-full ${heightClass}`} />

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80 dark:bg-zinc-950/80">
          <Spinner className="h-6 w-6 text-zinc-500" />
        </div>
      )}

      {!loading && sortedPoints.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/65 px-4 text-center dark:bg-zinc-950/65">
          <p className="rounded-lg bg-white px-4 py-2 text-xs font-medium text-zinc-600 shadow dark:bg-zinc-900 dark:text-zinc-300">
            {emptyLabel}
          </p>
        </div>
      )}

      {sortedPoints.length > 0 && (
        <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fitBounds}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 shadow-sm hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-100"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Fit Path
          </button>
          <span className="inline-flex items-center gap-3 rounded-lg border border-zinc-200 bg-white/95 px-2.5 py-1.5 text-[11px] text-zinc-700 shadow-sm dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-300">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Start
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accentColor }} /> Path
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Latest
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
