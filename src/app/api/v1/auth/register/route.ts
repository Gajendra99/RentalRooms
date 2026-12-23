import { apiError } from "@/lib/api-server";

/**
 * Email/password signup is disabled for Users and Owners.
 * All Users and Owners sign in / register exclusively via Google Sign-In (`POST /api/v1/auth/google`).
 */
export async function POST() {
  return apiError(
    "GOOGLE_LOGIN_REQUIRED",
    "Please use Continue with Google to create an account or sign in.",
    403
  );
}
