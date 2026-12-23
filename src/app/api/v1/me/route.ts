import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest, SESSION_COOKIE_NAME } from "@/lib/auth";
import { updateProfileSchema } from "@/lib/validators";
import { WISHLIST_MAX_LIMIT } from "@/lib/property-utils";

export async function GET(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to continue.", 401);
  }

  const wishlistCount = await prisma.wishlistItem.count({
    where: { userId: user.id },
  });

  return apiSuccess({
    user,
    wishlistCount,
    wishlistMax: WISHLIST_MAX_LIMIT,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to continue.", 401);
  }

  const body = await readApiBody(req);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid profile update", 400);
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      ...(parsed.data.name ? { name: parsed.data.name } : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone || null } : {}),
      ...(parsed.data.language ? { language: parsed.data.language } : {}),
      ...(parsed.data.currency ? { currency: parsed.data.currency } : {}),
      ...(parsed.data.theme ? { theme: parsed.data.theme } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatarUrl: true,
      role: true,
      isVerified: true,
      language: true,
      currency: true,
      theme: true,
    },
  });

  return apiSuccess({ user: updated });
}

export async function DELETE(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) {
    return apiError("UNAUTHORIZED", "Please sign in to continue.", 401);
  }
  if (user.role === "ADMIN") {
    return apiError("FORBIDDEN", "Admin accounts cannot be deleted from profile.", 403);
  }

  await prisma.user.delete({ where: { id: user.id } });
  const res = await apiSuccess({ deleted: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
