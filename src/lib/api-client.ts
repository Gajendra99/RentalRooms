"use client";

import {
  decryptPayload,
  encryptPayload,
  isEncryptedEnvelope,
  isEncryptionEnabled,
} from "./crypto";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    max?: number;
    [key: string]: unknown;
  };
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

interface FetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipEncryption?: boolean;
  /** Optional GET cache TTL in milliseconds (e.g. 5 * 60 * 1000 for master options). */
  cacheTtlMs?: number;
}

const getCache = new Map<string, { expiresAt: number; value: { data: unknown; meta?: ApiResponse<unknown>["meta"] } }>();

export function invalidateApiCache(urlPrefix?: string) {
  if (!urlPrefix) {
    getCache.clear();
    return;
  }
  for (const key of getCache.keys()) {
    if (key.startsWith(urlPrefix)) getCache.delete(key);
  }
}

let activeRequests = 0;
const listeners = new Set<(count: number) => void>();

function notifyActivity() {
  listeners.forEach((cb) => cb(activeRequests));
}

export function subscribeApiActivity(cb: (count: number) => void): () => void {
  listeners.add(cb);
  cb(activeRequests);
  return () => {
    listeners.delete(cb);
  };
}

/**
 * Unified API client for Web (and reusable pattern for future React Native / Mobile Apps).
 * Automatically encrypts outgoing JSON payloads and decrypts encrypted JSON responses.
 */
export async function apiFetch<T = unknown>(
  url: string,
  options: FetchOptions = {}
): Promise<{ data: T; meta?: ApiResponse<T>["meta"] }> {
  const method = (options.method ?? "GET").toUpperCase();
  const useCache = method === "GET" && (options.cacheTtlMs ?? 0) > 0;

  if (useCache) {
    const cached = getCache.get(url);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value as { data: T; meta?: ApiResponse<T>["meta"] };
    }
  }

  activeRequests += 1;
  notifyActivity();
  try {
    const { body, headers, skipEncryption, cacheTtlMs, ...rest } = options;
    void cacheTtlMs;

    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    const reqHeaders = new Headers(headers);

    if (!isFormData && body !== undefined && !reqHeaders.has("Content-Type")) {
      reqHeaders.set("Content-Type", "application/json");
    }

    let preparedBody: BodyInit | undefined;
    if (isFormData) {
      preparedBody = body;
    } else if (body !== undefined) {
      const shouldEncrypt = !skipEncryption && isEncryptionEnabled();
      const wireObj = shouldEncrypt ? await encryptPayload(body) : body;
      preparedBody = JSON.stringify(wireObj);
      if (shouldEncrypt) {
        reqHeaders.set("X-Payload-Encrypted", "aes-256-gcm");
      }
    }

    const res = await fetch(url, {
      credentials: "include",
      ...rest,
      headers: reqHeaders,
      body: preparedBody,
    });

    const rawJson = await res.json().catch(() => null);
    const parsed: ApiResponse<T> | null = isEncryptedEnvelope(rawJson)
      ? await decryptPayload<ApiResponse<T>>(rawJson)
      : (rawJson as ApiResponse<T> | null);

    if (!res.ok || !parsed?.success) {
      throw new ApiClientError(
        parsed?.error?.code ?? "REQUEST_FAILED",
        parsed?.error?.message ?? "Something went wrong. Please try again.",
        res.status,
        parsed?.error?.details
      );
    }

    const result = { data: parsed.data as T, meta: parsed.meta };
    if (useCache && options.cacheTtlMs) {
      getCache.set(url, {
        expiresAt: Date.now() + options.cacheTtlMs,
        value: result,
      });
    } else if (method !== "GET") {
      // Auto-invalidate cached master options after admin edits
      if (url.includes("/admin/options")) invalidateApiCache("/api/v1/options");
    }

    return result;
  } finally {
    activeRequests = Math.max(0, activeRequests - 1);
    notifyActivity();
  }
}
