import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import {
  buildSessionCookieOptions,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp, isBotHoneypotTriggered } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, { limit: 10, windowMs: 15 * 60 * 1000 });
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        `Too many login attempts. Please wait ${rl.retryAfterSec}s and try again.`,
        429,
        undefined,
        { "Retry-After": String(rl.retryAfterSec) }
      );
    }

    const body = await readApiBody(req);
    if (isBotHoneypotTriggered(body)) {
      return apiError("BOT_DETECTED", "Request rejected.", 400);
    }
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid credentials", 400);
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      return apiError("INVALID_CREDENTIALS", "Incorrect email or password.", 401);
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return apiError("INVALID_CREDENTIALS", "Incorrect email or password.", 401);
    }

    if (user.role !== "ADMIN") {
      return apiError(
        "GOOGLE_LOGIN_REQUIRED",
        "Users and property owners must sign in with Google.",
        403
      );
    }

    if (user.status !== "ACTIVE") {
      return apiError("ACCOUNT_SUSPENDED", "Your account is suspended. Please contact support.", 403);
    }

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "USER" | "OWNER" | "ADMIN",
      isVerified: user.isVerified,
    });

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isVerified: user.isVerified,
      language: user.language,
      currency: user.currency,
      theme: user.theme,
      avatarUrl: user.avatarUrl,
    };

    const cookieOpts = buildSessionCookieOptions("ADMIN");
    const res = await apiSuccess({ user: safeUser, accessToken: token, expiresInSeconds: cookieOpts.maxAge });
    res.cookies.set(cookieOpts.name, token, cookieOpts);
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return apiError("SERVER_ERROR", "Unable to sign in right now.", 500);
  }
}
