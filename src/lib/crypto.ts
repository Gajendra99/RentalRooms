/**
 * Application-layer AES-256-GCM payload & response encryption.
 * Works identically on Browser (Web Crypto API) and Node.js 20+ / Edge.
 *
 * IMPORTANT SECURITY NOTE:
 * - Only passwords are hashed inside the database (bcrypt). Regular property/user data
 *   stays readable inside the database so search/filtering remains fast and accurate.
 * - API request payloads and JSON responses are encrypted on the wire into:
 *   { encrypted: true, v: 1, iv: "<base64>", data: "<base64>" }
 * - Always run HTTPS/TLS in production. For maximum security on public clients,
 *   pair TLS 1.3 with per-session key exchange (ECDH) for mobile apps & web.
 */

export interface EncryptedEnvelope {
  encrypted: true;
  v: 1;
  iv: string;
  data: string;
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return (
    obj.encrypted === true &&
    obj.v === 1 &&
    typeof obj.iv === "string" &&
    typeof obj.data === "string"
  );
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length !== 64 || !/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error("API_PAYLOAD_ENCRYPTION_KEY must be a 64-character hex string (32 bytes).");
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getEncryptionKeyHex(): string {
  const isServer = typeof window === "undefined";
  const key = isServer
    ? process.env.API_PAYLOAD_ENCRYPTION_KEY || process.env.NEXT_PUBLIC_API_PAYLOAD_ENCRYPTION_KEY
    : process.env.NEXT_PUBLIC_API_PAYLOAD_ENCRYPTION_KEY;
  return key || "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
}

export function isEncryptionEnabled(): boolean {
  const isServer = typeof window === "undefined";
  const flag = isServer
    ? process.env.API_ENCRYPTION_ENABLED ?? process.env.NEXT_PUBLIC_API_ENCRYPTION_ENABLED ?? "true"
    : process.env.NEXT_PUBLIC_API_ENCRYPTION_ENABLED ?? "true";
  return flag.toLowerCase() !== "false";
}

async function importAesKey(usage: KeyUsage[]): Promise<CryptoKey> {
  const keyBytes = hexToBytes(getEncryptionKeyHex());
  const buf = new ArrayBuffer(keyBytes.byteLength);
  new Uint8Array(buf).set(keyBytes);
  return globalThis.crypto.subtle.importKey(
    "raw",
    buf,
    { name: "AES-GCM" },
    false,
    usage
  );
}

export async function encryptPayload<T>(payload: T): Promise<EncryptedEnvelope> {
  const key = await importAesKey(["encrypt"]);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const ivBuf = new ArrayBuffer(iv.byteLength);
  new Uint8Array(ivBuf).set(iv);
  const encryptedBuf = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: ivBuf },
    key,
    encoded
  );
  return {
    encrypted: true,
    v: 1,
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(encryptedBuf)),
  };
}

export async function decryptPayload<T = unknown>(envelope: EncryptedEnvelope): Promise<T> {
  const key = await importAesKey(["decrypt"]);
  const ivBytes = base64ToBytes(envelope.iv);
  const dataBytes = base64ToBytes(envelope.data);
  const ivBuf = new ArrayBuffer(ivBytes.byteLength);
  new Uint8Array(ivBuf).set(ivBytes);
  const dataBuf = new ArrayBuffer(dataBytes.byteLength);
  new Uint8Array(dataBuf).set(dataBytes);
  const decryptedBuf = await globalThis.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: ivBuf },
    key,
    dataBuf
  );
  const jsonText = new TextDecoder().decode(decryptedBuf);
  return JSON.parse(jsonText) as T;
}
