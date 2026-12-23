import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { adminAccountUpdateSchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const { id } = await context.params;
  if (id === user.id) {
    return apiError("SELF_ACTION", "You cannot suspend your own admin account.", 400);
  }

  const body = await readApiBody(req);
  const parsed = adminAccountUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid update", 400);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.isVerified !== undefined ? { isVerified: parsed.data.isVerified } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      isVerified: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "ADMIN_ACCOUNT_UPDATED",
      entityType: "User",
      entityId: id,
      details: JSON.stringify(parsed.data),
    },
  });

  return apiSuccess({ account: updated });
}
