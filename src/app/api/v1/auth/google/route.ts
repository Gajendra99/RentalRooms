import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import {
  buildSessionCookieOptions,
  signSessionToken,
  verifyGoogleIdToken,
} from "@/lib/auth";
import { googleAuthSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return apiError(
        "GOOGLE_NOT_CONFIGURED",
        "Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID and NEXT_PUBLIC_GOOGLE_CLIENT_ID to .env.",
        503
      );
    }

    const body = await readApiBody(req);
    const parsed = googleAuthSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid Google token", 400);
    }

    const profile = await verifyGoogleIdToken(parsed.data.idToken);
    if (!profile) {
      return apiError("INVALID_GOOGLE_TOKEN", "Google authentication failed. Please try again.", 401);
    }

    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: profile.googleId }, { email: profile.email }],
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          name: profile.name,
          email: profile.email,
          googleId: profile.googleId,
          avatarUrl: profile.avatarUrl ?? null,
          role: parsed.data.role,
          status: "ACTIVE",
          isVerified: true,
        },
      });
    } else if (!user.googleId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: profile.googleId,
          avatarUrl: user.avatarUrl ?? profile.avatarUrl ?? null,
        },
      });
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

    const res = await apiSuccess({ user: safeUser, accessToken: token });
    res.cookies.set(buildSessionCookieOptions().name, token, buildSessionCookieOptions());
    return res;
  } catch (err) {
    console.error("Google auth error:", err);
    return apiError("SERVER_ERROR", "Unable to sign in with Google.", 500);
  }
}
