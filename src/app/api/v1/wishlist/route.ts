import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import {
  getInactiveLabel,
  isPropertyInactive,
  serializeProperty,
  WISHLIST_MAX_LIMIT,
} from "@/lib/property-utils";

/**
 * Returns user's saved properties (max 20).
 * If a saved property was sold out / rented / disabled by its owner, it stays in the
 * wishlist with `isInactive: true` and a clear `inactiveLabel`.
 */
export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to view your wishlist.", 401);
  }

  const rows = await prisma.wishlistItem.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      property: {
        include: {
          additionalCosts: true,
          owner: {
            select: { id: true, name: true, isVerified: true, createdAt: true },
          },
        },
      },
    },
  });

  const items = rows.map((row) => {
    const inactive = isPropertyInactive(row.property.status);
    return {
      wishlistItemId: row.id,
      savedAt: row.createdAt,
      isInactive: inactive,
      inactiveLabel: inactive ? getInactiveLabel(row.property.status) : null,
      property: serializeProperty(row.property, { maskAddress: true }),
    };
  });

  const inactiveCount = items.filter((i) => i.isInactive).length;

  return apiSuccess(
    { items, inactiveCount },
    { meta: { total: items.length, max: WISHLIST_MAX_LIMIT } }
  );
}

/**
 * Clears all inactive (sold out / disabled / rented) items from the user's wishlist.
 */
export async function DELETE(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to continue.", 401);
  }

  const inactiveIds = await prisma.wishlistItem.findMany({
    where: {
      userId: user.id,
      property: {
        status: { in: ["RENTED", "SOLD_OUT", "DISABLED", "PAUSED", "REJECTED", "DRAFT"] },
      },
    },
    select: { id: true },
  });

  if (inactiveIds.length > 0) {
    await prisma.wishlistItem.deleteMany({
      where: { id: { in: inactiveIds.map((x) => x.id) } },
    });
  }

  return apiSuccess({ removedCount: inactiveIds.length });
}
