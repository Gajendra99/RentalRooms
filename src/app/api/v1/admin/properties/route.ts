import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { serializeProperty } from "@/lib/property-utils";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const status = req.nextUrl.searchParams.get("status") || "";

  const rows = await prisma.property.findMany({
    where: status ? { status } : {},
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    include: {
      additionalCosts: true,
      owner: { select: { id: true, name: true, email: true, isVerified: true } },
      _count: { select: { wishlistItems: true, inquiries: true, reports: true } },
    },
  });

  const items = rows.map((row) => ({
    ...serializeProperty(row),
    wishlistCount: row._count.wishlistItems,
    inquiryCount: row._count.inquiries,
    reportCount: row._count.reports,
  }));

  return apiSuccess({ items });
}
