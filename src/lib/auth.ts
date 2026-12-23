import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "rr_session";
export type UserRole = "USER" | "OWNER" | "ADMIN";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  isVerified: boolean;
}

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "rental-rooms-dev-jwt-secret-change-in-production-min-32-chars";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function getSessionTtlSeconds(role?: UserRole): number {
  return role === "ADMIN" ? 60 * 60 : 60 * 60 * 24 * 7; // Admin: 1 hour, User/Owner: 7 days
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const expiration = payload.role === "ADMIN" ? "1h" : "7d";
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || !payload.role) return null;
    return {
      sub: String(payload.sub),
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
      role: String(payload.role) as UserRole,
      isVerified: Boolean(payload.isVerified),
    };
  } catch {
    return null;
  }
}

/**
 * Extracts session token from EITHER:
 * - HTTP-only cookie (`rr_session`) for Web
 * - `Authorization: Bearer <token>` header for Future Mobile App
 */
export async function getSessionFromRequest(req: NextRequest): Promise<SessionPayload | null> {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return verifySessionToken(bearer);
  }
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!cookieToken) return null;
  return verifySessionToken(cookieToken);
}

/**
 * For Next.js Server Components & Layouts.
 */
export async function getServerSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getActiveUserFromRequest(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatarUrl: true,
      role: true,
      status: true,
      isVerified: true,
      language: true,
      currency: true,
      theme: true,
      createdAt: true,
    },
  });

  if (!user || user.status !== "ACTIVE") return null;
  return user;
}

export function buildSessionCookieOptions(role?: UserRole) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: getSessionTtlSeconds(role), // Admin: 1 hour, User/Owner: 7 days
  };
}

/**
 * Verifies a Google Sign-In ID token via Google's official tokeninfo endpoint.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<{
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
} | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return null;

  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, string>;
    if (data.aud !== clientId) return null;
    if (data.email_verified !== "true") return null;
    if (!data.sub || !data.email) return null;

    return {
      googleId: data.sub,
      email: data.email.toLowerCase(),
      name: data.name || data.email.split("@")[0],
      avatarUrl: data.picture || undefined,
    };
  } catch {
    return null;
  }
}
