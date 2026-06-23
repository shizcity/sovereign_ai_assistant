/**
 * Resend transactional email helper.
 *
 * Usage:
 *   import { sendEmail } from "./resend-email";
 *   await sendEmail({ to: "user@example.com", subject: "Welcome!", html: "<p>Hi!</p>" });
 *
 * Falls back gracefully when RESEND_API_KEY is not configured (dev / CI).
 */

import { ENV } from "./_core/env";

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  /** Defaults to "Glow <noreply@glowlabsplus.com>" */
  from?: string;
  replyTo?: string;
}

interface SendEmailResult {
  success: boolean;
  id?: string;
  error?: string;
}

const DEFAULT_FROM = "Glow <noreply@glowlabsplus.com>";

export async function sendEmail(opts: SendEmailOptions): Promise<SendEmailResult> {
  const apiKey = ENV.resendApiKey;

  if (!apiKey) {
    console.warn("[Resend] RESEND_API_KEY not set — skipping email send.");
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(apiKey);

    const result = await resend.emails.send({
      from: opts.from ?? DEFAULT_FROM,
      to: Array.isArray(opts.to) ? opts.to : [opts.to],
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      replyTo: opts.replyTo,
    });

    if (result.error) {
      console.error("[Resend] Send error:", result.error);
      return { success: false, error: result.error.message };
    }

    return { success: true, id: result.data?.id };
  } catch (err: any) {
    console.error("[Resend] Unexpected error:", err?.message ?? err);
    return { success: false, error: err?.message ?? "Unknown error" };
  }
}
