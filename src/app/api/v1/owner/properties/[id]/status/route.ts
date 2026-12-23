import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { isPropertyInactive, serializeProperty } from "@/lib/property-utils";
import { computePropertyDiff, recordPropertyChange } from "@/lib/property-log";
import { propertyStatusSchema } from "@/lib/validators";

/**
 * Owner can disable / mark property as SOLD_OUT or RENTED (or re-enable it).
 * If this property is saved in anyone's wishlist, it automatically becomes INACTIVE there.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);

  const { id } = await context.params;
  const existing = await prisma.property.findUnique({ where: { id } });
  if (!existing) return apiError("NOT_FOUND", "Property not found.", 404);
  if (existing.ownerId !== user.id && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Access denied.", 403);
  }

  const body = await readApiBody(req);
  const parsed = propertyStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid status", 400);
  }

  const turningInactive = isPropertyInactive(parsed.data.status);
  const updated = await prisma.property.update({
    where: { id },
    data: {
      status: parsed.data.status,
      disabledReason: turningInactive ? (parsed.data.disabledReason || null) : null,
      disabledAt: turningInactive ? new Date() : null,
    },
    include: { additionalCosts: true },
  });

  const affectedWishlists = await prisma.wishlistItem.count({
    where: { propertyId: id },
  });

  const diff = computePropertyDiff(existing, updated);
  await recordPropertyChange({
    propertyId: id,
    ownerId: existing.ownerId,
    changedById: user.id,
    changedByName: user.name,
    changedByRole: user.role,
    action: "STATUS_CHANGED",
    changes: diff,
    summary: `Status: ${existing.status} → ${parsed.data.status}${parsed.data.disabledReason ? ` (${parsed.data.disabledReason})` : ""}`,
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "PROPERTY_STATUS_CHANGED",
      entityType: "Property",
      entityId: id,
      details: `${existing.status} -> ${parsed.data.status} (wishlists affected: ${affectedWishlists})`,
    },
  });

  return apiSuccess({
    property: serializeProperty(updated),
    affectedWishlists,
    markedInactiveInWishlists: turningInactive,
  });
}
