import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { safeJsonParse } from "@/lib/property-utils";
import { FieldChange } from "@/lib/property-log";

/**
 * Admin-only endpoint to inspect full before/after property edit history.
 * Useful whenever a user reports an owner for changing rent, area, rules, etc.
 */
export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const propertyId = req.nextUrl.searchParams.get("propertyId") || undefined;
  const ownerId = req.nextUrl.searchParams.get("ownerId") || undefined;

  const rows = await prisma.propertyChangeLog.findMany({
    where: {
      ...(propertyId ? { propertyId } : {}),
      ...(ownerId ? { ownerId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      property: {
        select: { id: true, title: true, city: true, locality: true, status: true },
      },
    },
  });

  const items = rows.map((row) => ({
    id: row.id,
    propertyId: row.propertyId,
    property: row.property,
    ownerId: row.ownerId,
    changedById: row.changedById,
    changedByName: row.changedByName,
    changedByRole: row.changedByRole,
    action: row.action,
    summary: row.summary,
    changes: safeJsonParse<FieldChange[]>(row.changes, []),
    createdAt: row.createdAt,
  }));

  return apiSuccess({ items });
}
