import { prisma } from "./prisma";
import { FieldChange, formatChangeValue } from "./property-utils";

export type { FieldChange };
export { formatChangeValue };

const TRACKED_FIELDS: Array<{ key: string; label: string }> = [
  { key: "title", label: "Title" },
  { key: "description", label: "Description" },
  { key: "propertyType", label: "Property Type" },
  { key: "areaSqft", label: "Area (sq ft)" },
  { key: "furnishing", label: "Furnishing" },
  { key: "floorNumber", label: "Floor Number" },
  { key: "totalFloors", label: "Total Floors" },
  { key: "hasLift", label: "Lift Available" },
  { key: "maxOccupants", label: "Max Occupants" },
  { key: "bathroomType", label: "Bathroom Type" },
  { key: "kitchenType", label: "Kitchen Type" },
  { key: "hasSharedArea", label: "Shared Area" },
  { key: "sharedAreaDetails", label: "Shared Area Details" },
  { key: "hasParking", label: "Parking Available" },
  { key: "parkingType", label: "Parking Type" },
  { key: "parkingCover", label: "Parking Cover" },
  { key: "parkingSpots", label: "Parking Spots" },
  { key: "parkingPaid", label: "Paid Parking" },
  { key: "rentAmount", label: "Rent Amount" },
  { key: "currency", label: "Currency" },
  { key: "billingCycle", label: "Billing Cycle" },
  { key: "securityDeposit", label: "Security Deposit" },
  { key: "oneTimeFee", label: "One-Time Fee" },
  { key: "isNegotiable", label: "Negotiable" },
  { key: "availableFor", label: "Available For" },
  { key: "amenities", label: "Amenities" },
  { key: "restrictions", label: "Restrictions" },
  { key: "address", label: "Address" },
  { key: "locality", label: "Locality" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "country", label: "Country" },
  { key: "postalCode", label: "Postal Code" },
  { key: "latitude", label: "Latitude" },
  { key: "longitude", label: "Longitude" },
  { key: "hideExactAddress", label: "Hide Exact Address" },
  { key: "status", label: "Status" },
  { key: "disabledReason", label: "Disabled Reason" },
  { key: "isFeatured", label: "Featured (Show on Top)" },
];

function normalizeValue(val: unknown): unknown {
  if (val === undefined) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    // Parse JSON array strings for cleaner comparison & display
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  return val;
}

function summarizeCostList(
  costs?: Array<{ name: string; billingMode: string; amount?: number | null; currency?: string; unitLabel?: string | null }>
): string[] {
  if (!costs || costs.length === 0) return [];
  return costs
    .map((c) => {
      const amt = c.billingMode === "INCLUDED" || c.billingMode === "ACTUAL" ? "" : ` ${c.amount ?? 0}`;
      const unit = c.unitLabel ? `/${c.unitLabel}` : "";
      return `${c.name}: ${c.billingMode}${amt}${unit}`;
    })
    .sort();
}

/**
 * Computes human-readable before/after field differences between two property records.
 */
export function computePropertyDiff(
  before: Record<string, any> & { additionalCosts?: any[] },
  after: Record<string, any> & { additionalCosts?: any[] }
): FieldChange[] {
  const changes: FieldChange[] = [];

  for (const { key, label } of TRACKED_FIELDS) {
    const oldVal = normalizeValue(before[key]);
    const newVal = normalizeValue(after[key]);
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes.push({ field: key, label, oldValue: oldVal, newValue: newVal });
    }
  }

  // Compare image count separately (so huge URLs don't bloat logs)
  const oldImgs = normalizeValue(before.images);
  const newImgs = normalizeValue(after.images);
  const oldCount = Array.isArray(oldImgs) ? oldImgs.length : 0;
  const newCount = Array.isArray(newImgs) ? newImgs.length : 0;
  if (JSON.stringify(oldImgs) !== JSON.stringify(newImgs)) {
    changes.push({
      field: "images",
      label: "Photos",
      oldValue: `${oldCount} photo(s)`,
      newValue: `${newCount} photo(s)`,
    });
  }

  // Compare additional utility costs
  if (before.additionalCosts !== undefined || after.additionalCosts !== undefined) {
    const oldCosts = summarizeCostList(before.additionalCosts);
    const newCosts = summarizeCostList(after.additionalCosts);
    if (JSON.stringify(oldCosts) !== JSON.stringify(newCosts)) {
      changes.push({
        field: "additionalCosts",
        label: "Additional Costs",
        oldValue: oldCosts,
        newValue: newCosts,
      });
    }
  }

  return changes;
}

export function buildChangeSummary(action: string, changes: FieldChange[]): string {
  if (action === "CREATED") return "Property created";
  if (changes.length === 0) return action;
  const top = changes.slice(0, 3).map((c) => c.label).join(", ");
  const extra = changes.length > 3 ? ` +${changes.length - 3} more` : "";
  return `Changed: ${top}${extra}`;
}

export async function recordPropertyChange(params: {
  propertyId: string;
  ownerId: string;
  changedById: string;
  changedByName: string;
  changedByRole: string;
  action: "CREATED" | "UPDATED" | "STATUS_CHANGED" | "ADMIN_REVIEW";
  changes: FieldChange[];
  summary?: string;
}) {
  if (params.action !== "CREATED" && params.changes.length === 0) {
    return null;
  }

  return prisma.propertyChangeLog.create({
    data: {
      propertyId: params.propertyId,
      ownerId: params.ownerId,
      changedById: params.changedById,
      changedByName: params.changedByName,
      changedByRole: params.changedByRole,
      action: params.action,
      summary: params.summary || buildChangeSummary(params.action, params.changes),
      changes: JSON.stringify(params.changes),
    },
  });
}
