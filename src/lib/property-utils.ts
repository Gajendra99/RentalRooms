export const WISHLIST_MAX_LIMIT = 20;

export interface FieldChange {
  field: string;
  label: string;
  oldValue: unknown;
  newValue: unknown;
}

export function formatChangeValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  if (Array.isArray(val)) return val.length === 0 ? "None" : val.join(", ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export const CURRENCY_META: Record<string, { symbol: string; rateToUsd: number }> = {
  INR: { symbol: "₹", rateToUsd: 0.012 },
  USD: { symbol: "$", rateToUsd: 1 },
  EUR: { symbol: "€", rateToUsd: 1.08 },
  GBP: { symbol: "£", rateToUsd: 1.27 },
  AED: { symbol: "AED ", rateToUsd: 0.27 },
};

export const INACTIVE_STATUSES = new Set([
  "RENTED",
  "SOLD_OUT",
  "DISABLED",
  "PAUSED",
  "REJECTED",
  "DRAFT",
]);

export function isPropertyInactive(status: string): boolean {
  return INACTIVE_STATUSES.has(status);
}

export function getInactiveLabel(status: string): string {
  switch (status) {
    case "RENTED":
      return "Inactive — Rented Out";
    case "SOLD_OUT":
      return "Inactive — Sold Out";
    case "DISABLED":
      return "Inactive — Disabled by Owner";
    case "PAUSED":
      return "Inactive — Paused";
    case "REJECTED":
      return "Inactive — Removed";
    case "DRAFT":
      return "Inactive — Draft";
    default:
      return "Inactive";
  }
}

export function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export interface PropertyImage {
  url: string;
  caption?: string;
  isCover?: boolean;
}

export function formatMoney(amount: number, currency = "INR"): string {
  const meta = CURRENCY_META[currency] ?? { symbol: `${currency} `, rateToUsd: 1 };
  return `${meta.symbol}${Math.round(amount).toLocaleString("en-US")}`;
}

export function convertCurrency(amount: number, from: string, to: string): number {
  if (from === to) return amount;
  const fromRate = CURRENCY_META[from]?.rateToUsd ?? 1;
  const toRate = CURRENCY_META[to]?.rateToUsd ?? 1;
  const usd = amount * fromRate;
  return usd / toRate;
}

export function sqftToSqm(sqft: number): number {
  return Math.round(sqft * 0.092903);
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function humanizeCode(code: string): string {
  return code
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export function isCurrentlyFeatured(isFeatured: boolean, featuredUntil?: Date | string | null): boolean {
  if (!isFeatured) return false;
  if (!featuredUntil) return true;
  return new Date(featuredUntil).getTime() > Date.now();
}

export interface SerializedProperty {
  id: string;
  ownerId: string;
  owner?: {
    id: string;
    name: string;
    isVerified: boolean;
    phone?: string | null;
    email?: string;
    createdAt?: string | Date;
  };
  title: string;
  description: string;
  propertyType: string;
  areaSqft: number;
  furnishing: string;
  floorNumber: number | null;
  totalFloors: number | null;
  hasLift: boolean;
  maxOccupants: number;
  availableFrom: string | Date | null;
  minStayMonths: number | null;
  noticePeriodDays: number | null;
  bathroomType: string;
  kitchenType: string;
  hasSharedArea: boolean;
  sharedAreaDetails: string[];
  hasParking: boolean;
  parkingType: string | null;
  parkingCover: string | null;
  parkingSpots: number | null;
  parkingPaid: boolean;
  rentAmount: number;
  currency: string;
  billingCycle: string;
  securityDeposit: number;
  oneTimeFee: number;
  isNegotiable: boolean;
  availableFor: string[];
  amenities: string[];
  restrictions: string[];
  images: PropertyImage[];
  videoUrl: string | null;
  address: string;
  locality: string;
  city: string;
  state: string | null;
  country: string;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  hideExactAddress: boolean;
  status: string;
  rejectionReason?: string | null;
  disabledReason?: string | null;
  disabledAt?: string | Date | null;
  viewsCount: number;
  isFeatured: boolean;
  featuredUntil: string | Date | null;
  featuredPlan: string | null;
  additionalCosts: Array<{
    id: string;
    name: string;
    billingMode: string;
    amount: number | null;
    currency: string;
    unitLabel: string | null;
    notes: string | null;
  }>;
  estimatedMonthlyTotal: number;
  distanceKm?: number | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export function serializeProperty(
  row: {
    id: string;
    ownerId: string;
    owner?: {
      id: string;
      name: string;
      isVerified: boolean;
      phone?: string | null;
      email?: string;
      createdAt?: Date;
    };
    title: string;
    description: string;
    propertyType: string;
    areaSqft: number;
    furnishing: string;
    floorNumber: number | null;
    totalFloors: number | null;
    hasLift: boolean;
    maxOccupants: number;
    availableFrom: Date | null;
    minStayMonths: number | null;
    noticePeriodDays: number | null;
    bathroomType: string;
    kitchenType: string;
    hasSharedArea: boolean;
    sharedAreaDetails: string | null;
    hasParking: boolean;
    parkingType: string | null;
    parkingCover: string | null;
    parkingSpots: number | null;
    parkingPaid: boolean;
    rentAmount: number;
    currency: string;
    billingCycle: string;
    securityDeposit: number;
    oneTimeFee: number;
    isNegotiable: boolean;
    availableFor: string;
    amenities: string;
    restrictions: string;
    images: string;
    videoUrl: string | null;
    address: string;
    locality: string;
    city: string;
    state: string | null;
    country: string;
    postalCode: string | null;
    latitude: number | null;
    longitude: number | null;
    hideExactAddress: boolean;
    status: string;
    rejectionReason: string | null;
    disabledReason: string | null;
    disabledAt: Date | null;
    viewsCount: number;
    isFeatured: boolean;
    featuredUntil: Date | null;
    featuredPlan: string | null;
    additionalCosts?: Array<{
      id: string;
      name: string;
      billingMode: string;
      amount: number | null;
      currency: string;
      unitLabel: string | null;
      notes: string | null;
    }>;
    createdAt: Date;
    updatedAt: Date;
  },
  options?: { maskAddress?: boolean }
): SerializedProperty {
  const costs = row.additionalCosts ?? [];
  const fixedExtras = costs
    .filter((c) => c.billingMode === "FIXED" && c.amount)
    .reduce((sum, c) => sum + convertCurrency(c.amount ?? 0, c.currency, row.currency), 0);

  return {
    id: row.id,
    ownerId: row.ownerId,
    owner: row.owner,
    title: row.title,
    description: row.description,
    propertyType: row.propertyType,
    areaSqft: row.areaSqft,
    furnishing: row.furnishing,
    floorNumber: row.floorNumber,
    totalFloors: row.totalFloors,
    hasLift: row.hasLift,
    maxOccupants: row.maxOccupants,
    availableFrom: row.availableFrom,
    minStayMonths: row.minStayMonths,
    noticePeriodDays: row.noticePeriodDays,
    bathroomType: row.bathroomType,
    kitchenType: row.kitchenType,
    hasSharedArea: row.hasSharedArea,
    sharedAreaDetails: safeJsonParse<string[]>(row.sharedAreaDetails, []),
    hasParking: row.hasParking,
    parkingType: row.parkingType,
    parkingCover: row.parkingCover,
    parkingSpots: row.parkingSpots,
    parkingPaid: row.parkingPaid,
    rentAmount: row.rentAmount,
    currency: row.currency,
    billingCycle: row.billingCycle,
    securityDeposit: row.securityDeposit,
    oneTimeFee: row.oneTimeFee,
    isNegotiable: row.isNegotiable,
    availableFor: safeJsonParse<string[]>(row.availableFor, []),
    amenities: safeJsonParse<string[]>(row.amenities, []),
    restrictions: safeJsonParse<string[]>(row.restrictions, []),
    images: safeJsonParse<PropertyImage[]>(row.images, []),
    videoUrl: row.videoUrl,
    address: options?.maskAddress && row.hideExactAddress ? `${row.locality}, ${row.city}` : row.address,
    locality: row.locality,
    city: row.city,
    state: row.state,
    country: row.country,
    postalCode: options?.maskAddress && row.hideExactAddress ? null : row.postalCode,
    latitude: row.latitude,
    longitude: row.longitude,
    hideExactAddress: row.hideExactAddress,
    status: row.status,
    rejectionReason: row.rejectionReason,
    disabledReason: row.disabledReason,
    disabledAt: row.disabledAt,
    viewsCount: row.viewsCount,
    isFeatured: isCurrentlyFeatured(row.isFeatured, row.featuredUntil),
    featuredUntil: row.featuredUntil,
    featuredPlan: row.featuredPlan,
    additionalCosts: costs,
    estimatedMonthlyTotal: Math.round(row.rentAmount + fixedExtras),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
