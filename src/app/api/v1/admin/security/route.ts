import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import {
  buildSessionCookieOptions,
  getActiveUserFromRequest,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { adminCredentialsUpdateSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

/**
 * Allows the authenticated Admin to change their email and/or password internally.
 * Requires verification of the current password first and re-issues a fresh 1-hour session token.
 */
export async function PATCH(req: NextRequest) {
  const active = await getActiveUserFromRequest(req);
  if (!active) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (active.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const rl = checkRateLimit(`admin-sec:${active.id}:${getClientIp(req)}`, {
    limit: 6,
    windowMs: 15 * 60 * 1000,
  });
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      `Too many attempts. Please wait ${rl.retryAfterSec}s before trying again.`,
      429,
      undefined,
      { "Retry-After": String(rl.retryAfterSec) }
    );
  }

  const body = await readApiBody(req);
  const parsed = adminCredentialsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  const adminRecord = await prisma.user.findUnique({ where: { id: active.id } });
  if (!adminRecord || !adminRecord.passwordHash) {
    return apiError("NOT_FOUND", "Admin record not found.", 404);
  }

  // Strictly verify previous password before allowing any change
  const passwordValid = await verifyPassword(parsed.data.currentPassword, adminRecord.passwordHash);
  if (!passwordValid) {
    return apiError("INVALID_PASSWORD", "Current password is incorrect.", 401);
  }

  const nextEmail = parsed.data.newEmail ? parsed.data.newEmail.toLowerCase() : null;
  if (nextEmail && nextEmail !== adminRecord.email) {
    const taken = await prisma.user.findUnique({ where: { email: nextEmail } });
    if (taken) {
      return apiError("EMAIL_EXISTS", "This email is already in use by another account.", 409);
    }
  }

  const updateData: { email?: string; passwordHash?: string } = {};
  const changedParts: string[] = [];

  if (nextEmail && nextEmail !== adminRecord.email) {
    updateData.email = nextEmail;
    changedParts.push(`email (${adminRecord.email} → ${nextEmail})`);
  }

  if (parsed.data.newPassword) {
    updateData.passwordHash = await hashPassword(parsed.data.newPassword);
    changedParts.push("password");
  }

  if (changedParts.length === 0) {
    return apiError("NO_CHANGES", "No changes detected.", 400);
  }

  const updated = await prisma.user.update({
    where: { id: adminRecord.id },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isVerified: true,
      language: true,
      currency: true,
      theme: true,
      avatarUrl: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: updated.id,
      action: "ADMIN_CREDENTIALS_UPDATED",
      entityType: "User",
      entityId: updated.id,
      details: `Updated: ${changedParts.join(", ")}`,
    },
  });

  // Issue a fresh 1-hour admin token with the updated email
  const token = await signSessionToken({
    sub: updated.id,
    email: updated.email,
    name: updated.name,
    role: "ADMIN",
    isVerified: updated.isVerified,
  });

  const cookieOpts = buildSessionCookieOptions("ADMIN");
  const res = await apiSuccess({
    user: updated,
    accessToken: token,
    expiresInSeconds: cookieOpts.maxAge,
  });
  res.cookies.set(cookieOpts.name, token, cookieOpts);
  return res;
}
