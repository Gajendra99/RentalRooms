import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { z } from "zod";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const items = await prisma.listingReport.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      property: { select: { id: true, title: true, city: true, status: true } },
      reporter: { select: { id: true, name: true, email: true } },
    },
  });

  return apiSuccess({ items });
}

const resolveSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["OPEN", "RESOLVED", "DISMISSED"]),
  adminNotes: z.string().max(500).optional(),
});

export async function PATCH(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const body = await readApiBody(req);
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid payload", 400);
  }

  const updated = await prisma.listingReport.update({
    where: { id: parsed.data.id },
    data: {
      status: parsed.data.status,
      adminNotes: parsed.data.adminNotes ?? null,
    },
  });

  return apiSuccess({ report: updated });
}
