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
const CLOUDINARY_FOLDER = "rantelrooms";

async function uploadWebpToCloudinary(
  webpBuffer: Buffer,
  publicId: string
): Promise<string> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are incomplete.");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary signature: SHA-1 of alphabetically sorted params + apiSecret
  const paramsToSign = `folder=${CLOUDINARY_FOLDER}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(webpBuffer)], { type: "image/webp" }),
    `${publicId}.webp`
  );
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", CLOUDINARY_FOLDER);
  form.append("public_id", publicId);
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body: form }
  );

  const json = (await res.json().catch(() => null)) as {
    secure_url?: string;
    error?: { message?: string };
  } | null;

  if (!res.ok || !json?.secure_url) {
    throw new Error(json?.error?.message || "Cloudinary upload failed.");
  }

  return json.secure_url;
}

export async function POST(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return apiError("UNAUTHORIZED", "Please sign in.", 401);
  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    return apiError("FORBIDDEN", "Only owners or admins can upload property images.", 403);
  }

  const useCloudinary = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );

  try {
    const formData = await req.formData();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return apiError("NO_FILES", "Please select at least one image file.", 400);
    }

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

      const publicId = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;

      if (useCloudinary) {
        const secureUrl = await uploadWebpToCloudinary(webpBuffer, publicId);
        uploadedUrls.push(secureUrl);
      } else {
        // Local dev fallback when CLOUDINARY_CLOUD_NAME is not yet configured
        if (process.env.VERCEL) {
          return apiError(
            "STORAGE_NOT_CONFIGURED",
            "Please add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Vercel environment variables.",
            500
          );
        }
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        await writeFile(path.join(uploadDir, `${publicId}.webp`), webpBuffer);
        uploadedUrls.push(`/uploads/${publicId}.webp`);
      }
    }

    const savedPercent =
      totalInputBytes > 0
        ? Math.max(0, Math.round(((totalInputBytes - totalOutputBytes) / totalInputBytes) * 100))
        : 0;

    return apiSuccess(
      {
        urls: uploadedUrls,
        storage: useCloudinary ? "cloudinary" : "local",
        format: "webp",
        originalBytes: totalInputBytes,
        compressedBytes: totalOutputBytes,
        savedPercent,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Upload error:", err);
    return apiError(
      "UPLOAD_FAILED",
      (err as Error).message || "Failed to process and upload images.",
      500
    );
  }
}
