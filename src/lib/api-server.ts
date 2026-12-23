import { NextRequest, NextResponse } from "next/server";
import {
  decryptPayload,
  encryptPayload,
  isEncryptedEnvelope,
  isEncryptionEnabled,
} from "./crypto";

export interface ApiMeta {
  page?: number;
  limit?: number;
  total?: number;
  max?: number;
  [key: string]: unknown;
}

/**
 * Reads a JSON request body and transparently decrypts it if it is an AES-256-GCM envelope.
 */
export async function readApiBody<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  const raw = await req.json();
  if (isEncryptedEnvelope(raw)) {
    return decryptPayload<T>(raw);
  }
  return raw as T;
}

/**
 * Returns a consistent API success response (AES-256-GCM encrypted when enabled).
 */
export async function apiSuccess<T>(
  data: T,
  options?: { status?: number; meta?: ApiMeta; skipEncryption?: boolean }
): Promise<NextResponse> {
  const body = {
    success: true,
    data,
    ...(options?.meta ? { meta: options.meta } : {}),
  };

  const shouldEncrypt = !options?.skipEncryption && isEncryptionEnabled();
  const payload = shouldEncrypt ? await encryptPayload(body) : body;

  return NextResponse.json(payload, {
    status: options?.status ?? 200,
    headers: {
      "X-Payload-Encrypted": shouldEncrypt ? "aes-256-gcm" : "none",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Returns a consistent API error response (AES-256-GCM encrypted when enabled).
 */
export async function apiError(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
  extraHeaders?: Record<string, string>
): Promise<NextResponse> {
  const body = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  };

  const shouldEncrypt = isEncryptionEnabled();
  const payload = shouldEncrypt ? await encryptPayload(body) : body;

  return NextResponse.json(payload, {
    status,
    headers: {
      "X-Payload-Encrypted": shouldEncrypt ? "aes-256-gcm" : "none",
      "Cache-Control": "no-store",
      ...(extraHeaders ?? {}),
    },
  });
}
