import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { isPropertyInactive } from "@/lib/property-utils";
import { inquirySchema } from "@/lib/validators";
import { checkRateLimit, getClientIp, isBotHoneypotTriggered } from "@/lib/rate-limit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to contact the owner.", 401);
  }

  const rl = checkRateLimit(`inquiry:${user.id}:${getClientIp(req)}`, {
    limit: 12,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      `Too many inquiries sent. Please wait ${rl.retryAfterSec}s before sending another.`,
      429,
      undefined,
      { "Retry-After": String(rl.retryAfterSec) }
    );
  }

  const { id } = await context.params;
  const property = await prisma.property.findUnique({ where: { id } });
  if (!property) {
    return apiError("NOT_FOUND", "Property not found.", 404);
  }

  if (isPropertyInactive(property.status)) {
    return apiError(
      "PROPERTY_INACTIVE",
      "This property is inactive or already rented out, so inquiries are disabled.",
      400
    );
  }

  if (property.ownerId === user.id) {
    return apiError("SELF_INQUIRY", "You cannot send an inquiry to your own property.", 400);
  }

  const body = await readApiBody(req);
  if (isBotHoneypotTriggered(body)) {
    return apiError("BOT_DETECTED", "Request rejected.", 400);
  }
  const parsed = inquirySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid inquiry", 400);
  }

  const inquiry = await prisma.inquiry.create({
    data: {
      propertyId: property.id,
      userId: user.id,
      ownerId: property.ownerId,
      message: parsed.data.message,
      moveInDate: parsed.data.moveInDate ? new Date(parsed.data.moveInDate) : null,
      preferredVisitDate: parsed.data.preferredVisitDate
        ? new Date(parsed.data.preferredVisitDate)
        : null,
      occupants: parsed.data.occupants,
      contactPhone: parsed.data.contactPhone || user.phone || null,
      status: "NEW",
    },
  });

  return apiSuccess({ inquiry }, { status: 201 });
}
