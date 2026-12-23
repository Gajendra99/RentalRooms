"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { formatMoney, SerializedProperty } from "@/lib/property-utils";
import {
  DARK_MAP_STYLES,
  ensureGoogleMapsLoaded,
  fetchNewPlaceSuggestions,
  PlaceSuggestionItem,
  resolveNewPlaceSuggestion,
} from "@/lib/google-maps";
import { getClientRuntimeConfig } from "@/lib/runtime-config";
import { Spinner } from "./Spinner";

export const MAX_RADIUS_KM = 10;
export const RADIUS_OPTIONS = [1, 2, 3, 5, 7, 10] as const;

export interface SearchCenter {
  lat: number;
  lng: number;
  label: string;
}

function shortPrice(amount: number, currency: string): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    const formatted = k >= 10 ? Math.round(k) : Number(k.toFixed(1));
    const sym =
      currency === "INR"
        ? "₹"
        : currency === "USD"
          ? "$"
          : currency === "EUR"
            ? "€"
            : currency === "GBP"
              ? "£"
              : "";
    return `${sym}${formatted}k`;
  }
  return formatMoney(amount, currency);
}

function shortTitle(title: string): string {
  const clean = title.trim();
  if (clean.length <= 16) return clean;
  return `${clean.slice(0, 15).trim()}…`;
}

function zoomForRadius(km: number): number {
  if (km <= 1) return 14;
  if (km <= 3) return 13;
  if (km <= 7) return 12;
  return 11;
}

function createNamePriceOverlay(
  gmaps: any,
  lat: number,
  lng: number,
  property: SerializedProperty,
  isSelected: boolean,
  onClick: () => void
) {
  class PillOverlay extends gmaps.OverlayView {
    private el: HTMLButtonElement | null = null;

    onAdd() {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.style.position = "absolute";
      btn.style.transform = "translate(-50%, -100%)";
      btn.style.cursor = "pointer";
      btn.style.whiteSpace = "nowrap";
      btn.style.display = "inline-flex";
      btn.style.alignItems = "center";
      btn.style.gap = "6px";
      btn.style.padding = "5px 10px";
      btn.style.borderRadius = "9999px";
      btn.style.fontSize = "11px";
      btn.style.lineHeight = "1";
      btn.style.fontWeight = "600";
      btn.style.border = isSelected
        ? "2px solid #FFFFFF"
        : "1.5px solid rgba(255,255,255,0.85)";
      btn.style.boxShadow = isSelected
        ? "0 8px 20px rgba(0,0,0,0.45)"
        : "0 4px 12px rgba(0,0,0,0.32)";
      btn.style.background = isSelected
        ? "#B68942"
        : property.isFeatured
          ? "linear-gradient(135deg, #B68942, #9A7130)"
          : "#18181B";
      btn.style.color = "#FFFFFF";
      btn.style.zIndex = isSelected ? "50" : property.isFeatured ? "20" : "10";
      btn.style.transition = "transform 150ms ease, box-shadow 150ms ease";

      const nameSpan = document.createElement("span");
      nameSpan.textContent = shortTitle(property.title);
      nameSpan.style.opacity = "0.9";
      nameSpan.style.fontWeight = "500";

      const dotSpan = document.createElement("span");
      dotSpan.textContent = "·";
      dotSpan.style.opacity = "0.6";

      const priceSpan = document.createElement("span");
      priceSpan.textContent = shortPrice(property.rentAmount, property.currency);
      priceSpan.style.fontWeight = "700";

      btn.appendChild(nameSpan);
      btn.appendChild(dotSpan);
      btn.appendChild(priceSpan);

      btn.addEventListener("mouseenter", () => {
        btn.style.transform = "translate(-50%, -106%) scale(1.04)";
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "translate(-50%, -100%)";
      });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
      });

      this.el = btn;
      this.getPanes()?.overlayMouseTarget.appendChild(btn);
    }

    draw() {
      if (!this.el) return;
      const pos = this.getProjection()?.fromLatLngToDivPixel(new gmaps.LatLng(lat, lng));
      if (!pos) return;
      this.el.style.left = `${pos.x}px`;
      this.el.style.top = `${pos.y}px`;
    }

    onRemove() {
      if (this.el?.parentNode) this.el.parentNode.removeChild(this.el);
      this.el = null;
    }
  }

  return new PillOverlay();
}

export function SearchRadiusMap({
  center,
  radiusKm,
  properties,
  onCenterChange,
  onRadiusChange,
  onClearLocation,
}: {
  center: SearchCenter | null;
  radiusKm: number;
  properties: SerializedProperty[];
  onCenterChange: (next: SearchCenter) => void;
  onRadiusChange: (km: number) => void;
  onClearLocation: () => void;
}) {
  const apiKey = getClientRuntimeConfig().googleMapsApiKey;
  const { resolvedTheme } = useTheme();

  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const centerMarkerRef = useRef<any>(null);
  const circleRef = useRef<any>(null);
  const propOverlaysRef = useRef<any[]>([]);
  const geocoderRef = useRef<any>(null);
  const onCenterRef = useRef(onCenterChange);
  onCenterRef.current = onCenterChange;

  const [loading, setLoading] = useState(Boolean(apiKey));
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SerializedProperty | null>(null);

  // Places API (New) autocomplete state
  const [searchText, setSearchText] = useState(center?.label || "");
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  // Tracks the last selected/restored label so React Strict Mode remounts never reopen the dropdown
  const lastSelectedTextRef = useRef((center?.label || "").trim());

  const emitCoords = (lat: number, lng: number, fallbackLabel = "Selected area") => {
    const rLat = Number(lat.toFixed(6));
    const rLng = Number(lng.toFixed(6));
    if (!geocoderRef.current) {
      onCenterRef.current({ lat: rLat, lng: rLng, label: fallbackLabel });
      return;
    }
    geocoderRef.current.geocode(
      { location: { lat: rLat, lng: rLng } },
      (results: any[] | null, status: string) => {
        if (status === "OK" && results && results[0]) {
          const comps = results[0].address_components ?? [];
          const pick = (...types: string[]) =>
            comps.find((c: any) => types.some((t) => c.types.includes(t)))?.long_name;
          const label =
            pick("sublocality_level_1", "sublocality", "neighborhood") ||
            pick("locality") ||
            results[0].formatted_address?.split(",")[0] ||
            fallbackLabel;
          onCenterRef.current({ lat: rLat, lng: rLng, label });
        } else {
          onCenterRef.current({ lat: rLat, lng: rLng, label: fallbackLabel });
        }
      }
    );
  };

  useEffect(() => {
    if (!apiKey || !mapElRef.current) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    ensureGoogleMapsLoaded(apiKey)
      .then(() => {
        if (cancelled || !mapElRef.current) return;
        const gmaps = (window as any).google?.maps;
        if (!gmaps?.Map) {
          setError("Google Maps failed to initialize.");
          setLoading(false);
          return;
        }

        const firstPropWithCoords = properties.find((p) => p.latitude && p.longitude);
        const initialCenter = center
          ? { lat: center.lat, lng: center.lng }
          : firstPropWithCoords
            ? { lat: firstPropWithCoords.latitude!, lng: firstPropWithCoords.longitude! }
            : { lat: 28.5594, lng: 77.2065 };

        const map = new gmaps.Map(mapElRef.current, {
          center: initialCenter,
          zoom: center ? zoomForRadius(radiusKm) : 11,
          streetViewControl: false,
          mapTypeControl: false,
          clickableIcons: false,
          styles: resolvedTheme === "dark" ? DARK_MAP_STYLES : [],
        });

        geocoderRef.current = gmaps.Geocoder ? new gmaps.Geocoder() : null;
        mapRef.current = map;

        map.addListener("click", (e: any) => {
          setShowDropdown(false);
          setSelected(null);
          if (!e.latLng) return;
          emitCoords(e.latLng.lat(), e.latLng.lng());
        });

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  // Debounced Places API (New) autocomplete (only runs when user actually types new text)
  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed.length < 2 || trimmed === lastSelectedTextRef.current) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearchingPlaces(true);
      try {
        const list = await fetchNewPlaceSuggestions(trimmed);
        if (!cancelled && searchText.trim() !== lastSelectedTextRef.current) {
          setSuggestions(list);
          setShowDropdown(list.length > 0);
        }
      } catch (err) {
        if (!cancelled) {
          setError((err as Error).message || "Could not fetch place suggestions.");
        }
      } finally {
        if (!cancelled) setSearchingPlaces(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchText, apiKey]);

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setOptions({
        styles: resolvedTheme === "dark" ? DARK_MAP_STYLES : [],
      });
    }
  }, [resolvedTheme]);

  useEffect(() => {
    const gmaps = (window as any).google?.maps;
    if (!mapRef.current || !gmaps) return;

    if (!center) {
      if (centerMarkerRef.current) {
        centerMarkerRef.current.setMap(null);
        centerMarkerRef.current = null;
      }
      if (circleRef.current) {
        circleRef.current.setMap(null);
        circleRef.current = null;
      }
      return;
    }

    const pos = { lat: center.lat, lng: center.lng };
    const safeRadiusMeters = Math.min(MAX_RADIUS_KM, Math.max(1, radiusKm)) * 1000;

    if (!centerMarkerRef.current) {
      centerMarkerRef.current = new gmaps.Marker({
        position: pos,
        map: mapRef.current,
        draggable: true,
        title: `Search center: ${center.label}`,
        zIndex: 100,
      });
      centerMarkerRef.current.addListener("dragend", () => {
        const p = centerMarkerRef.current.getPosition();
        if (p) emitCoords(p.lat(), p.lng());
      });
    } else {
      centerMarkerRef.current.setPosition(pos);
    }

    if (!circleRef.current) {
      circleRef.current = new gmaps.Circle({
        map: mapRef.current,
        center: pos,
        radius: safeRadiusMeters,
        strokeColor: "#B68942",
        strokeOpacity: 0.9,
        strokeWeight: 2,
        fillColor: "#C89B54",
        fillOpacity: 0.14,
        clickable: false,
      });
    } else {
      circleRef.current.setCenter(pos);
      circleRef.current.setRadius(safeRadiusMeters);
    }

    mapRef.current.setCenter(pos);
    mapRef.current.setZoom(zoomForRadius(radiusKm));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center, radiusKm]);

  useEffect(() => {
    const gmaps = (window as any).google?.maps;
    if (!mapRef.current || !gmaps?.OverlayView) return;

    propOverlaysRef.current.forEach((o) => o.setMap(null));
    propOverlaysRef.current = [];

    for (const p of properties) {
      if (p.latitude === null || p.longitude === null) continue;
      const lat = p.hideExactAddress ? Math.round(p.latitude * 100) / 100 : p.latitude;
      const lng = p.hideExactAddress ? Math.round(p.longitude * 100) / 100 : p.longitude;

      const overlay = createNamePriceOverlay(
        gmaps,
        lat,
        lng,
        p,
        selected?.id === p.id,
        () => setSelected(p)
      );
      overlay.setMap(mapRef.current);
      propOverlaysRef.current.push(overlay);
    }
  }, [properties, selected]);

  const handlePickSuggestion = async (item: PlaceSuggestionItem) => {
    lastSelectedTextRef.current = item.primaryText.trim();
    setSuggestions([]);
    setShowDropdown(false);
    setSearchText(item.primaryText);
    setSearchingPlaces(true);
    try {
      const resolved = await resolveNewPlaceSuggestion(item);
      if (resolved) {
        onCenterRef.current({
          lat: resolved.latitude,
          lng: resolved.longitude,
          label: resolved.displayName || item.primaryText,
        });
      }
    } catch (err) {
      setError((err as Error).message || "Unable to resolve selected place.");
    } finally {
      setSearchingPlaces(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation || locating) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        emitCoords(pos.coords.latitude, pos.coords.longitude, "My location");
        setLocating(false);
      },
      () => {
        setLocating(false);
        setError("Location permission denied. Search or tap on the map instead.");
      }
    );
  };

  if (!apiKey) {
    return (
      <div className="card p-4 text-xs text-amber-800 dark:text-amber-200">
        Add <code>GOOGLE_MAPS_API_KEY</code> in <code>.env</code> to enable interactive radius map search.
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="space-y-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setError(null);
              }}
              onFocus={() => {
                if (suggestions.length > 0) setShowDropdown(true);
              }}
              onBlur={() => setTimeout(() => setShowDropdown(false), 180)}
              placeholder="Search any area, landmark, or city on map..."
              className="input pl-10 pr-9 text-xs"
            />
            {searchingPlaces && (
              <Spinner className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#B68942]" />
            )}

            {showDropdown && suggestions.length > 0 && (
              <ul className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-60 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                {suggestions.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => void handlePickSuggestion(s)}
                      className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B68942]" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-zinc-900 dark:text-zinc-100">
                          {s.primaryText}
                        </span>
                        {s.secondaryText && (
                          <span className="block truncate text-[11px] text-zinc-500">
                            {s.secondaryText}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={locating}
              onClick={handleUseGps}
              className="btn-secondary shrink-0 px-3 py-2 text-xs"
            >
              {locating ? <Spinner className="h-3.5 w-3.5" /> : <LocateFixed className="h-3.5 w-3.5" />}
              {locating ? "Locating..." : "Use My GPS"}
            </button>
            {center && (
              <button
                type="button"
                onClick={() => {
                  lastSelectedTextRef.current = "";
                  setSelected(null);
                  setSuggestions([]);
                  setShowDropdown(false);
                  setSearchText("");
                  onClearLocation();
                }}
                className="btn-secondary shrink-0 px-3 py-2 text-xs text-zinc-500"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <MapPin className="h-3.5 w-3.5 text-[#B68942]" />
              Radius (max 10 km):
            </span>
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => onRadiusChange(km)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  radiusKm === km
                    ? "border-[#B68942] bg-[#B68942] text-white shadow-sm dark:border-[#D4AF6A] dark:bg-[#D4AF6A] dark:text-zinc-950"
                    : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                }`}
              >
                {km} km
              </button>
            ))}
          </div>

          {center ? (
            <span className="text-[11px] font-medium text-[#B68942] dark:text-[#D4AF6A]">
              Showing rooms within {radiusKm} km of {center.label}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400">
              Tap anywhere on the map or search above to filter by radius
            </span>
          )}
        </div>
      </div>

      <div className="relative">
        <div ref={mapElRef} className="h-[360px] w-full bg-zinc-100 sm:h-[420px] dark:bg-zinc-900" />

        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/80 text-xs text-zinc-600 backdrop-blur-sm dark:bg-zinc-950/80 dark:text-zinc-300">
            <Spinner className="h-5 w-5 text-[#B68942]" />
            Loading map...
          </div>
        )}

        {selected && (
          <div className="absolute bottom-3 left-3 right-3 z-10 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-zinc-200 bg-white/95 p-2.5 shadow-lg backdrop-blur sm:left-4 sm:right-auto dark:border-zinc-700 dark:bg-zinc-900/95">
            <img
              src={
                selected.images.find((i) => i.isCover)?.url ||
                selected.images[0]?.url ||
                "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80"
              }
              alt={selected.title}
              className="h-16 w-20 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{selected.title}</p>
              <p className="truncate text-[11px] text-zinc-500">
                {selected.locality}, {selected.city}
                {selected.distanceKm !== null && selected.distanceKm !== undefined
                  ? ` · ${selected.distanceKm} km away`
                  : ""}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  {formatMoney(selected.rentAmount, selected.currency)}/mo
                </span>
                <Link
                  href={`/properties/${selected.id}`}
                  className="text-[11px] font-medium text-[#B68942] hover:underline dark:text-[#D4AF6A]"
                >
                  View Details →
                </Link>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="self-start rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
