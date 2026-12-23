import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { serializeProperty } from "@/lib/property-utils";
import { computePropertyDiff, recordPropertyChange } from "@/lib/property-log";
import { propertySchema } from "@/lib/validators";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);

  const { id } = await context.params;
  const row = await prisma.property.findUnique({
    where: { id },
    include: { additionalCosts: true },
  });
  if (!row) return apiError("NOT_FOUND", "Property not found.", 404);
  if (row.ownerId !== user.id && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Access denied.", 403);
  }

  return apiSuccess({ property: serializeProperty(row) });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);

  const { id } = await context.params;
  const existing = await prisma.property.findUnique({
    where: { id },
    include: { additionalCosts: true },
  });
  if (!existing) return apiError("NOT_FOUND", "Property not found.", 404);
  if (existing.ownerId !== user.id && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Only the owner can edit this property.", 403);
  }

  const body = await readApiBody(req);
  const parsed = propertySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid property details",
      400,
      parsed.error.flatten()
    );
  }

  const d = parsed.data;
  const images = d.images.map((img, i) => ({
    url: img.url,
    caption: img.caption ?? "",
    isCover: d.images.some((x) => x.isCover) ? Boolean(img.isCover) : i === 0,
  }));

  await prisma.additionalCost.deleteMany({ where: { propertyId: id } });

  const updated = await prisma.property.update({
    where: { id },
    data: {
      title: d.title,
      description: d.description,
      propertyType: d.propertyType,
      areaSqft: d.areaSqft,
      furnishing: d.furnishing,
      floorNumber: d.floorNumber ?? null,
      totalFloors: d.totalFloors ?? null,
      hasLift: d.hasLift,
      maxOccupants: d.maxOccupants,
      availableFrom: d.availableFrom ? new Date(d.availableFrom) : null,
      minStayMonths: d.minStayMonths ?? 1,
      noticePeriodDays: d.noticePeriodDays ?? 30,
      bathroomType: d.bathroomType,
      kitchenType: d.kitchenType,
      hasSharedArea: d.hasSharedArea,
      sharedAreaDetails: JSON.stringify(d.sharedAreaDetails ?? []),
      hasParking: d.hasParking,
      parkingType: d.hasParking ? (d.parkingType ?? "BIKE") : null,
      parkingCover: d.hasParking ? (d.parkingCover ?? "OPEN") : null,
      parkingSpots: d.hasParking ? (d.parkingSpots ?? 1) : 0,
      parkingPaid: d.hasParking ? d.parkingPaid : false,
      rentAmount: d.rentAmount,
      currency: d.currency,
      billingCycle: d.billingCycle,
      securityDeposit: d.securityDeposit,
      oneTimeFee: d.oneTimeFee,
      isNegotiable: d.isNegotiable,
      availableFor: JSON.stringify(d.availableFor),
      amenities: JSON.stringify(d.amenities),
      restrictions: JSON.stringify(d.restrictions),
      images: JSON.stringify(images),
      videoUrl: d.videoUrl || null,
      address: d.address,
      locality: d.locality,
      city: d.city,
      state: d.state || null,
      country: d.country,
      postalCode: d.postalCode || null,
      latitude: d.latitude ?? null,
      longitude: d.longitude ?? null,
      hideExactAddress: d.hideExactAddress,
      status: d.status,
      additionalCosts: {
        create: (d.additionalCosts ?? []).map((c) => ({
          name: c.name,
          billingMode: c.billingMode,
          amount: c.billingMode === "INCLUDED" || c.billingMode === "ACTUAL" ? null : (c.amount ?? 0),
          currency: c.currency || d.currency,
          unitLabel: c.unitLabel || null,
          notes: c.notes || null,
        })),
      },
    },
    include: { additionalCosts: true },
  });

  const diff = computePropertyDiff(existing, updated);
  await recordPropertyChange({
    propertyId: id,
    ownerId: existing.ownerId,
    changedById: user.id,
    changedByName: user.name,
    changedByRole: user.role,
    action: "UPDATED",
    changes: diff,
  });

  return apiSuccess({ property: serializeProperty(updated), changesLogged: diff.length });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);

  const { id } = await context.params;
  const existing = await prisma.property.findUnique({
    where: { id },
    include: { additionalCosts: true },
  });
  if (!existing) return apiError("NOT_FOUND", "Property not found.", 404);
  if (existing.ownerId !== user.id && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Only the owner can delete this property.", 403);
  }

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "PROPERTY_DELETED",
      entityType: "Property",
      entityId: id,
      details: `${existing.title} (${existing.city}, ${existing.currency} ${existing.rentAmount}, ${existing.areaSqft} sqft)`,
    },
  });

  await prisma.property.delete({ where: { id } });
  return apiSuccess({ deleted: true });
}
