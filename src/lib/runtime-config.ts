export interface PublicRuntimeConfig {
  googleClientId: string;
  googleMapsApiKey: string;
  apiEncryptionEnabled: boolean;
  apiPayloadEncryptionKey: string;
}

declare global {
  interface Window {
    __RR_CONFIG__?: PublicRuntimeConfig;
  }
}

/**
 * Server-side reader for runtime configuration (NO NEXT_PUBLIC_ prefix needed).
 */
export function getServerRuntimeConfig(): PublicRuntimeConfig {
  const flag = process.env.API_ENCRYPTION_ENABLED ?? "true";
  return {
    googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || "",
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY?.trim() || "",
    apiEncryptionEnabled: flag.toLowerCase() !== "false",
    apiPayloadEncryptionKey:
      process.env.API_PAYLOAD_ENCRYPTION_KEY?.trim() ||
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  };
}

/**
 * Client-side reader populated once via RootLayout inline script (`window.__RR_CONFIG__`).
 */
export function getClientRuntimeConfig(): PublicRuntimeConfig {
  if (typeof window !== "undefined" && window.__RR_CONFIG__) {
    return window.__RR_CONFIG__;
  }
  return getServerRuntimeConfig();
}
