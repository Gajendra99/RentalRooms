import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { inquiryReplySchema } from "@/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to continue.", 401);
  }

  const { id } = await context.params;
  const existing = await prisma.inquiry.findUnique({ where: { id } });
  if (!existing) {
    return apiError("NOT_FOUND", "Inquiry not found.", 404);
  }

  if (existing.ownerId !== user.id && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Only the property owner can update this inquiry.", 403);
  }

  const body = await readApiBody(req);
  const parsed = inquiryReplySchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid reply", 400);
  }

  const updated = await prisma.inquiry.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ownerReply: parsed.data.ownerReply || existing.ownerReply,
    },
  });

  return apiSuccess({ inquiry: updated });
}
