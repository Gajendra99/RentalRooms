"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { ExternalLink, LocateFixed, MapPin, Navigation, Search } from "lucide-react";
import {
  DARK_MAP_STYLES,
  ensureGoogleMapsLoaded,
  fetchNewPlaceSuggestions,
  parseLegacyAddressComponents,
  PlaceSuggestionItem,
  resolveNewPlaceSuggestion,
} from "@/lib/google-maps";
import { getClientRuntimeConfig } from "@/lib/runtime-config";
import { Spinner } from "./Spinner";

export interface SelectedLocation {
  latitude: number;
  longitude: number;
  address?: string;
  locality?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

export function GoogleMapPicker({
  latitude,
  longitude,
  readOnly = false,
  fallbackQuery = "",
  onSelect,
}: {
  latitude: number | null;
  longitude: number | null;
  readOnly?: boolean;
  fallbackQuery?: string;
  onSelect?: (loc: SelectedLocation) => void;
}) {
  const apiKey = getClientRuntimeConfig().googleMapsApiKey;
  const { resolvedTheme } = useTheme();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const geocoderRef = useRef<any>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const [loading, setLoading] = useState(Boolean(apiKey));
  const [error, setError] = useState<string | null>(null);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);

  // Places API (New) autocomplete state
  const [searchText, setSearchText] = useState("");
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const lastSelectedTextRef = useRef("");

  const defaultLat = latitude ?? 28.6139;
  const defaultLng = longitude ?? 77.209;

  const reverseGeocodeAndEmit = (lat: number, lng: number) => {
    const roundedLat = Number(lat.toFixed(6));
    const roundedLng = Number(lng.toFixed(6));

    if (!geocoderRef.current) {
      onSelectRef.current?.({ latitude: roundedLat, longitude: roundedLng });
      return;
    }

    setResolvingAddress(true);
    geocoderRef.current.geocode(
      { location: { lat: roundedLat, lng: roundedLng } },
      (results: any[] | null, status: string) => {
        setResolvingAddress(false);
        if (status === "OK" && results && results[0]) {
          const parsed = parseLegacyAddressComponents(
            results[0].address_components,
            results[0].formatted_address
          );
          onSelectRef.current?.({
            latitude: roundedLat,
            longitude: roundedLng,
            ...parsed,
          });
        } else {
          onSelectRef.current?.({ latitude: roundedLat, longitude: roundedLng });
        }
      }
    );
  };

  useEffect(() => {
    if (!apiKey || !mapContainerRef.current) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    ensureGoogleMapsLoaded(apiKey)
      .then(() => {
        if (cancelled || !mapContainerRef.current) return;
        const gmaps = (window as any).google?.maps;
        if (!gmaps?.Map) {
          setError("Google Maps failed to initialize.");
          setLoading(false);
          return;
        }

        const center = { lat: defaultLat, lng: defaultLng };

        const map = new gmaps.Map(mapContainerRef.current, {
          center,
          zoom: latitude && longitude ? 15 : 12,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
          clickableIcons: false,
          styles: resolvedTheme === "dark" ? DARK_MAP_STYLES : [],
        });

        const marker = new gmaps.Marker({
          position: center,
          map,
          draggable: !readOnly,
          title: readOnly ? "Property Location" : "Drag or click map to set property location",
        });

        geocoderRef.current = gmaps.Geocoder ? new gmaps.Geocoder() : null;
        mapRef.current = map;
        markerRef.current = marker;

        if (readOnly && (latitude === null || longitude === null) && fallbackQuery && geocoderRef.current) {
          geocoderRef.current.geocode({ address: fallbackQuery }, (results: any[] | null, status: string) => {
            if (cancelled) return;
            const loc = status === "OK" ? results?.[0]?.geometry?.location : null;
            if (loc) {
              const pos = { lat: loc.lat(), lng: loc.lng() };
              map.setCenter(pos);
              map.setZoom(14);
              marker.setPosition(pos);
            }
          });
        }

        if (!readOnly) {
          map.addListener("click", (e: any) => {
            setShowDropdown(false);
            if (!e.latLng) return;
            const lat = e.latLng.lat();
            const lng = e.latLng.lng();
            marker.setPosition({ lat, lng });
            reverseGeocodeAndEmit(lat, lng);
          });

          marker.addListener("dragend", () => {
            const pos = marker.getPosition();
            if (!pos) return;
            reverseGeocodeAndEmit(pos.lat(), pos.lng());
          });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, readOnly]);

  // Debounced Places API (New) suggestions (only runs when user actually types new text)
  useEffect(() => {
    const trimmed = searchText.trim();
    if (readOnly || !apiKey || trimmed.length < 2 || trimmed === lastSelectedTextRef.current) {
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
  }, [searchText, apiKey, readOnly]);

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setOptions({
        styles: resolvedTheme === "dark" ? DARK_MAP_STYLES : [],
      });
    }
  }, [resolvedTheme]);

  useEffect(() => {
    if (latitude !== null && longitude !== null && mapRef.current && markerRef.current) {
      const pos = { lat: latitude, lng: longitude };
      markerRef.current.setPosition(pos);
      mapRef.current.setCenter(pos);
    }
  }, [latitude, longitude]);

  const handlePickSuggestion = async (item: PlaceSuggestionItem) => {
    lastSelectedTextRef.current = item.primaryText.trim();
    setSuggestions([]);
    setShowDropdown(false);
    setSearchText(item.primaryText);
    setResolvingAddress(true);
    try {
      const resolved = await resolveNewPlaceSuggestion(item);
      if (resolved) {
        if (mapRef.current && markerRef.current) {
          const pos = { lat: resolved.latitude, lng: resolved.longitude };
          mapRef.current.setCenter(pos);
          mapRef.current.setZoom(16);
          markerRef.current.setPosition(pos);
        }
        onSelectRef.current?.(resolved);
      }
    } catch (err) {
      setError((err as Error).message || "Unable to load place details.");
    } finally {
      setResolvingAddress(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation || locatingGps) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (mapRef.current && markerRef.current) {
          mapRef.current.setCenter({ lat, lng });
          mapRef.current.setZoom(16);
          markerRef.current.setPosition({ lat, lng });
        }
        reverseGeocodeAndEmit(lat, lng);
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setError("Unable to access GPS location. Please allow location permission or click on the map.");
      }
    );
  };

  const mapTargetQuery =
    latitude !== null && longitude !== null
      ? `${latitude},${longitude}`
      : fallbackQuery.trim();
  const openMapsUrl = mapTargetQuery
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapTargetQuery)}`
    : null;
  const directionsUrl = mapTargetQuery
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapTargetQuery)}`
    : null;

  if (!apiKey) {
    return (
      <div className="space-y-2.5">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Interactive map picker requires <code>GOOGLE_MAPS_API_KEY</code> in <code>.env</code> (then restart <code>npm run dev</code>).
        </div>
        {(fallbackQuery || (latitude && longitude)) && (
          <iframe
            title="Map Preview"
            className="h-64 w-full rounded-xl border border-zinc-200 dark:border-zinc-800"
            loading="lazy"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(
              latitude && longitude ? `${latitude},${longitude}` : fallbackQuery
            )}&z=14&output=embed`}
          />
        )}
        {readOnly && openMapsUrl && directionsUrl && (
          <div className="flex flex-wrap gap-2">
            <a href={openMapsUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3 py-1.5 text-xs">
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Google Maps
            </a>
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="btn-primary px-3 py-1.5 text-xs">
              <Navigation className="h-3.5 w-3.5" />
              Get Directions
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {!readOnly && (
        <div className="flex flex-col gap-2 sm:flex-row">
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
              placeholder="Search street, area, or landmark to drop pin..."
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
          <button
            type="button"
            disabled={locatingGps}
            onClick={handleUseGps}
            className="btn-secondary shrink-0 px-3 py-2 text-xs"
          >
            {locatingGps ? <Spinner className="h-3.5 w-3.5" /> : <LocateFixed className="h-3.5 w-3.5" />}
            {locatingGps ? "Locating..." : "Use My GPS"}
          </button>
        </div>
      )}

      <div className="relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        <div ref={mapContainerRef} className="h-72 w-full bg-zinc-100 dark:bg-zinc-900" />

        {loading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/80 text-xs text-zinc-600 backdrop-blur-sm dark:bg-zinc-950/80 dark:text-zinc-300">
            <Spinner className="h-5 w-5 text-[#B68942]" />
            Loading interactive map...
          </div>
        )}

        {!readOnly && resolvingAddress && (
          <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-900/90 px-3 py-1.5 text-[11px] font-medium text-white shadow">
            <Spinner className="h-3 w-3" />
            Updating address...
          </div>
        )}
      </div>

      {readOnly && openMapsUrl && directionsUrl ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <p className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <MapPin className="h-3.5 w-3.5 text-[#B68942]" />
            Open in Google Maps for turn-by-turn navigation.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href={openMapsUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary px-3 py-1.5 text-xs">
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Google Maps
            </a>
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="btn-primary px-3 py-1.5 text-xs">
              <Navigation className="h-3.5 w-3.5" />
              Get Directions
            </a>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <MapPin className="h-3.5 w-3.5 text-[#B68942]" />
            Tap anywhere on the map or drag the pin to set the exact location right here.
          </p>
          {openMapsUrl && (
            <a
              href={openMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600 hover:underline dark:text-zinc-300"
            >
              <ExternalLink className="h-3 w-3" />
              View in Google Maps
            </a>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
