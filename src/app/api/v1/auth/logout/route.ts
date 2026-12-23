import { apiSuccess } from "@/lib/api-server";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

export async function POST() {
  const res = await apiSuccess({ loggedOut: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  return res;
}
