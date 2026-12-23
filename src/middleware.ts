import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "rr_session";

function base64UrlToUint8Array(input: string): Uint8Array {
  const pad = "=".repeat((4 - (input.length % 4)) % 4);
  const base64 = (input + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

/**
 * Edge-safe HS256 JWT role reader using Web Crypto API (zero Node.js API warnings).
 */
async function readRole(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;

    const secret =
      process.env.JWT_SECRET ||
      "rental-rooms-dev-jwt-secret-change-in-production-min-32-chars";
    const keyBytes = new TextEncoder().encode(secret);
    const key = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const sigBytes = base64UrlToUint8Array(sigB64);
    const sigBuf = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuf).set(sigBytes);

    const valid = await crypto.subtle.verify("HMAC", key, sigBuf, data);
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(payloadB64));
    const payload = JSON.parse(payloadJson) as { role?: string; exp?: number };
    if (payload.exp && Date.now() >= payload.exp * 1000) return null;
    return payload.role ?? null;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const role = await readRole(req);

  // Strict privacy gate: without login, NO ONE can access any property detail page
  if (pathname.startsWith("/properties/")) {
    if (!role) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // User portal requires login
  if (pathname.startsWith("/user")) {
    if (!role) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Owner portal requires OWNER or ADMIN role
  if (pathname.startsWith("/owner")) {
    if (!role) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (role !== "OWNER" && role !== "ADMIN") {
      return NextResponse.redirect(new URL("/search", req.url));
    }
    return NextResponse.next();
  }

  // Admin portal requires ADMIN role (except /admin/login)
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!role) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    if (role !== "ADMIN") {
      return NextResponse.redirect(new URL("/", req.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/properties/:path*", "/user/:path*", "/owner/:path*", "/admin/:path*"],
};
