import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to view inquiries.", 401);
  }

  const scope = req.nextUrl.searchParams.get("scope");

  const where =
    user.role === "ADMIN" && scope === "all"
      ? {}
      : user.role === "OWNER" && scope !== "sent"
        ? { ownerId: user.id }
        : { userId: user.id };

  const items = await prisma.inquiry.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      property: {
        select: { id: true, title: true, city: true, locality: true, rentAmount: true, currency: true, status: true },
      },
      user: { select: { id: true, name: true, email: true, phone: true } },
      owner: { select: { id: true, name: true, email: true, phone: true, isVerified: true } },
    },
  });

  return apiSuccess({ items });
}
