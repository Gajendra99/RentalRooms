import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const role = req.nextUrl.searchParams.get("role"); // USER | OWNER | null (both)
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();

  const rows = await prisma.user.findMany({
    where: role ? { role } : { role: { in: ["USER", "OWNER"] } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      status: true,
      isVerified: true,
      language: true,
      currency: true,
      createdAt: true,
      _count: {
        select: {
          properties: true,
          wishlistItems: true,
          sentInquiries: true,
          receivedInquiries: true,
        },
      },
    },
  });

  const filtered = q
    ? rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          (r.phone ?? "").toLowerCase().includes(q)
      )
    : rows;

  return apiSuccess({ items: filtered });
}
