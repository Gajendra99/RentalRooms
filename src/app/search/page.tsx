"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, Map as MapIcon, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { PropertyCard, CardPropertyData } from "@/components/PropertyCard";
import { useApp } from "@/components/Providers";
import { CardSkeleton, PageLoader, Spinner } from "@/components/Spinner";
import {
  RADIUS_OPTIONS,
  SearchCenter,
  SearchRadiusMap,
} from "@/components/SearchRadiusMap";
import { SerializedProperty } from "@/lib/property-utils";

interface OptionItem {
  id: string;
  code: string;
  label: string;
}

const SEARCH_STATE_KEY = "rr_search_state_v1";
const RECENTLY_VIEWED_KEY = "rr_recently_viewed_v1";

const RULE_FILTER_OPTIONS = [
  { code: "PETS_ALLOWED", label: "Pets Allowed" },
  { code: "SMOKING_ALLOWED", label: "Smoking Allowed" },
  { code: "NO_CURFEW", label: "No Curfew" },
  { code: "ALCOHOL_ALLOWED", label: "Alcohol Allowed" },
  { code: "GUESTS_ALLOWED", label: "Overnight Guests" },
  { code: "COOKING_ALLOWED", label: "Cooking Allowed" },
] as const;

interface RecentlyViewedItem {
  id: string;
  title: string;
  city: string;
  locality: string;
  rentAmount: number;
  currency: string;
  coverImage: string;
}

interface PersistedSearchState {
  q?: string;
  propertyType?: string;
  minPrice?: string;
  maxPrice?: string;
  useTotalCost?: boolean;
  minArea?: string;
  maxArea?: string;
  furnishing?: string;
  bathroomType?: string;
  kitchenType?: string;
  availableFor?: string;
  hasParking?: boolean;
  parkingType?: string;
  hasSharedArea?: boolean;
  costIncluded?: string;
  verifiedOnly?: boolean;
  availableNow?: boolean;
  allowRules?: string[];
  selectedAmenities?: string[];
  sort?: string;
  showMap?: boolean;
  searchCenter?: SearchCenter | null;
  radiusKm?: number;
}

function SearchContent() {
  const searchParams = useSearchParams();
  const { user, authLoading, currency, areaUnit, setAreaUnit, setWishlistCount, notify } = useApp();

  const [options, setOptions] = useState<Record<string, OptionItem[]>>({});
  const [previews, setPreviews] = useState<CardPropertyData[]>([]);
  const [items, setItems] = useState<SerializedProperty[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [wishlistBusyId, setWishlistBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [hydratedState, setHydratedState] = useState(false);

  // Map starts closed by default; user switches it on with the modern toggle
  const [showMap, setShowMap] = useState(false);

  // Location radius filter (hard-capped at 10 km max)
  const [searchCenter, setSearchCenter] = useState<SearchCenter | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(2);

  // Filters
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get("q") || "");
  const [propertyType, setPropertyType] = useState(searchParams.get("propertyType") || "");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [useTotalCost, setUseTotalCost] = useState(false);
  const [minArea, setMinArea] = useState("");
  const [maxArea, setMaxArea] = useState("");
  const [furnishing, setFurnishing] = useState("");
  const [bathroomType, setBathroomType] = useState("");
  const [kitchenType, setKitchenType] = useState("");
  const [availableFor, setAvailableFor] = useState("");
  const [hasParking, setHasParking] = useState(false);
  const [parkingType, setParkingType] = useState("");
  const [hasSharedArea, setHasSharedArea] = useState(false);
  const [costIncluded, setCostIncluded] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [availableNow, setAvailableNow] = useState(false);
  const [allowRules, setAllowRules] = useState<string[]>([]);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedItem[]>([]);
  const [sort, setSort] = useState("featured");

  // Restore saved map & filter state when returning from a property detail page
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SEARCH_STATE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as PersistedSearchState;
        const urlQ = searchParams.get("q");
        const urlType = searchParams.get("propertyType");

        if (urlQ) {
          setQ(urlQ);
          setDebouncedQ(urlQ);
        } else if (typeof saved.q === "string") {
          setQ(saved.q);
          setDebouncedQ(saved.q);
        }
        if (urlType) setPropertyType(urlType);
        else if (typeof saved.propertyType === "string") setPropertyType(saved.propertyType);

        if (typeof saved.minPrice === "string") setMinPrice(saved.minPrice);
        if (typeof saved.maxPrice === "string") setMaxPrice(saved.maxPrice);
        if (typeof saved.useTotalCost === "boolean") setUseTotalCost(saved.useTotalCost);
        if (typeof saved.minArea === "string") setMinArea(saved.minArea);
        if (typeof saved.maxArea === "string") setMaxArea(saved.maxArea);
        if (typeof saved.furnishing === "string") setFurnishing(saved.furnishing);
        if (typeof saved.bathroomType === "string") setBathroomType(saved.bathroomType);
        if (typeof saved.kitchenType === "string") setKitchenType(saved.kitchenType);
        if (typeof saved.availableFor === "string") setAvailableFor(saved.availableFor);
        if (typeof saved.hasParking === "boolean") setHasParking(saved.hasParking);
        if (typeof saved.parkingType === "string") setParkingType(saved.parkingType);
        if (typeof saved.hasSharedArea === "boolean") setHasSharedArea(saved.hasSharedArea);
        if (typeof saved.costIncluded === "string") setCostIncluded(saved.costIncluded);
        if (typeof saved.verifiedOnly === "boolean") setVerifiedOnly(saved.verifiedOnly);
        if (typeof saved.availableNow === "boolean") setAvailableNow(saved.availableNow);
        if (Array.isArray(saved.allowRules)) setAllowRules(saved.allowRules);
        if (Array.isArray(saved.selectedAmenities)) setSelectedAmenities(saved.selectedAmenities);
        if (typeof saved.sort === "string") setSort(saved.sort);
        if (typeof saved.showMap === "boolean") setShowMap(saved.showMap);
        if (saved.searchCenter && typeof saved.searchCenter.lat === "number") {
          setSearchCenter(saved.searchCenter);
        }
        if (typeof saved.radiusKm === "number") {
          setRadiusKm(Math.min(10, Math.max(1, saved.radiusKm)));
        }
      }
      const recentRaw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      if (recentRaw) {
        const parsed = JSON.parse(recentRaw) as RecentlyViewedItem[];
        if (Array.isArray(parsed)) setRecentlyViewed(parsed.slice(0, 6));
      }
    } catch {
      // ignore corrupted sessionStorage
    } finally {
      setHydratedState(true);
    }
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist current map + filter state whenever it changes
  useEffect(() => {
    if (!hydratedState) return;
    try {
      const payload: PersistedSearchState = {
        q,
        propertyType,
        minPrice,
        maxPrice,
        useTotalCost,
        minArea,
        maxArea,
        furnishing,
        bathroomType,
        kitchenType,
        availableFor,
        hasParking,
        parkingType,
        hasSharedArea,
        costIncluded,
        verifiedOnly,
        availableNow,
        allowRules,
        selectedAmenities,
        sort,
        showMap,
        searchCenter,
        radiusKm,
      };
      sessionStorage.setItem(SEARCH_STATE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [
    hydratedState,
    q,
    propertyType,
    minPrice,
    maxPrice,
    useTotalCost,
    minArea,
    maxArea,
    furnishing,
    bathroomType,
    kitchenType,
    availableFor,
    hasParking,
    parkingType,
    hasSharedArea,
    costIncluded,
    verifiedOnly,
    availableNow,
    allowRules,
    selectedAmenities,
    sort,
    showMap,
    searchCenter,
    radiusKm,
  ]);

  // Debounce search text so typing feels buttery smooth without firing a request on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    apiFetch<{ options: Record<string, OptionItem[]> }>("/api/v1/options", {
      cacheTtlMs: 5 * 60 * 1000,
    })
      .then((res) => setOptions(res.data.options))
      .catch(() => {});
  }, []);

  const fetchResults = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      if (!user) {
        const res = await apiFetch<{ items: CardPropertyData[] }>("/api/v1/properties/preview", {
          signal,
          cacheTtlMs: 60 * 1000,
        });
        setPreviews(res.data.items);
        return;
      }

      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.set("q", debouncedQ.trim());
      if (propertyType) params.set("propertyType", propertyType);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
      if (useTotalCost) params.set("useTotalCost", "true");
      if (minArea) params.set("minArea", minArea);
      if (maxArea) params.set("maxArea", maxArea);
      if (furnishing) params.set("furnishing", furnishing);
      if (bathroomType) params.set("bathroomType", bathroomType);
      if (kitchenType) params.set("kitchenType", kitchenType);
      if (availableFor) params.set("availableFor", availableFor);
      if (hasParking) params.set("hasParking", "true");
      if (parkingType) params.set("parkingType", parkingType);
      if (hasSharedArea) params.set("hasSharedArea", "true");
      if (costIncluded) params.set("costIncluded", costIncluded);
      if (verifiedOnly) params.set("verifiedOnly", "true");
      if (availableNow) params.set("availableNow", "true");
      if (allowRules.length > 0) params.set("allowRules", allowRules.join(","));
      if (selectedAmenities.length > 0) params.set("amenities", selectedAmenities.join(","));
      if (searchCenter) {
        params.set("lat", String(searchCenter.lat));
        params.set("lng", String(searchCenter.lng));
        params.set("radiusKm", String(Math.min(10, radiusKm)));
      }
      params.set("currency", currency);
      params.set("sort", sort);

      const res = await apiFetch<{
        items: SerializedProperty[];
        savedPropertyIds: string[];
      }>(`/api/v1/properties?${params.toString()}`, { signal });
      setItems(res.data.items);
      setSavedIds(new Set(res.data.savedPropertyIds));
      setWishlistCount(res.data.savedPropertyIds.length);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      notify((err as Error).message, "error");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [
    user,
    debouncedQ,
    propertyType,
    minPrice,
    maxPrice,
    useTotalCost,
    minArea,
    maxArea,
    furnishing,
    bathroomType,
    kitchenType,
    availableFor,
    hasParking,
    parkingType,
    hasSharedArea,
    costIncluded,
    verifiedOnly,
    availableNow,
    allowRules,
    selectedAmenities,
    searchCenter,
    radiusKm,
    currency,
    sort,
    notify,
    setWishlistCount,
  ]);

  useEffect(() => {
    if (authLoading || !hydratedState) return;
    const controller = new AbortController();
    void fetchResults(controller.signal);
    return () => controller.abort();
  }, [authLoading, hydratedState, fetchResults]);

  const toggleAmenity = (code: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const clearFilters = () => {
    setQ("");
    setPropertyType("");
    setMinPrice("");
    setMaxPrice("");
    setUseTotalCost(false);
    setMinArea("");
    setMaxArea("");
    setFurnishing("");
    setBathroomType("");
    setKitchenType("");
    setAvailableFor("");
    setHasParking(false);
    setParkingType("");
    setHasSharedArea(false);
    setCostIncluded("");
    setVerifiedOnly(false);
    setAvailableNow(false);
    setAllowRules([]);
    setSelectedAmenities([]);
    setSearchCenter(null);
    setRadiusKm(2);
    setSort("featured");
    try {
      sessionStorage.removeItem(SEARCH_STATE_KEY);
    } catch {
      // ignore
    }
  };

  const handleToggleWishlist = async (propertyId: string) => {
    if (wishlistBusyId === propertyId) return;
    setWishlistBusyId(propertyId);
    const currentlySaved = savedIds.has(propertyId);
    const prevIds = new Set(savedIds);
    const prevCount = prevIds.size;

    // Optimistic UI update: flip heart immediately for zero perceived lag
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (currentlySaved) next.delete(propertyId);
      else next.add(propertyId);
      return next;
    });
    setWishlistCount(currentlySaved ? Math.max(0, prevCount - 1) : prevCount + 1);

    try {
      if (currentlySaved) {
        const res = await apiFetch<{ count: number }>(`/api/v1/wishlist/${propertyId}`, {
          method: "DELETE",
        });
        setWishlistCount(res.data.count);
        notify("Removed from wishlist.", "info");
      } else {
        const res = await apiFetch<{ count: number }>(`/api/v1/wishlist/${propertyId}`, {
          method: "POST",
        });
        setWishlistCount(res.data.count);
        notify(`Saved to wishlist (${res.data.count}/20).`, "success");
      }
    } catch (err) {
      // Smooth rollback if server rejects (e.g. 20/20 limit reached)
      setSavedIds(prevIds);
      setWishlistCount(prevCount);
      if (err instanceof ApiClientError) {
        notify(err.message, "error");
      }
    } finally {
      setWishlistBusyId(null);
    }
  };

  // Guest View — Teaser Preview Only + Clear Login Gate
  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-base font-semibold">Sign in to unlock full search & details</h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Guests can only view basic previews. Log in with Email or Google to filter every detail, see exact locations, costs, rules, and save up to 20 rooms.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href="/login?next=/search" className="btn-primary">
              Sign In
            </Link>
            <Link href="/register" className="btn-secondary">
              Create Account
            </Link>
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {previews.map((item) => (
            <PropertyCard key={item.id} property={item} previewOnly />
          ))}
        </div>
      </div>
    );
  }

  const filterPanel = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Filters</h2>
        <button onClick={clearFilters} className="text-xs text-zinc-500 hover:underline">
          Clear all
        </button>
      </div>

      {/* Distance / Radius (max 10 km) */}
      <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            <MapPin className="h-3.5 w-3.5 text-[#B68942] dark:text-[#D4AF6A]" />
            Distance Radius
          </span>
          <span className="rounded-full bg-[#B68942]/15 px-2 py-0.5 text-[11px] font-semibold text-[#8C6422] dark:bg-[#D4AF6A]/20 dark:text-[#E5C585]">
            Up to {radiusKm} km
          </span>
        </div>

        {/* Smooth range slider (1 to 10 km max) */}
        <input
          type="range"
          min={1}
          max={10}
          step={1}
          value={radiusKm}
          onChange={(e) => setRadiusKm(Number(e.target.value))}
          className="rr-slider"
          aria-label="Radius in kilometers"
        />
        <div className="mt-1 flex justify-between text-[10px] text-zinc-400">
          <span>1 km</span>
          <span>5 km</span>
          <span>10 km max</span>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {RADIUS_OPTIONS.map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => setRadiusKm(km)}
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${
                radiusKm === km
                  ? "border-[#B68942] bg-[#B68942] text-white dark:border-[#D4AF6A] dark:bg-[#D4AF6A] dark:text-zinc-950"
                  : "border-zinc-200 bg-white hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
              }`}
            >
              {km}km
            </button>
          ))}
        </div>

        {searchCenter ? (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#C89B54]/30 bg-white px-2.5 py-2 text-[11px] dark:bg-zinc-900">
            <span className="truncate font-medium text-zinc-700 dark:text-zinc-200">
              Near <strong>{searchCenter.label}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchCenter(null);
                if (sort === "nearest") setSort("featured");
              }}
              className="shrink-0 font-medium text-rose-500 hover:underline"
            >
              Clear
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setShowMap(true);
              setShowFilters(false);
            }}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <MapIcon className="h-3.5 w-3.5 text-[#B68942] dark:text-[#D4AF6A]" />
            Pick location on map
          </button>
        )}
      </div>

      <div>
        <label className="label">Property Type</label>
        <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="input">
          <option value="">Any type</option>
          {(options.PROPERTY_TYPE ?? []).map((o) => (
            <option key={o.code} value={o.code}>{o.label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="label">Budget ({currency})</label>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" placeholder="Min" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="input" />
          <input type="number" placeholder="Max" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="input" />
        </div>
        <label className="mt-2 flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
          <input type="checkbox" checked={useTotalCost} onChange={(e) => setUseTotalCost(e.target.checked)} />
          Include fixed extra costs
        </label>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Area (sq ft)</span>
          <button
            type="button"
            onClick={() => setAreaUnit(areaUnit === "sqft" ? "sqm" : "sqft")}
            className="text-[11px] font-medium underline"
          >
            Display: {areaUnit}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" placeholder="Min sqft" value={minArea} onChange={(e) => setMinArea(e.target.value)} className="input" />
          <input type="number" placeholder="Max sqft" value={maxArea} onChange={(e) => setMaxArea(e.target.value)} className="input" />
        </div>
      </div>

      <div>
        <label className="label">Available For</label>
        <select value={availableFor} onChange={(e) => setAvailableFor(e.target.value)} className="input">
          <option value="">Anyone</option>
          {(options.AVAILABLE_FOR ?? []).filter((o) => o.code !== "ANYONE").map((o) => (
            <option key={o.code} value={o.code}>{o.label}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Bathroom</label>
          <select value={bathroomType} onChange={(e) => setBathroomType(e.target.value)} className="input">
            <option value="">Any</option>
            <option value="ATTACHED">Attached</option>
            <option value="PRIVATE">Private</option>
            <option value="SHARED">Shared</option>
          </select>
        </div>
        <div>
          <label className="label">Kitchen</label>
          <select value={kitchenType} onChange={(e) => setKitchenType(e.target.value)} className="input">
            <option value="">Any</option>
            <option value="PRIVATE">Private</option>
            <option value="SHARED">Shared</option>
            <option value="NONE">None</option>
          </select>
        </div>
      </div>

      <div>
        <label className="label">Furnishing</label>
        <select value={furnishing} onChange={(e) => setFurnishing(e.target.value)} className="input">
          <option value="">Any</option>
          <option value="FULLY_FURNISHED">Fully Furnished</option>
          <option value="SEMI_FURNISHED">Semi Furnished</option>
          <option value="UNFURNISHED">Unfurnished</option>
        </select>
      </div>

      <div>
        <label className="label">Parking</label>
        <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
          <input type="checkbox" checked={hasParking} onChange={(e) => setHasParking(e.target.checked)} />
          Parking space required
        </label>
        {hasParking && (
          <select value={parkingType} onChange={(e) => setParkingType(e.target.value)} className="input mt-2">
            <option value="">Any parking type</option>
            <option value="BIKE">Bike</option>
            <option value="CAR">Car</option>
            <option value="BOTH">Both (Car & Bike)</option>
            <option value="EV">EV Charging</option>
            <option value="CYCLE">Cycle</option>
          </select>
        )}
      </div>

      <div>
        <label className="label">Included Extra Cost</label>
        <select value={costIncluded} onChange={(e) => setCostIncluded(e.target.value)} className="input">
          <option value="">Any</option>
          <option value="water">Water Included</option>
          <option value="electricity">Electricity Included</option>
          <option value="wi-fi">Wi-Fi Included</option>
          <option value="gas">Gas Included</option>
          <option value="meals">Meals Included</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={hasSharedArea} onChange={(e) => setHasSharedArea(e.target.checked)} />
          Has shared area (terrace/lounge)
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
          Verified owners only
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={availableNow} onChange={(e) => setAvailableNow(e.target.checked)} />
          Available immediately
        </label>
      </div>

      <div>
        <label className="label">House Rules Allowed</label>
        <div className="flex flex-wrap gap-1.5">
          {RULE_FILTER_OPTIONS.map((rule) => {
            const active = allowRules.includes(rule.code);
            return (
              <button
                key={rule.code}
                type="button"
                onClick={() =>
                  setAllowRules((prev) =>
                    prev.includes(rule.code)
                      ? prev.filter((r) => r !== rule.code)
                      : [...prev, rule.code]
                  )
                }
                className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                  active
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                }`}
              >
                {rule.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="label">Amenities</label>
        <div className="flex flex-wrap gap-1.5">
          {(options.AMENITY ?? []).slice(0, 12).map((a) => {
            const active = selectedAmenities.includes(a.code);
            return (
              <button
                key={a.code}
                type="button"
                onClick={() => toggleAmenity(a.code)}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                  active
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
                }`}
              >
                {a.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Search & Controls Toolbar — cleanly aligned on mobile & desktop */}
      <div className="card mb-5 flex w-full min-w-0 flex-col gap-3 p-3 sm:mb-6 sm:flex-row sm:items-center">
        <div className="relative w-full min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search city, locality, landmark..."
            className="input pl-10"
          />
        </div>

        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap sm:justify-end">
          {/* Modern Sliding Pill Toggle Switch — See on Map (OFF by default) */}
          <button
            type="button"
            role="switch"
            aria-checked={showMap}
            onClick={() => setShowMap((v) => !v)}
            className={`group inline-flex flex-1 shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition active:scale-[0.98] sm:flex-none sm:justify-start sm:gap-2.5 ${
              showMap
                ? "border-[#B68942]/60 bg-[#B68942]/10 text-[#8C6422] dark:border-[#D4AF6A]/60 dark:bg-[#D4AF6A]/15 dark:text-[#E5C585]"
                : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <MapIcon className={`h-3.5 w-3.5 ${showMap ? "text-[#B68942] dark:text-[#D4AF6A]" : "text-zinc-500"}`} />
              See on Map
            </span>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                showMap ? "bg-[#B68942] dark:bg-[#D4AF6A]" : "bg-zinc-300 dark:bg-zinc-700"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ease-out dark:bg-zinc-950 ${
                  showMap ? "translate-x-[18px]" : "translate-x-[3px]"
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="btn-secondary shrink-0 px-3 py-2 text-xs lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </button>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort results"
            className="input w-full shrink-0 py-2 text-xs sm:w-48"
          >
            <option value="featured">Featured / Top Picks</option>
            {searchCenter && <option value="nearest">Nearest First</option>}
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="total_asc">Total Cost: Low to High</option>
            <option value="area_desc">Largest Area (sqft)</option>
          </select>
        </div>
      </div>

      {/* Interactive Radius Map (Opens smoothly when toggled ON) */}
      {showMap && (
        <div className="animate-step-in mb-6">
          <SearchRadiusMap
            center={searchCenter}
            radiusKm={radiusKm}
            properties={items}
            onCenterChange={(next) => {
              setSearchCenter(next);
              setSort("nearest");
            }}
            onRadiusChange={(km) => setRadiusKm(Math.min(10, km))}
            onClearLocation={() => {
              setSearchCenter(null);
              if (sort === "nearest") setSort("featured");
            }}
          />
        </div>
      )}

      {searchCenter && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C89B54]/40 bg-[#C89B54]/10 px-3 py-1 text-xs font-medium text-[#8C6422] dark:text-[#E5C585]">
            <MapPin className="h-3.5 w-3.5" />
            Within {radiusKm} km of {searchCenter.label}
            <button
              type="button"
              onClick={() => {
                setSearchCenter(null);
                if (sort === "nearest") setSort("featured");
              }}
              className="ml-1 hover:opacity-70"
            >
              ×
            </button>
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden min-w-0 lg:block">
          <div className="card sticky top-20 p-5">{filterPanel}</div>
        </aside>

        {/* Mobile Filter Drawer */}
        {showFilters && (
          <div
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] lg:hidden"
            onClick={() => setShowFilters(false)}
          >
            <div
              className="ml-auto flex h-dvh w-full max-w-xs flex-col bg-white p-5 shadow-2xl dark:bg-zinc-950"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex shrink-0 items-center justify-between border-b border-zinc-100 pb-3 dark:border-zinc-800">
                <span className="text-sm font-semibold">Filters</span>
                <button
                  type="button"
                  aria-label="Close filters"
                  onClick={() => setShowFilters(false)}
                  className="rounded-lg p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                {filterPanel}
              </div>
              <button onClick={() => setShowFilters(false)} className="btn-primary mt-4 w-full shrink-0">
                Show {items.length} Result{items.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        )}

        {/* Results */}
        <div className="min-w-0">
          {recentlyViewed.length > 0 && (
            <div className="card mb-5 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                  Recently Viewed
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRecentlyViewed([]);
                    try {
                      localStorage.removeItem(RECENTLY_VIEWED_KEY);
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-[11px] text-zinc-400 hover:text-zinc-700 hover:underline dark:hover:text-zinc-200"
                >
                  Clear
                </button>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {recentlyViewed.map((rv) => (
                  <Link
                    key={rv.id}
                    href={`/properties/${rv.id}`}
                    className="flex w-52 shrink-0 items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50 p-2 transition hover:border-[#B68942] dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-[#D4AF6A]"
                  >
                    <img
                      src={rv.coverImage}
                      alt={rv.title}
                      className="h-12 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{rv.title}</p>
                      <p className="truncate text-[10px] text-zinc-500">{rv.locality || rv.city}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <p className="mb-4 inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            {loading ? (
              <>
                <Spinner className="h-3.5 w-3.5 text-[#B68942]" />
                Searching rooms...
              </>
            ) : (
              `${items.length} active room${items.length === 1 ? "" : "s"} found`
            )}
          </p>

          {loading && items.length === 0 ? (
            <CardSkeleton count={6} />
          ) : items.length === 0 ? (
            <div className="card flex flex-col items-center justify-center p-12 text-center">
              <p className="text-sm font-medium">No rooms match your current filters.</p>
              <p className="mt-1 text-xs text-zinc-500">Try clearing a filter or broadening your budget.</p>
              <button onClick={clearFilters} className="btn-secondary mt-4">
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className={`grid grid-cols-1 gap-5 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60" : "opacity-100"}`}>
              {items.map((item) => (
                <PropertyCard
                  key={item.id}
                  property={{
                    ...item,
                    ownerVerified: item.owner?.isVerified,
                  }}
                  isSaved={savedIds.has(item.id)}
                  wishlistBusy={wishlistBusyId === item.id}
                  onToggleWishlist={handleToggleWishlist}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading search..." />}>
      <SearchContent />
    </Suspense>
  );
}
