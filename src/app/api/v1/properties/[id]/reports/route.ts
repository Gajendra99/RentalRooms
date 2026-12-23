import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { reportSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to report a listing.", 401);
  }

  const rl = checkRateLimit(`report:${user.id}:${getClientIp(req)}`, {
    limit: 6,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      `Too many reports submitted. Please try again in ${rl.retryAfterSec}s.`,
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

  const body = await readApiBody(req);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid report", 400);
  }

  const report = await prisma.listingReport.create({
    data: {
      propertyId: property.id,
      reporterId: user.id,
      reason: parsed.data.reason,
      details: parsed.data.details || null,
      status: "OPEN",
    },
  });

  return apiSuccess({ report }, { status: 201 });
}
