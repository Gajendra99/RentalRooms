import { prisma } from "@/lib/prisma";
import { apiSuccess } from "@/lib/api-server";
import {
  isCurrentlyFeatured,
  PropertyImage,
  safeJsonParse,
} from "@/lib/property-utils";

/**
 * PUBLIC TEASER ENDPOINT (No Login Required).
 * Strictly limited fields only — NO exact address, NO full description,
 * NO extra utility breakdown, NO owner contact details.
 */
export async function GET() {
  const rows = await prisma.property.findMany({
    where: { status: "ACTIVE" },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: 8,
    select: {
      id: true,
      title: true,
      propertyType: true,
      areaSqft: true,
      rentAmount: true,
      currency: true,
      city: true,
      country: true,
      images: true,
      isFeatured: true,
      featuredUntil: true,
    },
  });

  const items = rows.map((r) => {
    const imgs = safeJsonParse<PropertyImage[]>(r.images, []);
    const cover = imgs.find((i) => i.isCover)?.url ?? imgs[0]?.url ?? "";
    return {
      id: r.id,
      title: r.title,
      propertyType: r.propertyType,
      areaSqft: r.areaSqft,
      rentAmount: r.rentAmount,
      currency: r.currency,
      city: r.city,
      country: r.country,
      coverImage: cover,
      isFeatured: isCurrentlyFeatured(r.isFeatured, r.featuredUntil),
    };
  });

  return apiSuccess({ items });
}
