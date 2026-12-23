import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { isPropertyInactive, WISHLIST_MAX_LIMIT } from "@/lib/property-utils";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ propertyId: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to save properties.", 401);
  }

  const { propertyId } = await context.params;
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property) {
    return apiError("NOT_FOUND", "Property not found.", 404);
  }

  if (isPropertyInactive(property.status)) {
    return apiError(
      "PROPERTY_INACTIVE",
      "This property is no longer active and cannot be added to wishlist.",
      400
    );
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_propertyId: { userId: user.id, propertyId } },
  });

  if (existing) {
    const count = await prisma.wishlistItem.count({ where: { userId: user.id } });
    return apiSuccess({ saved: true, alreadySaved: true, count, max: WISHLIST_MAX_LIMIT });
  }

  const currentCount = await prisma.wishlistItem.count({ where: { userId: user.id } });
  if (currentCount >= WISHLIST_MAX_LIMIT) {
    return apiError(
      "WISHLIST_LIMIT_REACHED",
      `Your wishlist is full (${WISHLIST_MAX_LIMIT}/${WISHLIST_MAX_LIMIT}). Please remove a saved property to add a new one.`,
      409
    );
  }

  await prisma.wishlistItem.create({
    data: { userId: user.id, propertyId },
  });

  return apiSuccess(
    { saved: true, count: currentCount + 1, max: WISHLIST_MAX_LIMIT },
    { status: 201 }
  );
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ propertyId: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to continue.", 401);
  }

  const { propertyId } = await context.params;
  await prisma.wishlistItem.deleteMany({
    where: { userId: user.id, propertyId },
  });

  const count = await prisma.wishlistItem.count({ where: { userId: user.id } });
  return apiSuccess({ saved: false, count, max: WISHLIST_MAX_LIMIT });
}
