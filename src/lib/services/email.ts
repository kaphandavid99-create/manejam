import { Resend } from "resend";

/** Sends email via Resend. Returns false (without throwing) when not configured or on failure. */
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.error("[email] RESEND_API_KEY or EMAIL_FROM is not set — email not sent.");
    return false;
  }
  try {
    const { data, error } = await new Resend(key).emails.send({ from, to, subject, html });
    if (error) {
      console.error(`[email] Resend error sending to ${to}:`, error);
      return false;
    }
    console.log(`[email] Sent "${subject}" to ${to} (id: ${data?.id})`);
    return true;
  } catch (err) {
    console.error(`[email] Failed to send to ${to}:`, err);
    return false;
  }
}
