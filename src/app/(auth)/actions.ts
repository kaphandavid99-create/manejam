"use server";

import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { sendEmail } from "@/lib/services/email";
import { fail, firstIssue, type ActionResult } from "@/lib/actions";
import { resetPasswordSchema, resetRequestSchema, signInSchema, signUpSchema } from "@/lib/validation/auth";

const RESET_TOKEN_TTL_MS = 30 * 60_000; // 30 minutes

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function signInWithPassword(input: unknown): Promise<ActionResult> {
  try {
    const p = signInSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const { email, password } = p.data;

    const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user?.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
      return { ok: false, error: "Invalid email or password." };
    }

    await createSession(user.id);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function signUpWithPassword(input: unknown): Promise<ActionResult> {
  try {
    const p = signUpSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const d = p.data;
    const email = d.email.toLowerCase();

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) return { ok: false, error: "An account with this email already exists. Try signing in instead." };

    const user = await db.user.create({
      data: {
        email,
        firstName: d.firstName,
        lastName: d.lastName || null,
        passwordHash: await hashPassword(d.password),
      },
    });
    await createSession(user.id);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}

export async function requestPasswordReset(
  input: unknown
): Promise<ActionResult<{ sent: boolean; link?: string }>> {
  try {
    const p = resetRequestSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const email = p.data.email.toLowerCase();

    const user = await db.user.findUnique({ where: { email } });
    // Always report success so the endpoint can't be used to enumerate accounts.
    if (user?.passwordHash) {
      const token = randomBytes(32).toString("hex");
      await db.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
      await db.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
      });

      const link = `${appUrl()}/reset-password?token=${token}`;
      const sent = await sendEmail(
        email,
        "Reset your Manejam password",
        `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto">
          <h2 style="margin:0 0 12px">Reset your password</h2>
          <p style="color:#555">We received a request to reset the password for your Manejam account. Click the button below to choose a new password. This link expires in 30 minutes.</p>
          <p style="margin:24px 0"><a href="${link}" style="display:inline-block;background:#0d9488;color:#fff;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:600">Reset password</a></p>
          <p style="color:#888;font-size:12px">If you didn't request this, you can safely ignore this email — your password won't change.</p>
          <p style="color:#888;font-size:12px;word-break:break-all">Or paste this link: ${link}</p>
        </div>`
      );
      // In development, surface the link so the flow can be tested without email.
      if (!sent && process.env.NODE_ENV !== "production") {
        return { ok: true, sent: false, link };
      }
    }
    return { ok: true, sent: true };
  } catch (err) {
    return fail(err);
  }
}

export async function resetPassword(input: unknown): Promise<ActionResult> {
  try {
    const p = resetPasswordSchema.safeParse(input);
    if (!p.success) return { ok: false, error: firstIssue(p.error) };
    const { token, password } = p.data;

    const reset = await db.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!reset || reset.usedAt || reset.expiresAt.getTime() < Date.now()) {
      return { ok: false, error: "This reset link is invalid or has expired. Request a new one." };
    }

    await db.$transaction([
      db.user.update({ where: { id: reset.userId }, data: { passwordHash: await hashPassword(password) } }),
      db.passwordResetToken.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      db.passwordResetToken.deleteMany({ where: { userId: reset.userId, usedAt: null } }),
      db.session.deleteMany({ where: { userId: reset.userId } }),
    ]);

    await createSession(reset.userId);
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
