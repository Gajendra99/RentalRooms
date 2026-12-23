import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import {
  getInactiveLabel,
  isPropertyInactive,
  serializeProperty,
} from "@/lib/property-utils";

/**
 * AUTH-REQUIRED Property Detail API.
 * If the property is sold out / disabled / rented:
 * - Owner & Admin can still manage/view it.
 * - A user who saved it in their wishlist can view it marked as INACTIVE.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError(
      "UNAUTHORIZED",
      "Please login to view property details.",
      401
    );
  }

  const { id } = await context.params;
  const row = await prisma.property.findUnique({
    where: { id },
    include: {
      additionalCosts: true,
      owner: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isVerified: true,
          createdAt: true,
        },
      },
    },
  });

  if (!row) {
    return apiError("NOT_FOUND", "Property not found.", 404);
  }

  const isOwner = row.ownerId === user.id;
  const isAdmin = user.role === "ADMIN";
  const wishlistEntry = await prisma.wishlistItem.findUnique({
    where: { userId_propertyId: { userId: user.id, propertyId: row.id } },
  });

  const inactive = isPropertyInactive(row.status);
  if (inactive && !isOwner && !isAdmin && !wishlistEntry) {
    return apiError("PROPERTY_INACTIVE", "This property is no longer active.", 404);
  }

  // Increment view count for active public views
  if (!inactive && !isOwner && !isAdmin) {
    await prisma.property.update({
      where: { id: row.id },
      data: { viewsCount: { increment: 1 } },
    });
  }

  const serialized = serializeProperty(row, { maskAddress: !isOwner && !isAdmin });

  return apiSuccess({
    property: serialized,
    isSaved: Boolean(wishlistEntry),
    isInactive: inactive,
    inactiveLabel: inactive ? getInactiveLabel(row.status) : null,
  });
}
