import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";

const pointSchema = z.object({
  clientId: z.string().trim().min(1).max(128).optional(),
  deviceId: z.string().trim().min(1).max(128).optional(),
  deviceLabel: z.string().trim().max(120).optional().nullable(),
  latitude: z.coerce.number().finite().min(-90).max(90),
  longitude: z.coerce.number().finite().min(-180).max(180),
  accuracy: z.coerce.number().finite().min(0).max(100000).optional().nullable(),
  altitude: z.coerce.number().finite().min(-1000).max(100000).optional().nullable(),
  speed: z.coerce.number().finite().min(0).max(1000).optional().nullable(),
  provider: z.string().trim().max(40).optional().nullable(),
  batteryPct: z.coerce.number().int().min(0).max(100).optional().nullable(),
  source: z.enum(["LIVE", "OFFLINE_SYNC"]).optional(),
  notes: z.string().trim().max(240).optional().nullable(),
  recordedAt: z.union([z.string(), z.number()]).optional(),
});

const batchSchema = z.object({
  deviceId: z.string().trim().min(1).max(128).optional(),
  deviceLabel: z.string().trim().max(120).optional().nullable(),
  points: z.array(pointSchema).min(1).max(500),
});

function plainError(code: string, message: string, status: number) {
  return NextResponse.json(
    { success: false, error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function authorizeIngest(req: NextRequest): Promise<{ ok: true; fallbackDeviceId?: string } | { ok: false }> {
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerKey = req.headers.get("x-device-key")?.trim() || "";
  const candidate = bearer || headerKey;

  const configuredToken = process.env.LOCATION_DEVICE_TOKEN?.trim();
  if (configuredToken && candidate && timingSafeMatch(candidate, configuredToken)) {
    return { ok: true };
  }

  const user = await getActiveUserFromRequest(req);
  if (user) {
    return { ok: true, fallbackDeviceId: user.id };
  }

  return { ok: false };
}

function parseTimestamp(value: string | number | undefined): Date {
  if (value === undefined || value === null || value === "") return new Date();
  if (typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeIngest(req);
    if (!auth.ok) {
      return plainError(
        "UNAUTHORIZED",
        "Provide a valid Bearer token or X-Device-Key header.",
        401
      );
    }

    const raw = await readApiBody<Record<string, unknown>>(req);
    const isBatch = Array.isArray(raw?.points);

    let defaultDeviceId = auth.fallbackDeviceId || "";
    let defaultDeviceLabel: string | null = null;
    let points: z.infer<typeof pointSchema>[] = [];

    if (isBatch) {
      const parsed = batchSchema.safeParse(raw);
      if (!parsed.success) {
        return plainError(
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid batch payload.",
          400
        );
      }
      defaultDeviceId = parsed.data.deviceId || defaultDeviceId;
      defaultDeviceLabel = parsed.data.deviceLabel ?? null;
      points = parsed.data.points;
    } else {
      const parsed = pointSchema.safeParse(raw);
      if (!parsed.success) {
        return plainError(
          "VALIDATION_ERROR",
          parsed.error.issues[0]?.message ?? "Invalid location payload.",
          400
        );
      }
      defaultDeviceId = parsed.data.deviceId || defaultDeviceId;
      defaultDeviceLabel = parsed.data.deviceLabel ?? null;
      points = [parsed.data];
    }

    const rows = points.map((p) => {
      const deviceId = p.deviceId || defaultDeviceId;
      if (!deviceId) {
        throw new Error("MISSING_DEVICE_ID");
      }
      return {
        clientId: p.clientId || crypto.randomUUID(),
        deviceId,
        deviceLabel: p.deviceLabel ?? defaultDeviceLabel ?? null,
        latitude: p.latitude,
        longitude: p.longitude,
        accuracy: p.accuracy ?? null,
        altitude: p.altitude ?? null,
        speed: p.speed ?? null,
        provider: p.provider ?? null,
        batteryPct: p.batteryPct ?? null,
        source: p.source ?? (isBatch ? "OFFLINE_SYNC" : "LIVE"),
        notes: p.notes ?? null,
        recordedAt: parseTimestamp(p.recordedAt),
      };
    });

    const result = await prisma.deviceLocationLog.createMany({
      data: rows,
      skipDuplicates: true,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          received: rows.length,
          saved: result.count,
          duplicatesSkipped: rows.length - result.count,
          acceptedClientIds: rows.map((r) => r.clientId),
          serverTime: new Date().toISOString(),
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof Error && err.message === "MISSING_DEVICE_ID") {
      return plainError("VALIDATION_ERROR", "deviceId is required.", 400);
    }
    console.error("Location ingest error:", err);
    return plainError("SERVER_ERROR", "Unable to save location data.", 500);
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getActiveUserFromRequest(req);
    if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
    if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

    const { searchParams } = new URL(req.url);
    const deviceId = searchParams.get("deviceId")?.trim() || undefined;
    const fromRaw = searchParams.get("from")?.trim() || undefined;
    const toRaw = searchParams.get("to")?.trim() || undefined;
    const limitParam = Number(searchParams.get("limit") || "1000");
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(Math.trunc(limitParam), 1), 5000) : 1000;

    const recordedAtFilter: { gte?: Date; lte?: Date } = {};
    if (fromRaw) {
      const fromDate = new Date(fromRaw);
      if (!Number.isNaN(fromDate.getTime())) recordedAtFilter.gte = fromDate;
    }
    if (toRaw) {
      const toDate = new Date(toRaw);
      if (!Number.isNaN(toDate.getTime())) {
        // Include full end day when user passes YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(toRaw)) {
          toDate.setHours(23, 59, 59, 999);
        }
        recordedAtFilter.lte = toDate;
      }
    }

    const where = {
      ...(deviceId ? { deviceId } : {}),
      ...(Object.keys(recordedAtFilter).length > 0 ? { recordedAt: recordedAtFilter } : {}),
    };

    const [points, groupedDevices] = await Promise.all([
      prisma.deviceLocationLog.findMany({
        where,
        orderBy: { recordedAt: "asc" },
        take: limit,
        select: {
          id: true,
          clientId: true,
          deviceId: true,
          deviceLabel: true,
          latitude: true,
          longitude: true,
          accuracy: true,
          altitude: true,
          speed: true,
          provider: true,
          batteryPct: true,
          source: true,
          notes: true,
          recordedAt: true,
          receivedAt: true,
        },
      }),
      prisma.deviceLocationLog.groupBy({
        by: ["deviceId"],
        _count: { _all: true },
        _max: { recordedAt: true },
      }),
    ]);

    const devices = await Promise.all(
      groupedDevices.map(async (g) => {
        const latest = await prisma.deviceLocationLog.findFirst({
          where: { deviceId: g.deviceId },
          orderBy: { recordedAt: "desc" },
          select: { deviceLabel: true, latitude: true, longitude: true, recordedAt: true },
        });
        return {
          deviceId: g.deviceId,
          deviceLabel: latest?.deviceLabel || g.deviceId,
          count: g._count._all,
          lastRecordedAt: g._max.recordedAt,
          lastLatitude: latest?.latitude ?? null,
          lastLongitude: latest?.longitude ?? null,
        };
      })
    );

    return apiSuccess({
      devices,
      points,
      count: points.length,
    });
  } catch (err) {
    console.error("Location query error:", err);
    return apiError("SERVER_ERROR", "Unable to load location logs.", 500);
  }
}
