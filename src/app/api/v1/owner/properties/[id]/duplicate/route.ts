import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { serializeProperty } from "@/lib/property-utils";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);

  const { id } = await context.params;
  const src = await prisma.property.findUnique({
    where: { id },
    include: { additionalCosts: true },
  });
  if (!src) return apiError("NOT_FOUND", "Property not found.", 404);
  if (src.ownerId !== user.id && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Access denied.", 403);
  }

  const copy = await prisma.property.create({
    data: {
      ownerId: user.id,
      title: `${src.title} (Copy)`,
      description: src.description,
      propertyType: src.propertyType,
      areaSqft: src.areaSqft,
      furnishing: src.furnishing,
      floorNumber: src.floorNumber,
      totalFloors: src.totalFloors,
      hasLift: src.hasLift,
      maxOccupants: src.maxOccupants,
      availableFrom: src.availableFrom,
      minStayMonths: src.minStayMonths,
      noticePeriodDays: src.noticePeriodDays,
      bathroomType: src.bathroomType,
      kitchenType: src.kitchenType,
      hasSharedArea: src.hasSharedArea,
      sharedAreaDetails: src.sharedAreaDetails,
      hasParking: src.hasParking,
      parkingType: src.parkingType,
      parkingCover: src.parkingCover,
      parkingSpots: src.parkingSpots,
      parkingPaid: src.parkingPaid,
      rentAmount: src.rentAmount,
      currency: src.currency,
      billingCycle: src.billingCycle,
      securityDeposit: src.securityDeposit,
      oneTimeFee: src.oneTimeFee,
      isNegotiable: src.isNegotiable,
      availableFor: src.availableFor,
      amenities: src.amenities,
      restrictions: src.restrictions,
      images: src.images,
      videoUrl: src.videoUrl,
      address: src.address,
      locality: src.locality,
      city: src.city,
      state: src.state,
      country: src.country,
      postalCode: src.postalCode,
      latitude: src.latitude,
      longitude: src.longitude,
      hideExactAddress: src.hideExactAddress,
      status: "DRAFT",
      additionalCosts: {
        create: src.additionalCosts.map((c) => ({
          name: c.name,
          billingMode: c.billingMode,
          amount: c.amount,
          currency: c.currency,
          unitLabel: c.unitLabel,
          notes: c.notes,
        })),
      },
    },
    include: { additionalCosts: true },
  });

  return apiSuccess({ property: serializeProperty(copy) }, { status: 201 });
}
