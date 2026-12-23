"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { SerializedProperty } from "@/lib/property-utils";
import { compressImageToWebP } from "@/lib/image-compress";
import { useApp } from "./Providers";
import { Spinner } from "./Spinner";
import { GoogleMapPicker, SelectedLocation } from "./GoogleMapPicker";

interface OptionItem {
  id: string;
  code: string;
  label: string;
}

interface CostRow {
  name: string;
  billingMode: "INCLUDED" | "FIXED" | "METERED" | "ACTUAL";
  amount: string;
  currency: string;
  unitLabel: string;
  notes: string;
}

interface ImgRow {
  url: string;
  caption: string;
  isCover: boolean;
}

const STEPS = [
  "Basic Info",
  "Space & Parking",
  "Price & Costs",
  "Rules & Amenities",
  "Photos & Map",
  "Review & Publish",
];

const SHARED_AREA_PRESETS = [
  "Living Room",
  "Balcony",
  "Rooftop Terrace",
  "Dining Area",
  "Laundry / Washing Area",
  "Garden / Courtyard",
  "Gym",
  "Co-working Lounge",
];

export function PropertyWizard({
  initialProperty,
}: {
  initialProperty?: SerializedProperty | null;
}) {
  const router = useRouter();
  const { notify } = useApp();
  const [step, setStep] = useState(0);
  const [options, setOptions] = useState<Record<string, OptionItem[]>>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Step 1
  const [title, setTitle] = useState(initialProperty?.title || "");
  const [description, setDescription] = useState(initialProperty?.description || "");
  const [propertyType, setPropertyType] = useState(initialProperty?.propertyType || "1_BHK");
  const [areaSqft, setAreaSqft] = useState(String(initialProperty?.areaSqft || ""));
  const [furnishing, setFurnishing] = useState(initialProperty?.furnishing || "SEMI_FURNISHED");
  const [floorNumber, setFloorNumber] = useState(
    initialProperty?.floorNumber !== null && initialProperty?.floorNumber !== undefined
      ? String(initialProperty.floorNumber)
      : ""
  );
  const [totalFloors, setTotalFloors] = useState(
    initialProperty?.totalFloors ? String(initialProperty.totalFloors) : ""
  );
  const [hasLift, setHasLift] = useState(Boolean(initialProperty?.hasLift));
  const [maxOccupants, setMaxOccupants] = useState(String(initialProperty?.maxOccupants || 2));

  // Step 2
  const [bathroomType, setBathroomType] = useState(initialProperty?.bathroomType || "ATTACHED");
  const [kitchenType, setKitchenType] = useState(initialProperty?.kitchenType || "PRIVATE");
  const [hasSharedArea, setHasSharedArea] = useState(Boolean(initialProperty?.hasSharedArea));
  const [sharedAreaDetails, setSharedAreaDetails] = useState<string[]>(
    initialProperty?.sharedAreaDetails || []
  );
  const [hasParking, setHasParking] = useState(Boolean(initialProperty?.hasParking));
  const [parkingType, setParkingType] = useState(initialProperty?.parkingType || "BOTH");
  const [parkingCover, setParkingCover] = useState(initialProperty?.parkingCover || "COVERED");
  const [parkingSpots, setParkingSpots] = useState(String(initialProperty?.parkingSpots || 1));
  const [parkingPaid, setParkingPaid] = useState(Boolean(initialProperty?.parkingPaid));

  // Step 3
  const [rentAmount, setRentAmount] = useState(String(initialProperty?.rentAmount || ""));
  const [currency, setCurrency] = useState(initialProperty?.currency || "INR");
  const [billingCycle, setBillingCycle] = useState(initialProperty?.billingCycle || "MONTHLY");
  const [securityDeposit, setSecurityDeposit] = useState(
    String(initialProperty?.securityDeposit || 0)
  );
  const [isNegotiable, setIsNegotiable] = useState(Boolean(initialProperty?.isNegotiable));
  const [additionalCosts, setAdditionalCosts] = useState<CostRow[]>(
    initialProperty?.additionalCosts?.map((c) => ({
      name: c.name,
      billingMode: c.billingMode as CostRow["billingMode"],
      amount: c.amount !== null && c.amount !== undefined ? String(c.amount) : "",
      currency: c.currency,
      unitLabel: c.unitLabel || "month",
      notes: c.notes || "",
    })) || [
      { name: "Electricity", billingMode: "METERED", amount: "", currency: "INR", unitLabel: "kWh", notes: "" },
      { name: "Water Usage", billingMode: "INCLUDED", amount: "", currency: "INR", unitLabel: "month", notes: "" },
    ]
  );

  // Step 4
  const [availableFor, setAvailableFor] = useState<string[]>(
    initialProperty?.availableFor || ["FAMILY", "WORKING"]
  );
  const [amenities, setAmenities] = useState<string[]>(initialProperty?.amenities || []);
  const [restrictions, setRestrictions] = useState<string[]>(initialProperty?.restrictions || []);
  const [customRestriction, setCustomRestriction] = useState("");

  // Step 5
  const [images, setImages] = useState<ImgRow[]>(
    initialProperty?.images?.map((img) => ({
      url: img.url,
      caption: img.caption || "",
      isCover: Boolean(img.isCover),
    })) || []
  );
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [address, setAddress] = useState(initialProperty?.address || "");
  const [locality, setLocality] = useState(initialProperty?.locality || "");
  const [city, setCity] = useState(initialProperty?.city || "");
  const [state, setState] = useState(initialProperty?.state || "");
  const [country, setCountry] = useState(initialProperty?.country || "India");
  const [postalCode, setPostalCode] = useState(initialProperty?.postalCode || "");
  const [latitude, setLatitude] = useState(
    initialProperty?.latitude ? String(initialProperty.latitude) : ""
  );
  const [longitude, setLongitude] = useState(
    initialProperty?.longitude ? String(initialProperty.longitude) : ""
  );
  const [hideExactAddress, setHideExactAddress] = useState(
    Boolean(initialProperty?.hideExactAddress)
  );

  useEffect(() => {
    apiFetch<{ options: Record<string, OptionItem[]> }>("/api/v1/options", {
      cacheTtlMs: 5 * 60 * 1000,
    })
      .then((res) => setOptions(res.data.options))
      .catch(() => {});
  }, []);

  const goToStep = (next: number) => {
    setStep(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleItem = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const addCustomRestriction = () => {
    const clean = customRestriction.trim();
    if (!clean) return;
    if (!restrictions.includes(clean)) {
      setRestrictions([...restrictions, clean]);
    }
    setCustomRestriction("");
  };

  const addCostRow = () => {
    setAdditionalCosts((prev) => [
      ...prev,
      { name: "", billingMode: "FIXED", amount: "", currency, unitLabel: "month", notes: "" },
    ]);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || uploading) return;
    setUploading(true);
    try {
      const fd = new FormData();
      const rawFiles = Array.from(files).slice(0, 12);
      for (const f of rawFiles) {
        try {
          const webp = await compressImageToWebP(f, { maxWidth: 1600, maxHeight: 1600, quality: 0.8 });
          fd.append("files", webp);
        } catch {
          fd.append("files", f);
        }
      }
      const res = await apiFetch<{ urls: string[]; savedPercent?: number }>("/api/v1/uploads/images", {
        method: "POST",
        body: fd,
      });
      setImages((prev) => [
        ...prev,
        ...res.data.urls.map((url, idx) => ({
          url,
          caption: "",
          isCover: prev.length === 0 && idx === 0,
        })),
      ]);
      const extra = res.data.savedPercent ? ` (${res.data.savedPercent}% smaller as WebP)` : " (converted to WebP)";
      notify(`${res.data.urls.length} image(s) uploaded${extra}!`, "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      e.target.value = "";
      setUploading(false);
    }
  };

  const addImageByUrl = () => {
    const clean = imageUrlInput.trim();
    if (!clean) return;
    setImages((prev) => [
      ...prev,
      { url: clean, caption: "", isCover: prev.length === 0 },
    ]);
    setImageUrlInput("");
  };

  const handleMapSelect = (loc: SelectedLocation) => {
    setLatitude(String(loc.latitude));
    setLongitude(String(loc.longitude));
    if (loc.address) setAddress(loc.address);
    if (loc.locality) setLocality(loc.locality);
    if (loc.city) setCity(loc.city);
    if (loc.state) setState(loc.state);
    if (loc.country) setCountry(loc.country);
    if (loc.postalCode) setPostalCode(loc.postalCode);
    notify("Location pin updated!", "success");
  };

  const submitProperty = async (targetStatus: "ACTIVE" | "DRAFT") => {
    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        propertyType,
        areaSqft: Number(areaSqft),
        furnishing,
        floorNumber: floorNumber === "" ? null : Number(floorNumber),
        totalFloors: totalFloors === "" ? null : Number(totalFloors),
        hasLift,
        maxOccupants: Number(maxOccupants) || 1,
        bathroomType,
        kitchenType,
        hasSharedArea,
        sharedAreaDetails,
        hasParking,
        parkingType: hasParking ? parkingType : null,
        parkingCover: hasParking ? parkingCover : null,
        parkingSpots: hasParking ? Number(parkingSpots) || 1 : 0,
        parkingPaid: hasParking ? parkingPaid : false,
        rentAmount: Number(rentAmount),
        currency,
        billingCycle,
        securityDeposit: Number(securityDeposit) || 0,
        isNegotiable,
        availableFor,
        amenities,
        restrictions,
        images,
        address,
        locality,
        city,
        state,
        country,
        postalCode,
        latitude: latitude === "" ? null : Number(latitude),
        longitude: longitude === "" ? null : Number(longitude),
        hideExactAddress,
        status: targetStatus,
        additionalCosts: additionalCosts
          .filter((c) => c.name.trim())
          .map((c) => ({
            name: c.name.trim(),
            billingMode: c.billingMode,
            amount: c.amount === "" ? null : Number(c.amount),
            currency: c.currency || currency,
            unitLabel: c.unitLabel || null,
            notes: c.notes || null,
          })),
      };

      if (initialProperty) {
        await apiFetch(`/api/v1/owner/properties/${initialProperty.id}`, {
          method: "PATCH",
          body: payload,
        });
        notify("Property updated!", "success");
      } else {
        await apiFetch("/api/v1/owner/properties", {
          method: "POST",
          body: payload,
        });
        notify(
          targetStatus === "DRAFT" ? "Saved as Draft." : "Property published live!",
          "success"
        );
      }

      router.push("/owner/properties");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight">
        {initialProperty ? "Edit Property" : "Add New Property"}
      </h1>
      <p className="mt-1 text-xs text-zinc-500">
        Easy 6-step form. Complete each section to help tenants understand everything clearly.
      </p>

      {/* Progress Pills */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => goToStep(idx)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              idx === step
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : idx < step
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
                  : "border-zinc-200 text-zinc-500 dark:border-zinc-800"
            }`}
          >
            {idx + 1}. {label}
          </button>
        ))}
      </div>

      <div key={step} className="card animate-step-in mt-4 space-y-5 p-6">
        {/* Step 0: Basic Info */}
        {step === 0 && (
          <>
            <div>
              <label className="label">Property Title *</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Sunlit 1 BHK with Balcony near Metro"
                className="input"
              />
            </div>
            <div>
              <label className="label">Description *</label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the room, neighborhood, lighting, nearby transport..."
                className="input"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Property Type *</label>
                <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="input">
                  {(options.PROPERTY_TYPE ?? [
                    { code: "SINGLE_ROOM", label: "Single Room" },
                    { code: "SINGLE_ROOM_KITCHEN", label: "Single Room with Kitchen" },
                    { code: "1_BHK", label: "1 BHK" },
                    { code: "2_BHK", label: "2 BHK" },
                    { code: "3_BHK", label: "3 BHK" },
                    { code: "STUDIO", label: "Studio" },
                  ]).map((o) => (
                    <option key={o.code} value={o.code}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Area (sq ft) *</label>
                <input
                  type="number"
                  value={areaSqft}
                  onChange={(e) => setAreaSqft(e.target.value)}
                  placeholder="e.g. 550"
                  className="input"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label">Furnishing</label>
                <select value={furnishing} onChange={(e) => setFurnishing(e.target.value)} className="input">
                  <option value="UNFURNISHED">Unfurnished</option>
                  <option value="SEMI_FURNISHED">Semi Furnished</option>
                  <option value="FULLY_FURNISHED">Fully Furnished</option>
                </select>
              </div>
              <div>
                <label className="label">Floor / Total Floors</label>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" placeholder="Floor" value={floorNumber} onChange={(e) => setFloorNumber(e.target.value)} className="input" />
                  <input type="number" placeholder="Total" value={totalFloors} onChange={(e) => setTotalFloors(e.target.value)} className="input" />
                </div>
              </div>
              <div>
                <label className="label">Max Occupants</label>
                <input type="number" min={1} value={maxOccupants} onChange={(e) => setMaxOccupants(e.target.value)} className="input" />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={hasLift} onChange={(e) => setHasLift(e.target.checked)} />
              Elevator / Lift available
            </label>
          </>
        )}

        {/* Step 1: Space, Bathroom, Kitchen, Shared Area & Parking */}
        {step === 1 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Bathroom Type</label>
                <select value={bathroomType} onChange={(e) => setBathroomType(e.target.value)} className="input">
                  <option value="ATTACHED">Attached</option>
                  <option value="PRIVATE">Private</option>
                  <option value="SHARED">Shared</option>
                </select>
              </div>
              <div>
                <label className="label">Kitchen Type</label>
                <select value={kitchenType} onChange={(e) => setKitchenType(e.target.value)} className="input">
                  <option value="PRIVATE">Private / Attached</option>
                  <option value="SHARED">Shared Kitchen</option>
                  <option value="NONE">No Kitchen</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={hasSharedArea} onChange={(e) => setHasSharedArea(e.target.checked)} />
                Shared area available? (living room, terrace, balcony, etc.)
              </label>
              {hasSharedArea && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {SHARED_AREA_PRESETS.map((area) => (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleItem(sharedAreaDetails, setSharedAreaDetails, area)}
                      className={`rounded-full border px-3 py-1 text-xs ${
                        sharedAreaDetails.includes(area)
                          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                          : "border-zinc-200 dark:border-zinc-700"
                      }`}
                    >
                      {area}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={hasParking} onChange={(e) => setHasParking(e.target.checked)} />
                Parking space available?
              </label>
              {hasParking && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">Parking Type</label>
                    <select value={parkingType} onChange={(e) => setParkingType(e.target.value)} className="input">
                      <option value="BIKE">Bike Only</option>
                      <option value="CAR">Car Only</option>
                      <option value="BOTH">Both (Bike & Car)</option>
                      <option value="EV">EV Charging Spot</option>
                      <option value="CYCLE">Cycle</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Cover Type</label>
                    <select value={parkingCover} onChange={(e) => setParkingCover(e.target.value)} className="input">
                      <option value="COVERED">Covered</option>
                      <option value="OPEN">Open</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Spots</label>
                    <input type="number" min={1} value={parkingSpots} onChange={(e) => setParkingSpots(e.target.value)} className="input" />
                  </div>
                  <label className="flex items-center gap-2 text-xs sm:col-span-3">
                    <input type="checkbox" checked={parkingPaid} onChange={(e) => setParkingPaid(e.target.checked)} />
                    Paid parking (add fee in next step)
                  </label>
                </div>
              )}
            </div>
          </>
        )}

        {/* Step 2: Price & Multiple Additional Costs */}
        {step === 2 && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label">Rent Amount *</label>
                <input type="number" value={rentAmount} onChange={(e) => setRentAmount(e.target.value)} placeholder="e.g. 15000" className="input" />
              </div>
              <div>
                <label className="label">Currency</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="input">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="AED">AED</option>
                </select>
              </div>
              <div>
                <label className="label">Billing Cycle</label>
                <select value={billingCycle} onChange={(e) => setBillingCycle(e.target.value)} className="input">
                  <option value="MONTHLY">Monthly</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="DAILY">Daily</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Security Deposit</label>
                <input type="number" value={securityDeposit} onChange={(e) => setSecurityDeposit(e.target.value)} className="input" />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input type="checkbox" checked={isNegotiable} onChange={(e) => setIsNegotiable(e.target.checked)} />
                  Rent is negotiable
                </label>
              </div>
            </div>

            <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Additional Costs (Add as many as needed)</h3>
                  <p className="text-xs text-zinc-500">Electricity, water, gas, Wi-Fi, maintenance, parking fee, etc.</p>
                </div>
                <button type="button" onClick={addCostRow} className="btn-secondary px-3 py-1.5 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  Add Cost
                </button>
              </div>

              <div className="space-y-3">
                {additionalCosts.map((c, idx) => (
                  <div key={idx} className="grid gap-2 rounded-xl border border-zinc-200 p-3 sm:grid-cols-12 dark:border-zinc-800">
                    <input
                      placeholder="Name (e.g. Gas)"
                      value={c.name}
                      onChange={(e) => {
                        const next = [...additionalCosts];
                        next[idx].name = e.target.value;
                        setAdditionalCosts(next);
                      }}
                      className="input sm:col-span-3"
                    />
                    <select
                      value={c.billingMode}
                      onChange={(e) => {
                        const next = [...additionalCosts];
                        next[idx].billingMode = e.target.value as CostRow["billingMode"];
                        setAdditionalCosts(next);
                      }}
                      className="input sm:col-span-3"
                    >
                      <option value="INCLUDED">Included in Rent</option>
                      <option value="FIXED">Fixed Amount</option>
                      <option value="METERED">Per Unit (Metered)</option>
                      <option value="ACTUAL">Actual Bill</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Amount"
                      disabled={c.billingMode === "INCLUDED" || c.billingMode === "ACTUAL"}
                      value={c.amount}
                      onChange={(e) => {
                        const next = [...additionalCosts];
                        next[idx].amount = e.target.value;
                        setAdditionalCosts(next);
                      }}
                      className="input sm:col-span-2 disabled:opacity-40"
                    />
                    <input
                      placeholder="Unit (kWh/mo)"
                      value={c.unitLabel}
                      onChange={(e) => {
                        const next = [...additionalCosts];
                        next[idx].unitLabel = e.target.value;
                        setAdditionalCosts(next);
                      }}
                      className="input sm:col-span-3"
                    />
                    <button
                      type="button"
                      onClick={() => setAdditionalCosts(additionalCosts.filter((_, i) => i !== idx))}
                      className="flex items-center justify-center rounded-xl border border-zinc-200 py-2 text-zinc-500 hover:bg-red-50 hover:text-red-600 sm:col-span-1 sm:py-0 dark:border-zinc-800"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="ml-1.5 text-xs sm:hidden">Remove</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Step 3: Available For, Amenities & Restrictions (Preset + Custom) */}
        {step === 3 && (
          <>
            <div>
              <label className="label">Available For * (select all that apply)</label>
              <div className="flex flex-wrap gap-2">
                {(options.AVAILABLE_FOR ?? [
                  { code: "ANYONE", label: "Anyone" },
                  { code: "FAMILY", label: "Family" },
                  { code: "COUPLE", label: "Couple" },
                  { code: "MARRIED", label: "Married Couple" },
                  { code: "UNMARRIED", label: "Unmarried Couple" },
                  { code: "BOYS", label: "Only Boys" },
                  { code: "GIRLS", label: "Only Girls" },
                ]).map((o) => {
                  const active = availableFor.includes(o.code);
                  return (
                    <button
                      key={o.code}
                      type="button"
                      onClick={() => toggleItem(availableFor, setAvailableFor, o.code)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      }`}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="label">Amenities</label>
              <div className="flex flex-wrap gap-2">
                {(options.AMENITY ?? []).map((a) => {
                  const active = amenities.includes(a.code);
                  return (
                    <button
                      key={a.code}
                      type="button"
                      onClick={() => toggleItem(amenities, setAmenities, a.code)}
                      className={`rounded-full border px-3 py-1 text-xs ${
                        active
                          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                          : "border-zinc-200 dark:border-zinc-700"
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <label className="label">Property Restrictions (select existing OR create new)</label>
              <div className="flex flex-wrap gap-2">
                {(options.RESTRICTION ?? []).map((r) => {
                  const active = restrictions.includes(r.label);
                  return (
                    <button
                      key={r.code}
                      type="button"
                      onClick={() => toggleItem(restrictions, setRestrictions, r.label)}
                      className={`rounded-full border px-3 py-1 text-xs ${
                        active
                          ? "border-rose-600 bg-rose-600 text-white"
                          : "border-zinc-200 dark:border-zinc-700"
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex gap-2">
                <input
                  value={customRestriction}
                  onChange={(e) => setCustomRestriction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomRestriction();
                    }
                  }}
                  placeholder="Create custom restriction (e.g. No loud calls after 10 PM)"
                  className="input"
                />
                <button type="button" onClick={addCustomRestriction} className="btn-secondary shrink-0">
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </div>

              {restrictions.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {restrictions.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                    >
                      {r}
                      <button
                        type="button"
                        onClick={() => setRestrictions(restrictions.filter((x) => x !== r))}
                        className="ml-1 hover:opacity-70"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* Step 4: Photos & Location */}
        {step === 4 && (
          <>
            <div>
              <label className="label">Property Photos</label>
              <div className="flex flex-wrap gap-2">
                <label className={`btn-secondary text-xs ${uploading ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
                  {uploading ? <Spinner className="h-4 w-4" /> : <ImagePlus className="h-4 w-4" />}
                  {uploading ? "Compressing & Uploading..." : "Upload Photos (Auto WebP)"}
                  <input type="file" multiple disabled={uploading} accept="image/jpeg,image/png,image/webp,image/avif" onChange={handleFileUpload} className="hidden" />
                </label>
                <div className="flex flex-1 gap-2">
                  <input
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="input text-xs"
                  />
                  <button type="button" onClick={addImageByUrl} className="btn-secondary text-xs">
                    Add URL
                  </button>
                </div>
              </div>

              {images.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {images.map((img, i) => (
                    <div key={`${img.url}-${i}`} className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-950/40">
                      <div className="relative">
                        <img src={img.url} alt={img.caption || "Property"} className="h-28 w-full object-cover" />
                        {img.isCover && (
                          <span className="absolute left-2 top-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-medium text-white shadow">
                            Cover
                          </span>
                        )}
                      </div>
                      <div className="space-y-2 p-2.5">
                        <select
                          value={img.caption}
                          onChange={(e) => {
                            const next = [...images];
                            next[i] = { ...next[i], caption: e.target.value };
                            setImages(next);
                          }}
                          className="input py-1.5 text-[11px]"
                        >
                          <option value="">Label (optional)</option>
                          <option value="Bedroom">Bedroom</option>
                          <option value="Living Room">Living Room</option>
                          <option value="Kitchen">Kitchen</option>
                          <option value="Bathroom">Bathroom</option>
                          <option value="Balcony">Balcony</option>
                          <option value="Parking">Parking</option>
                          <option value="Exterior">Exterior</option>
                        </select>
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={i === 0}
                              onClick={() => {
                                const next = [...images];
                                [next[i - 1], next[i]] = [next[i], next[i - 1]];
                                setImages(next);
                              }}
                              className="rounded border border-zinc-200 px-1.5 py-0.5 disabled:opacity-30 dark:border-zinc-700"
                              title="Move left"
                            >
                              ←
                            </button>
                            <button
                              type="button"
                              disabled={i === images.length - 1}
                              onClick={() => {
                                const next = [...images];
                                [next[i], next[i + 1]] = [next[i + 1], next[i]];
                                setImages(next);
                              }}
                              className="rounded border border-zinc-200 px-1.5 py-0.5 disabled:opacity-30 dark:border-zinc-700"
                              title="Move right"
                            >
                              →
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setImages(images.map((x, idx) => ({ ...x, isCover: idx === i })))
                            }
                            className={img.isCover ? "font-semibold text-emerald-600" : "text-zinc-500 hover:underline"}
                          >
                            {img.isCover ? "Cover" : "Set Cover"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setImages(images.filter((_, idx) => idx !== i))}
                            className="text-red-500 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="mb-3">
                <h3 className="text-sm font-semibold">Pick Location on Map</h3>
                <p className="text-xs text-zinc-500">
                  Search, tap anywhere on the map, or drag the pin below — it stays on this page and auto-fills your address.
                </p>
              </div>

              <div className="mb-4">
                <GoogleMapPicker
                  latitude={latitude !== "" && !Number.isNaN(Number(latitude)) ? Number(latitude) : null}
                  longitude={longitude !== "" && !Number.isNaN(Number(longitude)) ? Number(longitude) : null}
                  fallbackQuery={`${address}, ${locality}, ${city}, ${country}`}
                  onSelect={handleMapSelect}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label">Street Address *</label>
                  <input value={address} onChange={(e) => setAddress(e.target.value)} className="input" placeholder="14, Block C, Green Park" />
                </div>
                <div>
                  <label className="label">Locality / Area *</label>
                  <input value={locality} onChange={(e) => setLocality(e.target.value)} className="input" placeholder="Green Park" />
                </div>
                <div>
                  <label className="label">City *</label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} className="input" placeholder="New Delhi" />
                </div>
                <div>
                  <label className="label">State / Province</label>
                  <input value={state} onChange={(e) => setState(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="label">Country *</label>
                  <input value={country} onChange={(e) => setCountry(e.target.value)} className="input" />
                </div>
                <div>
                  <label className="label">Postal Code</label>
                  <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className="input" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">Latitude</label>
                    <input value={latitude} onChange={(e) => setLatitude(e.target.value)} className="input" placeholder="28.5594" />
                  </div>
                  <div>
                    <label className="label">Longitude</label>
                    <input value={longitude} onChange={(e) => setLongitude(e.target.value)} className="input" placeholder="77.2065" />
                  </div>
                </div>
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={hideExactAddress} onChange={(e) => setHideExactAddress(e.target.checked)} />
                Hide exact house/door number until inquiry is accepted
              </label>
            </div>
          </>
        )}

        {/* Step 5: Review & Future Boost */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="rounded-xl bg-zinc-50 p-4 text-sm dark:bg-zinc-950">
              <p className="font-semibold">{title || "Untitled Property"}</p>
              <p className="text-xs text-zinc-500">
                {propertyType} · {areaSqft || 0} sqft · {currency} {rentAmount || 0}/{billingCycle.toLowerCase()}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                {locality}, {city}, {country}
              </p>
              <p className="mt-2 text-xs">
                <strong>Extra costs:</strong> {additionalCosts.filter((c) => c.name).length} ·{" "}
                <strong>Restrictions:</strong> {restrictions.length} ·{" "}
                <strong>Photos:</strong> {images.length}
              </p>
            </div>

            {/* Future Paid Feature Placeholder */}
            <div className="flex items-start gap-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Show on Top / Featured Listing (Coming Soon)</p>
                <p className="opacity-90">
                  Soon you will be able to pay a small fee to pin your property at the top of search results for 7, 15, or 30 days.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => goToStep(Math.max(0, step - 1))}
            className="btn-secondary"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {step < STEPS.length - 1 ? (
            <button type="button" onClick={() => goToStep(step + 1)} className="btn-primary">
              Next Step
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitProperty("DRAFT")}
                className="btn-secondary"
              >
                {submitting && <Spinner className="h-4 w-4" />}
                Save Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitProperty("ACTIVE")}
                className="btn-primary"
              >
                {submitting ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                {submitting ? "Saving..." : initialProperty ? "Save Changes" : "Publish Live"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
