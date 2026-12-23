import crypto from "crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, apiSuccess, readApiBody } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";
import { adminAccountUpdateSchema } from "@/lib/validators";
import { PropertyImage, safeJsonParse } from "@/lib/property-utils";

async function tryDeleteCloudinaryImages(imageUrls: string[]) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret || imageUrls.length === 0) return;

  for (const url of imageUrls) {
    if (!url.includes("res.cloudinary.com/")) continue;
    try {
      // Extract public_id from .../upload/(v123/)?folder/name.ext
      const match = url.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
      if (!match?.[1]) continue;
      const publicId = match[1];
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = crypto
        .createHash("sha1")
        .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");

      const form = new FormData();
      form.append("public_id", publicId);
      form.append("api_key", apiKey);
      form.append("timestamp", String(timestamp));
      form.append("signature", signature);

      await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`,
        { method: "POST", body: form }
      );
    } catch {
      // Best-effort cleanup — never block DB account deletion
    }
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const { id } = await context.params;
  if (id === user.id) {
    return apiError("SELF_ACTION", "You cannot suspend your own admin account.", 400);
  }

  const body = await readApiBody(req);
  const parsed = adminAccountUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid update", 400);
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.isVerified !== undefined ? { isVerified: parsed.data.isVerified } : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      isVerified: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "ADMIN_ACCOUNT_UPDATED",
      entityType: "User",
      entityId: id,
      details: JSON.stringify(parsed.data),
    },
  });

  return apiSuccess({ account: updated });
}

/**
 * Permanently deletes a User or Owner AND everything tied to their ID:
 * properties, additional costs, change logs, wishlists, inquiries, reports, and Cloudinary photos.
 */
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getActiveUserFromRequest(req);
  if (!admin) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (admin.role !== "ADMIN") return apiError("FORBIDDEN", "Admin access required.", 403);

  const { id } = await context.params;
  if (id === admin.id) {
    return apiError("SELF_DELETE", "You cannot delete your own admin account.", 400);
  }

  const target = await prisma.user.findUnique({
    where: { id },
    include: {
      properties: { select: { id: true, images: true } },
      _count: {
        select: {
          properties: true,
          wishlistItems: true,
          sentInquiries: true,
          receivedInquiries: true,
          reports: true,
        },
      },
    },
  });

  if (!target) {
    return apiError("NOT_FOUND", "Account not found.", 404);
  }

  if (target.role === "ADMIN") {
    return apiError("FORBIDDEN", "Admin accounts cannot be deleted here.", 403);
  }

  // Gather Cloudinary image URLs owned by this user before cascading deletion
  const imageUrls: string[] = [];
  for (const prop of target.properties) {
    const imgs = safeJsonParse<PropertyImage[]>(prop.images, []);
    for (const img of imgs) {
      if (img?.url) imageUrls.push(img.url);
    }
  }

  await prisma.$transaction(async (tx) => {
    // Also remove any PropertyChangeLog rows authored by or belonging to this user
    await tx.propertyChangeLog.deleteMany({
      where: {
        OR: [{ ownerId: id }, { changedById: id }],
      },
    });

    // Cascade deletes properties (+ additionalCosts, changeLogs, wishlists, inquiries, reports),
    // user's wishlistItems, sentInquiries, receivedInquiries, and reports
    await tx.user.delete({ where: { id } });

    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: "ADMIN_ACCOUNT_DELETED",
        entityType: "User",
        entityId: id,
        details: JSON.stringify({
          name: target.name,
          email: target.email,
          role: target.role,
          deletedCounts: target._count,
        }),
      },
    });
  });

  // Best-effort cleanup of uploaded photos in Cloudinary
  await tryDeleteCloudinaryImages(imageUrls);

  return apiSuccess({
    deleted: true,
    deletedCounts: target._count,
  });
}
