import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { serializeProperty } from "@/lib/property-utils";
import { recordPropertyChange } from "@/lib/property-log";
import { propertySchema } from "@/lib/validators";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Owner access required.", 403);
  }

  const rows = await prisma.property.findMany({
    where: user.role === "ADMIN" ? {} : { ownerId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      additionalCosts: true,
      _count: { select: { wishlistItems: true, inquiries: true } },
    },
  });

  const items = rows.map((row) => ({
    ...serializeProperty(row),
    wishlistCount: row._count.wishlistItems,
    inquiryCount: row._count.inquiries,
  }));

  return apiSuccess({ items });
}

export async function POST(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Only property owners can create listings.", 403);
  }

  const body = await readApiBody(req);
  const parsed = propertySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Please check all required property fields.",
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

  const created = await prisma.property.create({
    data: {
      ownerId: user.id,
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

  await recordPropertyChange({
    propertyId: created.id,
    ownerId: created.ownerId,
    changedById: user.id,
    changedByName: user.name,
    changedByRole: user.role,
    action: "CREATED",
    summary: `Created listing (${created.propertyType}, ${created.areaSqft} sqft, ${created.currency} ${created.rentAmount})`,
    changes: [
      { field: "rentAmount", label: "Rent Amount", oldValue: null, newValue: `${created.currency} ${created.rentAmount}` },
      { field: "areaSqft", label: "Area (sq ft)", oldValue: null, newValue: created.areaSqft },
      { field: "status", label: "Status", oldValue: null, newValue: created.status },
    ],
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "PROPERTY_CREATED",
      entityType: "Property",
      entityId: created.id,
      details: `${created.title} (${created.status})`,
    },
  });

  return apiSuccess({ property: serializeProperty(created) }, { status: 201 });
}
