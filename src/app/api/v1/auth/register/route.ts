import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import {
  buildSessionCookieOptions,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp, isBotHoneypotTriggered } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, { limit: 8, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Too many signup attempts. Please wait ${rl.retryAfterSec}s and try again.`,
        429,
        undefined,
        { "Retry-After": String(rl.retryAfterSec) }
      );
    }

    const body = await readApiBody(req);
    if (isBotHoneypotTriggered(body)) {
      return apiError("BOT_DETECTED", "Request rejected.", 400);
    }
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input", 400, parsed.error.flatten());
    }

    const { name, email, password, phone, role } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return apiError("EMAIL_EXISTS", "An account with this email already exists.", 409);
    }

    // Only password is hashed in database; all other fields stay readable.
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        phone: phone || null,
        role,
        status: "ACTIVE",
        isVerified: false,
      },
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

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "USER" | "OWNER" | "ADMIN",
      isVerified: user.isVerified,
    });

    const res = await apiSuccess({ user, accessToken: token }, { status: 201 });
    res.cookies.set(buildSessionCookieOptions().name, token, buildSessionCookieOptions());
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return apiError("SERVER_ERROR", "Unable to create account right now.", 500);
  }
}
