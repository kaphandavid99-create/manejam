import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { buildGoogleAuthUrl, newOAuthState, OAUTH_STATE_COOKIE } from "@/lib/auth/google";

export async function GET(request: NextRequest) {
  const state = newOAuthState();
  const next = request.nextUrl.searchParams.get("next")?.slice(0, 200) ?? null;

  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, JSON.stringify({ state, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600, // 10 minutes
  });

  return NextResponse.redirect(buildGoogleAuthUrl(state));
}
