import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { SITE } from "@/lib/constants";

/**
 * SMTP mailer for newsletter signups. Defaults target Titan Email (Hostinger):
 * smtp.titan.email, port 465, SSL. Only SMTP_USER and SMTP_PASS are required.
 */
const config = {
  host: process.env.SMTP_HOST || "smtp.titan.email",
  port: Number(process.env.SMTP_PORT || 465),
  user: process.env.SMTP_USER,
  pass: process.env.SMTP_PASS,
};

export function isMailerConfigured(): boolean {
  return Boolean(config.user && config.pass);
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  transporter ??= nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465, // 465 = implicit SSL; 587 = STARTTLS
    auth: { user: config.user, pass: config.pass },
  });
  return transporter;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Records a signup by mailing it to the team inbox (the inbox is the list of record),
 * then sends the subscriber a welcome note. Throws only if the team notification fails.
 */
export async function sendNewsletterSignup(email: string, meta: { source: string; ip?: string }) {
  const from = process.env.NEWSLETTER_FROM || `${SITE.name} <${config.user}>`;
  const notifyTo = process.env.NEWSLETTER_NOTIFY_TO || config.user!;
  const mail = getTransporter();
  const when = new Date().toISOString();

  await mail.sendMail({
    from,
    to: notifyTo,
    replyTo: email,
    subject: `[The Wire] New subscriber: ${email}`,
    text: `New newsletter signup\n\nEmail: ${email}\nSource: ${meta.source}\nTime: ${when}\nIP: ${meta.ip ?? "unknown"}\n`,
  });

  try {
    await mail.sendMail({
      from,
      to: email,
      subject: `You're on The Wire — ${SITE.name}`,
      text: [
        `Welcome to The Wire.`,
        ``,
        `One email a week: every confirmed detail, every rated rumor, zero spam.`,
        ``,
        `Didn't sign up? Just reply to this email and we'll remove you.`,
        ``,
        `${SITE.name} — ${SITE.url}`,
        SITE.disclaimer,
      ].join("\n"),
      html: `
        <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;color:#e7e3f0;background:#0d0b14;padding:32px;border-radius:12px">
          <p style="font:600 11px monospace;letter-spacing:.25em;text-transform:uppercase;color:#00e5ff;margin:0 0 12px">${escapeHtml(SITE.name)} // The Wire</p>
          <h1 style="margin:0 0 16px;font-size:24px;color:#ff2d95">You're on the wire.</h1>
          <p style="line-height:1.6;margin:0 0 12px">One email a week: every confirmed detail, every rated rumor, zero spam.</p>
          <p style="line-height:1.6;margin:0 0 24px;color:#9a93ad">Didn't sign up? Just reply to this email and we'll remove you.</p>
          <p style="font-size:12px;color:#6f6884;margin:0"><a href="${escapeHtml(SITE.url)}" style="color:#00e5ff">${escapeHtml(SITE.url)}</a><br>${escapeHtml(SITE.disclaimer)}</p>
        </div>`,
    });
  } catch (error) {
    // The signup is already recorded in the team inbox; a failed welcome mail shouldn't fail it.
    console.error("[newsletter] welcome email failed", error instanceof Error ? error.message : error);
  }
}

/**
 * Sends a one-time sign-in link. Without SMTP credentials in local development the link is printed
 * to the server log instead, so the flow can be tested end to end.
 */
export async function sendSignInLink(email: string, link: string) {
  if (!isMailerConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`\n[accounts] Sign-in link for ${email} (dev, SMTP not configured):\n${link}\n`);
      return;
    }
    throw new Error("SMTP is not configured");
  }

  const from = process.env.ACCOUNT_EMAIL_FROM || process.env.NEWSLETTER_FROM || `${SITE.name} <${config.user}>`;
  await getTransporter().sendMail({
    from,
    to: email,
    subject: `Your sign-in link — ${SITE.name}`,
    text: [
      `Sign in to ${SITE.name}:`,
      ``,
      link,
      ``,
      `This link works once and expires in 15 minutes.`,
      `Didn't ask for it? You can ignore this email; nobody can sign in without the link.`,
      ``,
      `${SITE.name} — ${SITE.url}`,
    ].join("\n"),
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;color:#e7e3f0;background:#0d0b14;padding:32px;border-radius:12px">
        <p style="font:600 11px monospace;letter-spacing:.25em;text-transform:uppercase;color:#00e5ff;margin:0 0 12px">${escapeHtml(SITE.name)} // Sign in</p>
        <h1 style="margin:0 0 16px;font-size:24px;color:#ff2d95">Your sign-in link</h1>
        <p style="line-height:1.6;margin:0 0 24px">Tap the button to sign in. It works once and expires in 15 minutes.</p>
        <p style="margin:0 0 24px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#ff2d95;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:8px">Sign in to ${escapeHtml(SITE.name)}</a></p>
        <p style="line-height:1.6;margin:0 0 24px;color:#9a93ad;font-size:13px">Didn't ask for this? Ignore this email — nobody can sign in without the link.</p>
        <p style="font-size:12px;color:#6f6884;margin:0;word-break:break-all">Or paste this link into your browser:<br><a href="${escapeHtml(link)}" style="color:#00e5ff">${escapeHtml(link)}</a></p>
      </div>`,
  });
}
