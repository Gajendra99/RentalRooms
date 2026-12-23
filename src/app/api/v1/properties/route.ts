import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import {
  convertCurrency,
  haversineDistanceKm,
  isCurrentlyFeatured,
  serializeProperty,
} from "@/lib/property-utils";

/**
 * AUTH-REQUIRED Full Property Search API.
 * Without login, NO ONE can access full search details.
 */
export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError(
      "UNAUTHORIZED",
      "Please login to search and view property details.",
      401
    );
  }

  const sp = req.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim().toLowerCase();
  const propertyType = (sp.get("propertyType") || "").trim();
  const furnishing = (sp.get("furnishing") || "").trim();
  const bathroomType = (sp.get("bathroomType") || "").trim();
  const kitchenType = (sp.get("kitchenType") || "").trim();
  const hasSharedArea = sp.get("hasSharedArea");
  const hasParking = sp.get("hasParking");
  const parkingType = (sp.get("parkingType") || "").trim();
  const availableFor = (sp.get("availableFor") || "").trim();
  const amenitiesParam = sp.get("amenities") || "";
  const costIncluded = (sp.get("costIncluded") || "").trim().toLowerCase();
  const displayCurrency = (sp.get("currency") || user.currency || "INR").toUpperCase();
  const minPrice = sp.get("minPrice") ? Number(sp.get("minPrice")) : null;
  const maxPrice = sp.get("maxPrice") ? Number(sp.get("maxPrice")) : null;
  const useTotalCost = sp.get("useTotalCost") === "true";
  const minArea = sp.get("minArea") ? Number(sp.get("minArea")) : null;
  const maxArea = sp.get("maxArea") ? Number(sp.get("maxArea")) : null;
  const verifiedOnly = sp.get("verifiedOnly") === "true";
  const availableNow = sp.get("availableNow") === "true";
  const allowRulesParam = sp.get("allowRules") || "";
  const lat = sp.get("lat") ? Number(sp.get("lat")) : null;
  const lng = sp.get("lng") ? Number(sp.get("lng")) : null;
  const rawRadius = sp.get("radiusKm") ? Number(sp.get("radiusKm")) : null;
  // Hard cap radius filter at 10 km max
  const radiusKm =
    rawRadius !== null && !Number.isNaN(rawRadius) && rawRadius > 0
      ? Math.min(10, rawRadius)
      : null;
  const sort = sp.get("sort") || "featured";
  const page = Math.max(1, Number(sp.get("page") || 1));
  const limit = Math.min(50, Math.max(1, Number(sp.get("limit") || 20)));

  const rows = await prisma.property.findMany({
    where: {
      status: "ACTIVE",
      ...(propertyType ? { propertyType } : {}),
      ...(furnishing ? { furnishing } : {}),
      ...(bathroomType ? { bathroomType } : {}),
      ...(kitchenType ? { kitchenType } : {}),
      ...(hasSharedArea === "true" ? { hasSharedArea: true } : {}),
      ...(hasParking === "true" ? { hasParking: true } : {}),
      ...(parkingType ? { parkingType } : {}),
      ...(minArea !== null ? { areaSqft: { gte: minArea } } : {}),
      ...(verifiedOnly ? { owner: { isVerified: true } } : {}),
    },
    include: {
      additionalCosts: true,
      owner: {
        select: { id: true, name: true, isVerified: true, createdAt: true },
      },
    },
  });

  const requiredAmenities = amenitiesParam
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);

  const allowRules = allowRulesParam
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);

  // Maps "user wants X allowed" -> keywords that indicate a property forbids X
  const RULE_FORBIDDEN_KEYWORDS: Record<string, string[]> = {
    PETS_ALLOWED: ["no pet"],
    SMOKING_ALLOWED: ["no smok"],
    NO_CURFEW: ["curfew", "gate closing", "gate closes"],
    ALCOHOL_ALLOWED: ["no alcohol"],
    GUESTS_ALLOWED: ["no overnight guest", "no guest"],
    COOKING_ALLOWED: ["no cooking"],
  };

  let items = rows.map((row) => {
    const serialized = serializeProperty(row, { maskAddress: true });
    if (lat !== null && lng !== null && row.latitude !== null && row.longitude !== null) {
      serialized.distanceKm = haversineDistanceKm(lat, lng, row.latitude, row.longitude);
    }
    return serialized;
  });

  // In-memory flexible filters for portable SQLite/PostgreSQL behavior
  items = items.filter((item) => {
    if (q) {
      const hay = `${item.title} ${item.locality} ${item.city} ${item.state ?? ""} ${item.country} ${item.address}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (maxArea !== null && item.areaSqft > maxArea) return false;

    const priceInDisplay = convertCurrency(
      useTotalCost ? item.estimatedMonthlyTotal : item.rentAmount,
      item.currency,
      displayCurrency
    );
    if (minPrice !== null && !Number.isNaN(minPrice) && priceInDisplay < minPrice) return false;
    if (maxPrice !== null && !Number.isNaN(maxPrice) && priceInDisplay > maxPrice) return false;

    if (availableFor) {
      const matches =
        item.availableFor.includes(availableFor) || item.availableFor.includes("ANYONE");
      if (!matches) return false;
    }

    if (requiredAmenities.length > 0) {
      const hasAll = requiredAmenities.every((a) => item.amenities.includes(a));
      if (!hasAll) return false;
    }

    if (costIncluded) {
      const hasIncluded = item.additionalCosts.some(
        (c) =>
          c.billingMode === "INCLUDED" &&
          c.name.toLowerCase().includes(costIncluded)
      );
      if (!hasIncluded) return false;
    }

    if (availableNow && item.availableFrom) {
      if (new Date(item.availableFrom).getTime() > Date.now() + 24 * 60 * 60 * 1000) {
        return false;
      }
    }

    if (allowRules.length > 0) {
      const rText = item.restrictions.map((r) => r.toLowerCase()).join(" | ");
      for (const rule of allowRules) {
        const bannedWords = RULE_FORBIDDEN_KEYWORDS[rule] ?? [];
        if (bannedWords.some((kw) => rText.includes(kw))) {
          return false;
        }
      }
    }

    if (
      radiusKm !== null &&
      lat !== null &&
      lng !== null &&
      (item.distanceKm === null || item.distanceKm === undefined || item.distanceKm > radiusKm)
    ) {
      return false;
    }

    return true;
  });

  // Sorting: "Featured / Show on Top" always comes first when sort === "featured"
  items.sort((a, b) => {
    const aFeat = isCurrentlyFeatured(a.isFeatured, a.featuredUntil) ? 1 : 0;
    const bFeat = isCurrentlyFeatured(b.isFeatured, b.featuredUntil) ? 1 : 0;

    if (sort === "featured" && aFeat !== bFeat) return bFeat - aFeat;
    if (sort === "price_asc") {
      return (
        convertCurrency(a.rentAmount, a.currency, displayCurrency) -
        convertCurrency(b.rentAmount, b.currency, displayCurrency)
      );
    }
    if (sort === "price_desc") {
      return (
        convertCurrency(b.rentAmount, b.currency, displayCurrency) -
        convertCurrency(a.rentAmount, a.currency, displayCurrency)
      );
    }
    if (sort === "total_asc") {
      return (
        convertCurrency(a.estimatedMonthlyTotal, a.currency, displayCurrency) -
        convertCurrency(b.estimatedMonthlyTotal, b.currency, displayCurrency)
      );
    }
    if (sort === "area_desc") return b.areaSqft - a.areaSqft;
    if (sort === "nearest") {
      return (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999);
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const total = items.length;
  const start = (page - 1) * limit;
  const paginated = items.slice(start, start + limit);

  // Attach user's wishlist property IDs so UI highlights hearts instantly
  const saved = await prisma.wishlistItem.findMany({
    where: { userId: user.id },
    select: { propertyId: true },
  });

  return apiSuccess(
    {
      items: paginated,
      savedPropertyIds: saved.map((s) => s.propertyId),
    },
    { meta: { page, limit, total } }
  );
}
