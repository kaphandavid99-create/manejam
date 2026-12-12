import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { exchangeCode, OAUTH_STATE_COOKIE } from "@/lib/auth/google";
import { createSession } from "@/lib/auth/session";

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
}

export async function GET(request: NextRequest) {
  const base = appUrl() || request.nextUrl.origin;
  const fail = (reason: string) =>
    NextResponse.redirect(`${base}/sign-in?error=${encodeURIComponent(reason)}`);

  try {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    if (!code || !state) return fail("missing_params");

    const store = await cookies();
    const raw = store.get(OAUTH_STATE_COOKIE)?.value;
    store.delete(OAUTH_STATE_COOKIE);
    if (!raw) return fail("state_expired");

    const saved = JSON.parse(raw) as { state?: string; next?: string | null };
    if (saved.state !== state) return fail("state_mismatch");

    const profile = await exchangeCode(code);
    if (!profile.emailVerified) return fail("email_unverified");

    // Link by Google id first, then by email so existing accounts are kept.
    let user = await db.user.findUnique({ where: { googleId: profile.sub } });
    if (!user) {
      const byEmail = await db.user.findUnique({ where: { email: profile.email } });
      if (byEmail) {
        user = await db.user.update({
          where: { id: byEmail.id },
          data: {
            googleId: profile.sub,
            firstName: profile.firstName ?? byEmail.firstName,
            lastName: profile.lastName ?? byEmail.lastName,
            imageUrl: profile.imageUrl ?? byEmail.imageUrl,
          },
        });
      }
    }
    if (!user) {
      user = await db.user.create({
        data: {
          googleId: profile.sub,
          email: profile.email,
          firstName: profile.firstName,
          lastName: profile.lastName,
          imageUrl: profile.imageUrl,
        },
      });
    }

    await createSession(user.id);

    const destination = saved.next?.startsWith("/") && !saved.next.startsWith("//")
      ? saved.next
      : "/dashboard";
    return NextResponse.redirect(`${base}${destination}`);
  } catch (err) {
    console.error("Google OAuth callback failed:", err);
    return fail("oauth_failed");
  }
}
