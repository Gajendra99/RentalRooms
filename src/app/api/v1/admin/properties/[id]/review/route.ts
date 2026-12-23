import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { adminReviewSchema } from "@/lib/validators";
import { computePropertyDiff, recordPropertyChange } from "@/lib/property-log";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const { id } = await context.params;
  const existing = await prisma.property.findUnique({ where: { id } });
  if (!existing) return apiError("NOT_FOUND", "Property not found.", 404);
  const body = await readApiBody(req);
  const parsed = adminReviewSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid review payload", 400);
  }

  const d = parsed.data;
  const featuredUntil =
    d.isFeatured && d.featuredDays && d.featuredDays > 0
      ? new Date(Date.now() + d.featuredDays * 24 * 60 * 60 * 1000)
      : d.isFeatured === false
        ? null
        : undefined;

  const updated = await prisma.property.update({
    where: { id },
    data: {
      ...(d.status ? { status: d.status } : {}),
      ...(d.rejectionReason !== undefined ? { rejectionReason: d.rejectionReason || null } : {}),
      ...(d.isFeatured !== undefined ? { isFeatured: d.isFeatured } : {}),
      ...(featuredUntil !== undefined ? { featuredUntil } : {}),
      ...(d.featuredPlan !== undefined ? { featuredPlan: d.featuredPlan || null } : {}),
      ...(d.status === "DISABLED" ? { disabledAt: new Date(), disabledReason: d.rejectionReason || "Disabled by Admin" } : {}),
      ...(d.status === "ACTIVE" ? { disabledAt: null, disabledReason: null } : {}),
    },
  });

  const diff = computePropertyDiff(existing, updated);
  await recordPropertyChange({
    propertyId: id,
    ownerId: existing.ownerId,
    changedById: user.id,
    changedByName: user.name,
    changedByRole: user.role,
    action: "ADMIN_REVIEW",
    changes: diff,
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "ADMIN_PROPERTY_REVIEW",
      entityType: "Property",
      entityId: id,
      details: JSON.stringify(d),
    },
  });

  return apiSuccess({ property: updated });
}
