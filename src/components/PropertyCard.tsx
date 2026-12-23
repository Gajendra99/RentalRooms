"use client";

import React from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Car,
  Heart,
  Lock,
  MapPin,
  Maximize2,
  Sparkles,
} from "lucide-react";
import {
  convertCurrency,
  formatMoney,
  humanizeCode,
  sqftToSqm,
} from "@/lib/property-utils";
import { useApp } from "./Providers";
import { Spinner } from "./Spinner";

export interface CardPropertyData {
  id: string;
  title: string;
  propertyType: string;
  areaSqft: number;
  rentAmount: number;
  currency: string;
  city: string;
  locality?: string;
  country?: string;
  coverImage?: string;
  images?: Array<{ url: string; isCover?: boolean }>;
  hasParking?: boolean;
  parkingType?: string | null;
  availableFor?: string[];
  isFeatured?: boolean;
  ownerVerified?: boolean;
  isInactive?: boolean;
  inactiveLabel?: string | null;
  distanceKm?: number | null;
}

export function PropertyCard({
  property,
  previewOnly = false,
  isSaved = false,
  wishlistBusy = false,
  onToggleWishlist,
}: {
  property: CardPropertyData;
  previewOnly?: boolean;
  isSaved?: boolean;
  wishlistBusy?: boolean;
  onToggleWishlist?: (propertyId: string) => void;
}) {
  const { currency, areaUnit, t } = useApp();

  const img =
    property.coverImage ||
    property.images?.find((i) => i.isCover)?.url ||
    property.images?.[0]?.url ||
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80";

  const converted =
    property.currency !== currency
      ? formatMoney(
          convertCurrency(property.rentAmount, property.currency, currency),
          currency
        )
      : null;

  const areaText =
    areaUnit === "sqm"
      ? `${sqftToSqm(property.areaSqft)} ${t("sqm")}`
      : `${Math.round(property.areaSqft)} ${t("sqft")}`;

  const href = previewOnly
    ? `/login?next=${encodeURIComponent(`/properties/${property.id}`)}`
    : `/properties/${property.id}`;

  return (
    <div
      className={`card group relative flex w-full min-w-0 flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md ${
        property.isInactive ? "opacity-75" : ""
      }`}
    >
      {/* Image */}
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-zinc-100 dark:bg-zinc-800">
        <img
          src={img}
          alt={property.title}
          className={`h-full w-full object-cover transition duration-300 group-hover:scale-105 ${
            property.isInactive ? "grayscale" : ""
          }`}
        />

        {/* Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {property.isInactive ? (
            <span className="rounded-full bg-zinc-900/90 px-2.5 py-1 text-[11px] font-medium text-white">
              {property.inactiveLabel || t("inactive")}
            </span>
          ) : property.isFeatured ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
              <Sparkles className="h-3 w-3" />
              {t("featured")}
            </span>
          ) : null}
          <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-zinc-900 backdrop-blur dark:bg-zinc-900/85 dark:text-zinc-100">
            {humanizeCode(property.propertyType)}
          </span>
        </div>

        {/* Wishlist or Lock icon */}
        {!previewOnly && onToggleWishlist ? (
          <button
            type="button"
            disabled={wishlistBusy}
            aria-label={isSaved ? "Remove from wishlist" : "Save to wishlist"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!wishlistBusy) onToggleWishlist(property.id);
            }}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-zinc-700 shadow-sm backdrop-blur transition hover:scale-105 disabled:cursor-wait disabled:opacity-80 dark:bg-zinc-900/85 dark:text-zinc-200"
          >
            {wishlistBusy ? (
              <Spinner className="h-4 w-4 text-[#B68942] dark:text-[#D4AF6A]" />
            ) : (
              <Heart
                className={`h-4 w-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`}
              />
            )}
          </button>
        ) : previewOnly ? (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-zinc-900/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
            <Lock className="h-3 w-3" />
            Login to view
          </span>
        ) : null}
      </Link>

      {/* Body */}
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <Link href={href} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">
            {property.title}
          </Link>
          {property.ownerVerified && (
            <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-500" />
          )}
        </div>

        <p className="flex min-w-0 items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 truncate">
            {!previewOnly && property.locality ? `${property.locality}, ` : ""}
            {property.city}
            {property.distanceKm !== undefined && property.distanceKm !== null
              ? ` · ${property.distanceKm} km`
              : ""}
          </span>
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1">
            <Maximize2 className="h-3.5 w-3.5" />
            {areaText}
          </span>
          {!previewOnly && property.hasParking && (
            <span className="inline-flex items-center gap-1">
              <Car className="h-3.5 w-3.5" />
              {property.parkingType ? humanizeCode(property.parkingType) : "Parking"}
            </span>
          )}
        </div>

        <div className="mt-auto flex min-w-0 flex-wrap items-end justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <div className="min-w-0">
            <span className="text-base font-semibold">
              {formatMoney(property.rentAmount, property.currency)}
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{t("perMonth")}</span>
            {converted && (
              <span className="ml-1.5 text-[11px] text-zinc-400">≈ {converted}</span>
            )}
          </div>
          <Link
            href={href}
            className="shrink-0 text-xs font-medium text-zinc-700 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
          >
            {previewOnly ? "Login →" : "Details →"}
          </Link>
        </div>
      </div>
    </div>
  );
}
