import { NextRequest } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import { apiError, apiSuccess } from "@/lib/api-server";
import { getActiveUserFromRequest } from "@/lib/auth";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
]);
const MAX_SIZE_BYTES = 12 * 1024 * 1024; // 12 MB raw input max before WebP compression
const MAX_DIMENSION = 1600;
const WEBP_QUALITY = 80;

export async function POST(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Only owners or admins can upload property images.", 403);
  }

  try {
    const formData = await req.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return apiError("NO_FILES", "Please select at least one image file.", 400);
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const uploadedUrls: string[] = [];
    let totalInputBytes = 0;
    let totalOutputBytes = 0;

    for (const file of files.slice(0, 12)) {
      if (!ALLOWED_TYPES.has(file.type)) {
        return apiError(
          "INVALID_FILE_TYPE",
          "Supported image formats: JPG, PNG, WebP, AVIF, HEIC.",
          400
        );
      }
      if (file.size > MAX_SIZE_BYTES) {
        return apiError("FILE_TOO_LARGE", "Each image must be 12 MB or smaller before compression.", 400);
      }

      const rawBuffer = Buffer.from(await file.arrayBuffer());
      totalInputBytes += rawBuffer.byteLength;

      // Always convert & compress to WebP, auto-orient, strip EXIF/GPS metadata, and cap dimensions.
      const webpBuffer = await sharp(rawBuffer)
        .rotate()
        .resize({
          width: MAX_DIMENSION,
          height: MAX_DIMENSION,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: WEBP_QUALITY, effort: 4 })
        .toBuffer();

      totalOutputBytes += webpBuffer.byteLength;

      const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.webp`;
      await writeFile(path.join(uploadDir, fileName), webpBuffer);
      uploadedUrls.push(`/uploads/${fileName}`);
    }

    const savedPercent =
      totalInputBytes > 0
        ? Math.max(0, Math.round(((totalInputBytes - totalOutputBytes) / totalInputBytes) * 100))
        : 0;

    return apiSuccess(
      {
        urls: uploadedUrls,
        format: "webp",
        originalBytes: totalInputBytes,
        compressedBytes: totalOutputBytes,
        savedPercent,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Upload error:", err);
    return apiError("UPLOAD_FAILED", "Failed to process and upload images.", 500);
  }
}
