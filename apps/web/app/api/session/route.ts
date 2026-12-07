import { NextResponse } from "next/server";

import { getSessionAction } from "@/shared/auth/session";

/**
 * Lets the client learn who it is without a client-readable copy of the
 * session cookie.
 *
 * House deviation: the reference project returns the access token here for the
 * provider to decode. This backend's cookie carries no claims, so this returns
 * the session user instead. There is no /api/refresh — the session is a single
 * 12-hour cookie with no refresh token (D-08).
 */
export async function GET() {
  const user = await getSessionAction();
  if (!user) {
    return NextResponse.json({ error: "No session" }, { status: 401 });
  }
  return NextResponse.json({ user });
}
