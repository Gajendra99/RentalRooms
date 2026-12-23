import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const [
    totalUsers,
    totalOwners,
    totalProperties,
    activeProperties,
    pendingProperties,
    inactiveProperties,
    featuredProperties,
    totalInquiries,
    openReports,
    recentLogs,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "USER" } }),
    prisma.user.count({ where: { role: "OWNER" } }),
    prisma.property.count(),
    prisma.property.count({ where: { status: "ACTIVE" } }),
    prisma.property.count({ where: { status: "PENDING" } }),
    prisma.property.count({
      where: { status: { in: ["RENTED", "SOLD_OUT", "DISABLED", "PAUSED"] } },
    }),
    prisma.property.count({ where: { isFeatured: true } }),
    prisma.inquiry.count(),
    prisma.listingReport.count({ where: { status: "OPEN" } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { actor: { select: { name: true, role: true } } },
    }),
  ]);

  return apiSuccess({
    stats: {
      totalUsers,
      totalOwners,
      totalProperties,
      activeProperties,
      pendingProperties,
      inactiveProperties,
      featuredProperties,
      totalInquiries,
      openReports,
    },
    recentLogs,
  });
}
