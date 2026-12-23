"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Car,
  Check,
  Copy,
  Flag,
  Heart,
  Home,
  MapPin,
  Maximize2,
  Send,
  Share2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  convertCurrency,
  formatMoney,
  humanizeCode,
  SerializedProperty,
  sqftToSqm,
} from "@/lib/property-utils";
import { useApp } from "@/components/Providers";
import { PageLoader, Spinner } from "@/components/Spinner";
import { GoogleMapPicker } from "@/components/GoogleMapPicker";
import { PropertyGallery } from "@/components/PropertyGallery";

export default function PropertyDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, currency, areaUnit, setWishlistCount, notify } = useApp();

  const [property, setProperty] = useState<SerializedProperty | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isInactive, setIsInactive] = useState(false);
  const [inactiveLabel, setInactiveLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [wishlistBusy, setWishlistBusy] = useState(false);

  // Inquiry state
  const [message, setMessage] = useState("");
  const [moveInDate, setMoveInDate] = useState("");
  const [preferredVisitDate, setPreferredVisitDate] = useState("");
  const [occupants, setOccupants] = useState(1);
  const [sendingInquiry, setSendingInquiry] = useState(false);

  // Report & Share modal state
  const [showReport, setShowReport] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [reportReason, setReportReason] = useState("WRONG_PRICE");
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState(""); // invisible honeypot for spam bots

  useEffect(() => {
    if (!params.id) return;
    setLoading(true);
    apiFetch<{
      property: SerializedProperty;
      isSaved: boolean;
      isInactive: boolean;
      inactiveLabel: string | null;
    }>(`/api/v1/properties/${params.id}`)
      .then((res) => {
        setProperty(res.data.property);
        setIsSaved(res.data.isSaved);
        setIsInactive(res.data.isInactive);
        setInactiveLabel(res.data.inactiveLabel);

        // Save into Recently Viewed list (max 6)
        if (!res.data.isInactive) {
          try {
            const p = res.data.property;
            const cover =
              p.images.find((i) => i.isCover)?.url ||
              p.images[0]?.url ||
              "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80";
            const raw = localStorage.getItem("rr_recently_viewed_v1");
            const existing = raw ? (JSON.parse(raw) as Array<{ id: string }>) : [];
            const next = [
              {
                id: p.id,
                title: p.title,
                city: p.city,
                locality: p.locality,
                rentAmount: p.rentAmount,
                currency: p.currency,
                coverImage: cover,
              },
              ...existing.filter((x) => x.id !== p.id),
            ].slice(0, 6);
            localStorage.setItem("rr_recently_viewed_v1", JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
        }
      })
      .catch((err) => {
        if (err instanceof ApiClientError && err.status === 401) {
          router.push(`/login?next=/properties/${params.id}`);
          return;
        }
        notify((err as Error).message, "error");
      })
      .finally(() => setLoading(false));
  }, [params.id, router, notify]);

  const handleWishlist = async () => {
    if (!property || wishlistBusy) return;
    setWishlistBusy(true);
    const prevSaved = isSaved;
    // Optimistic flip for instant response
    setIsSaved(!prevSaved);
    try {
      if (prevSaved) {
        const res = await apiFetch<{ count: number }>(`/api/v1/wishlist/${property.id}`, {
          method: "DELETE",
        });
        setWishlistCount(res.data.count);
        notify("Removed from wishlist.", "info");
      } else {
        const res = await apiFetch<{ count: number }>(`/api/v1/wishlist/${property.id}`, {
          method: "POST",
        });
        setWishlistCount(res.data.count);
        notify(`Saved to wishlist (${res.data.count}/20).`, "success");
      }
    } catch (err) {
      setIsSaved(prevSaved);
      notify((err as Error).message, "error");
    } finally {
      setWishlistBusy(false);
    }
  };

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property) return;
    setSendingInquiry(true);
    try {
      await apiFetch(`/api/v1/properties/${property.id}/inquiries`, {
        method: "POST",
        body: { message, moveInDate, preferredVisitDate, occupants, website: websiteTrap },
      });
      setMessage("");
      setMoveInDate("");
      setPreferredVisitDate("");
      notify("Inquiry sent to owner!", "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSendingInquiry(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!property || submittingReport) return;
    setSubmittingReport(true);
    try {
      await apiFetch(`/api/v1/properties/${property.id}/reports`, {
        method: "POST",
        body: { reason: reportReason, details: reportDetails },
      });
      setShowReport(false);
      setReportDetails("");
      notify("Report submitted. Admin will review it.", "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return <PageLoader label="Loading property details..." />;
  }

  if (!property) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <p className="text-base font-semibold">Property not available</p>
        <p className="mt-1 text-xs text-zinc-500">This listing may have been removed or marked inactive.</p>
        <Link href="/search" className="btn-primary mt-5">
          Back to Search
        </Link>
      </div>
    );
  }

  const photos = property.images.length
    ? property.images
    : [{ url: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80", caption: "Room" }];

  const mapQuery = property.hideExactAddress
    ? `${property.locality}, ${property.city}, ${property.country}`
    : property.latitude && property.longitude
      ? `${property.latitude},${property.longitude}`
      : `${property.address}, ${property.locality}, ${property.city}, ${property.country}`;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 sm:pt-8 lg:pb-10">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/search" className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Search
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              if (navigator.share && property) {
                try {
                  await navigator.share({
                    title: property.title,
                    text: `${property.title} — ${formatMoney(property.rentAmount, property.currency)}/mo in ${property.locality}, ${property.city}`,
                    url: window.location.href,
                  });
                  return;
                } catch {
                  // user cancelled or fallback to modal
                }
              }
              setShowShare(true);
            }}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
          <button type="button" disabled={wishlistBusy} onClick={handleWishlist} className="btn-secondary px-3 py-1.5 text-xs">
            {wishlistBusy ? (
              <Spinner className="h-3.5 w-3.5" />
            ) : (
              <Heart className={`h-3.5 w-3.5 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
            )}
            {isSaved ? "Saved" : "Save"}
          </button>
          <button type="button" onClick={() => setShowReport(true)} className="btn-secondary px-3 py-1.5 text-xs">
            <Flag className="h-3.5 w-3.5" />
            Report
          </button>
        </div>
      </div>

      {/* Inactive / Sold-Out Banner */}
      {isInactive && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">{inactiveLabel || "This property is currently inactive."}</p>
            <p className="text-xs opacity-90">
              {property.disabledReason || "The owner disabled or marked this listing as sold out / rented. New inquiries are disabled."}
            </p>
          </div>
        </div>
      )}

      {/* Gallery */}
      <PropertyGallery
        photos={photos}
        title={property.title}
        isInactive={isInactive}
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Left Details */}
        <div className="space-y-6">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {property.isFeatured && !isInactive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-medium text-white">
                  <Sparkles className="h-3 w-3" />
                  Featured
                </span>
              )}
              <span className="rounded-full border border-zinc-200 px-2.5 py-0.5 text-[11px] font-medium dark:border-zinc-700">
                {humanizeCode(property.propertyType)}
              </span>
              <span className="rounded-full border border-zinc-200 px-2.5 py-0.5 text-[11px] font-medium dark:border-zinc-700">
                {humanizeCode(property.furnishing)}
              </span>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight">{property.title}</h1>
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-zinc-500 dark:text-zinc-400">
              <MapPin className="h-4 w-4" />
              {property.address}, {property.locality}, {property.city}, {property.country}
            </p>
          </div>

          {/* Quick Spec Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card p-3.5">
              <Maximize2 className="h-4 w-4 text-zinc-400" />
              <p className="mt-1.5 text-[11px] text-zinc-500">Area</p>
              <p className="text-sm font-semibold">
                {areaUnit === "sqm" ? `${sqftToSqm(property.areaSqft)} sqm` : `${property.areaSqft} sqft`}
              </p>
            </div>
            <div className="card p-3.5">
              <Home className="h-4 w-4 text-zinc-400" />
              <p className="mt-1.5 text-[11px] text-zinc-500">Bathroom / Kitchen</p>
              <p className="text-sm font-semibold">
                {humanizeCode(property.bathroomType)} / {humanizeCode(property.kitchenType)}
              </p>
            </div>
            <div className="card p-3.5">
              <Users className="h-4 w-4 text-zinc-400" />
              <p className="mt-1.5 text-[11px] text-zinc-500">Max Occupants</p>
              <p className="text-sm font-semibold">{property.maxOccupants} people</p>
            </div>
            <div className="card p-3.5">
              <Car className="h-4 w-4 text-zinc-400" />
              <p className="mt-1.5 text-[11px] text-zinc-500">Parking</p>
              <p className="text-sm font-semibold">
                {property.hasParking
                  ? `${humanizeCode(property.parkingType || "Yes")} (${humanizeCode(property.parkingCover || "Open")})`
                  : "Not Available"}
              </p>
            </div>
          </div>

          {/* Description */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold">About this property</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
              {property.description}
            </p>
            {property.hasSharedArea && property.sharedAreaDetails.length > 0 && (
              <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <p className="text-xs font-medium text-zinc-500">Shared Areas:</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {property.sharedAreaDetails.map((s) => (
                    <span key={s} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs dark:bg-zinc-800">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Available For */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold">Available For</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {property.availableFor.map((group) => (
                <span key={group} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                  {humanizeCode(group)}
                </span>
              ))}
            </div>
          </div>

          {/* Additional Costs Breakdown */}
          <div className="card p-5">
            <h2 className="text-sm font-semibold">Additional & Utility Costs</h2>
            {property.additionalCosts.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-500">No extra charges listed.</p>
            ) : (
              <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
                {property.additionalCosts.map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-medium">{c.name}</p>
                      {c.notes && <p className="text-xs text-zinc-500">{c.notes}</p>}
                    </div>
                    <div className="text-right">
                      {c.billingMode === "INCLUDED" ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Included
                        </span>
                      ) : c.billingMode === "ACTUAL" ? (
                        <span className="text-xs text-zinc-500">Actual bill</span>
                      ) : (
                        <span className="font-medium">
                          {formatMoney(c.amount ?? 0, c.currency)}
                          {c.unitLabel ? ` / ${c.unitLabel}` : ""}
                          {c.billingMode === "METERED" ? " (Metered)" : ""}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Amenities */}
          {property.amenities.length > 0 && (
            <div className="card p-5">
              <h2 className="text-sm font-semibold">Amenities</h2>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {property.amenities.map((a) => (
                  <span key={a} className="inline-flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    {humanizeCode(a)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Restrictions / House Rules */}
          {property.restrictions.length > 0 && (
            <div className="card p-5">
              <h2 className="text-sm font-semibold">Property Restrictions & House Rules</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {property.restrictions.map((r) => (
                  <span key={r} className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                    {r}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Map */}
          <div className="card overflow-hidden">
            <div className="border-b border-zinc-100 p-4 dark:border-zinc-800">
              <h2 className="text-sm font-semibold">Location on Map</h2>
              <p className="text-xs text-zinc-500">
                {property.hideExactAddress
                  ? "Approximate area shown for owner privacy."
                  : `${property.address}, ${property.locality}, ${property.city}`}
              </p>
            </div>
            <div className="p-3">
              <GoogleMapPicker
                latitude={property.hideExactAddress ? null : property.latitude}
                longitude={property.hideExactAddress ? null : property.longitude}
                readOnly
                fallbackQuery={mapQuery}
              />
            </div>
          </div>
        </div>

        {/* Right Sticky Rent & Contact Card */}
        <div id="inquiry-card" className="scroll-mt-20 space-y-4">
          <div className="card sticky top-20 p-5">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-semibold">
                  {formatMoney(property.rentAmount, property.currency)}
                </span>
                <span className="text-xs text-zinc-500">
                  /{property.billingCycle.toLowerCase()}
                </span>
              </div>
              {property.isNegotiable && (
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] dark:bg-zinc-800">
                  Negotiable
                </span>
              )}
            </div>

            {property.currency !== currency && (
              <p className="mt-1 text-xs text-zinc-500">
                ≈ {formatMoney(convertCurrency(property.rentAmount, property.currency, currency), currency)} in {currency}
              </p>
            )}

            <div className="mt-4 space-y-1.5 border-y border-zinc-100 py-3 text-xs dark:border-zinc-800">
              <div className="flex justify-between">
                <span className="text-zinc-500">Estimated Total (incl. fixed extras)</span>
                <span className="font-semibold">
                  {formatMoney(property.estimatedMonthlyTotal, property.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Security Deposit</span>
                <span>{formatMoney(property.securityDeposit, property.currency)}</span>
              </div>
              {property.floorNumber !== null && (
                <div className="flex justify-between">
                  <span className="text-zinc-500">Floor / Lift</span>
                  <span>
                    {property.floorNumber} / {property.totalFloors ?? "-"} ({property.hasLift ? "Lift Yes" : "No Lift"})
                  </span>
                </div>
              )}
            </div>

            {/* Owner Info */}
            {property.owner && (
              <div className="mt-4 flex items-center justify-between text-xs">
                <div>
                  <p className="text-zinc-500">Listed by</p>
                  <p className="inline-flex items-center gap-1 font-semibold">
                    {property.owner.name}
                    {property.owner.isVerified && <BadgeCheck className="h-3.5 w-3.5 text-emerald-500" />}
                  </p>
                </div>
                {property.owner.phone && !isInactive && (
                  <span className="text-zinc-600 dark:text-zinc-300">{property.owner.phone}</span>
                )}
              </div>
            )}

            {/* Inquiry Form */}
            {!isInactive && user?.id !== property.ownerId ? (
              <form onSubmit={handleInquiry} className="mt-4 space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                <p className="text-xs font-semibold">Message Owner / Request Visit</p>
                {/* Invisible honeypot field for bots */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteTrap}
                  onChange={(e) => setWebsiteTrap(e.target.value)}
                  className="hidden"
                />
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Hi, I am interested in this room. Is it still available?"
                  className="input resize-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">Move-in Date</label>
                    <input type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} className="input py-1.5 text-xs" />
                  </div>
                  <div>
                    <label className="label">Visit Date</label>
                    <input type="date" value={preferredVisitDate} onChange={(e) => setPreferredVisitDate(e.target.value)} className="input py-1.5 text-xs" />
                  </div>
                </div>
                <div>
                  <label className="label">Number of People</label>
                  <input type="number" min={1} max={property.maxOccupants} value={occupants} onChange={(e) => setOccupants(Number(e.target.value))} className="input py-1.5 text-xs" />
                </div>
                <button type="submit" disabled={sendingInquiry} className="btn-primary w-full">
                  {sendingInquiry ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                  {sendingInquiry ? "Sending..." : "Send Inquiry"}
                </button>
              </form>
            ) : isInactive ? (
              <p className="mt-4 rounded-xl bg-zinc-100 p-3 text-center text-xs text-zinc-500 dark:bg-zinc-800">
                Inquiries are paused because this property is inactive.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Sticky Mobile Bottom Action Bar (Rent + Save + Inquiry shortcut) */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-zinc-200/90 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden dark:border-zinc-800/90 dark:bg-zinc-950/95">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold leading-tight">
            {formatMoney(property.rentAmount, property.currency)}
            <span className="text-xs font-normal text-zinc-500">
              /{property.billingCycle.toLowerCase()}
            </span>
          </p>
          <p className="truncate text-[11px] text-zinc-500">
            Est. total {formatMoney(property.estimatedMonthlyTotal, property.currency)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={wishlistBusy}
            onClick={handleWishlist}
            aria-label={isSaved ? "Remove from wishlist" : "Save to wishlist"}
            className="btn-secondary h-10 w-10 p-0"
          >
            {wishlistBusy ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <Heart className={`h-4 w-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
            )}
          </button>
          {!isInactive && user?.id !== property.ownerId && (
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById("inquiry-card")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="btn-primary px-4 py-2.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              Inquire
            </button>
          )}
        </div>
      </div>

      {/* Share Modal */}
      {showShare && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => setShowShare(false)}
        >
          <div className="card w-full max-w-sm space-y-4 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Share this property</h3>
              <button type="button" onClick={() => setShowShare(false)} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(window.location.href);
                  setCopiedLink(true);
                  notify("Link copied!", "success");
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="btn-secondary w-full justify-center text-xs"
              >
                {copiedLink ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                {copiedLink ? "Link Copied!" : "Copy Property Link"}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `${property.title} — ${formatMoney(property.rentAmount, property.currency)}/mo in ${property.locality}, ${property.city}\n${typeof window !== "undefined" ? window.location.href : ""}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary w-full justify-center text-xs"
              >
                Share on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleReport} className="card w-full max-w-md space-y-4 p-6">
            <h3 className="text-base font-semibold">Report Listing</h3>
            <div>
              <label className="label">Reason</label>
              <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="input">
                <option value="WRONG_PRICE">Wrong price / hidden fees</option>
                <option value="ALREADY_RENTED">Already rented / sold out</option>
                <option value="FAKE_PHOTOS">Fake photos</option>
                <option value="SCAM">Suspected scam</option>
                <option value="DUPLICATE">Duplicate listing</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div>
              <label className="label">Details (optional)</label>
              <textarea rows={3} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} className="input" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowReport(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submittingReport} className="btn-danger">
                {submittingReport && <Spinner className="h-4 w-4" />}
                {submittingReport ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
