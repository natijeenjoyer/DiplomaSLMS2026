import { Injectable } from '@nestjs/common';
import { Resend } from 'resend';

/**
 * Email service with console-log fallback.
 *
 * Behavior:
 * - Always logs a clearly delimited banner block to console (preserves the
 *   dev flow: copy the reset link or notice out of the API terminal).
 * - When `RESEND_API_KEY` is set, additionally sends the message via Resend.
 *   The console banner stays in place as a fallback / audit trail.
 * - Resend errors are logged but never thrown — the caller (e.g. AuthService
 *   for forgot-password) still completes successfully, and the user can fall
 *   back on the console-logged value.
 *
 * Production should set `RESEND_API_KEY` and replace `FROM_ADDRESS` with an
 * address on a verified custom domain. The default `onboarding@resend.dev`
 * sender only delivers to the Resend account's own verified email until a
 * custom domain is added.
 *
 * The class shape (three public methods, no instance fields) is held stable
 * on purpose: the structural mock in `auth.service.spec.ts` matches it, so
 * the Resend client and send helper live at module scope rather than on the
 * class.
 */

const FROM_ADDRESS = 'onboarding@resend.dev';

let resendClient: Resend | null | undefined;

function getResendClient(): Resend | null {
  if (resendClient !== undefined) return resendClient;
  const key = process.env.RESEND_API_KEY;
  resendClient = key ? new Resend(key) : null;
  return resendClient;
}

let startupWarned = false;

interface OutboundEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

async function sendViaResend(message: OutboundEmail): Promise<void> {
  const client = getResendClient();
  if (!client) return;
  try {
    const result = await client.emails.send({ from: FROM_ADDRESS, ...message });
    if (result.error) {
      console.error('[EmailService] Resend send failed:', result.error);
    }
  } catch (err) {
    console.error('[EmailService] Resend send threw:', err);
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function passwordResetHtml(link: string): string {
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;">
  <div style="max-width:480px;margin:0 auto;padding:32px 24px;">
    <div style="font-weight:700;font-size:20px;color:#111827;letter-spacing:0.02em;margin-bottom:24px;">SLMS</div>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:32px;">
      <h1 style="font-size:20px;margin:0 0 12px;color:#111827;">Reset your password</h1>
      <p style="margin:0 0 24px;line-height:1.5;color:#4b5563;">We received a request to reset the password for your SLMS account. Click the button below to choose a new password.</p>
      <p style="margin:0 0 24px;"><a href="${link}" style="display:inline-block;background:#111827;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:500;">Reset password</a></p>
      <p style="margin:0;font-size:13px;color:#6b7280;">This link expires in 30 minutes. If you didn't request a password reset, you can safely ignore this email.</p>
    </div>
    <div style="text-align:center;font-size:12px;color:#9ca3af;margin-top:24px;">Smart Library Management System</div>
  </div>
</body>
</html>`;
}

function passwordResetText(link: string): string {
  return [
    'SLMS — Password reset',
    '',
    'We received a request to reset the password for your SLMS account.',
    '',
    `Reset your password: ${link}`,
    '',
    "This link expires in 30 minutes. If you didn't request a password reset, you can safely ignore this email.",
    '',
    '— Smart Library Management System',
  ].join('\n');
}

function reservationReadyHtml(bookTitle: string): string {
  const safe = escapeHtml(bookTitle);
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;">
  <div style="max-width:480px;margin:0 auto;padding:32px 24px;">
    <div style="font-weight:700;font-size:20px;color:#111827;letter-spacing:0.02em;margin-bottom:24px;">SLMS</div>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:32px;">
      <h1 style="font-size:20px;margin:0 0 12px;color:#111827;">Your reserved book is ready</h1>
      <p style="margin:0 0 12px;line-height:1.5;color:#4b5563;">"${safe}" is now available at the circulation desk.</p>
      <p style="margin:0;font-size:13px;color:#6b7280;">Please pick it up within 48 hours, after which the reservation expires.</p>
    </div>
    <div style="text-align:center;font-size:12px;color:#9ca3af;margin-top:24px;">Smart Library Management System</div>
  </div>
</body>
</html>`;
}

function reservationReadyText(bookTitle: string): string {
  return [
    'SLMS — Reservation ready',
    '',
    `"${bookTitle}" is now available at the circulation desk.`,
    '',
    'Please pick it up within 48 hours, after which the reservation expires.',
    '',
    '— Smart Library Management System',
  ].join('\n');
}

const REMINDER_HEADINGS: Record<'due_soon' | 'due_today' | 'overdue', string> = {
  due_soon: 'Your book is due in 2 days',
  due_today: 'Your book is due today',
  overdue: 'Your book is overdue',
};

const REMINDER_STATUS: Record<'due_soon' | 'due_today' | 'overdue', string> = {
  due_soon: 'due in 2 days',
  due_today: 'due today',
  overdue: 'overdue — please return',
};

function loanReminderHtml(bookTitle: string, stage: 'due_soon' | 'due_today' | 'overdue'): string {
  const safe = escapeHtml(bookTitle);
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937;">
  <div style="max-width:480px;margin:0 auto;padding:32px 24px;">
    <div style="font-weight:700;font-size:20px;color:#111827;letter-spacing:0.02em;margin-bottom:24px;">SLMS</div>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:32px;">
      <h1 style="font-size:20px;margin:0 0 12px;color:#111827;">${REMINDER_HEADINGS[stage]}</h1>
      <p style="margin:0;line-height:1.5;color:#4b5563;">"${safe}" — please return it to the library.</p>
    </div>
    <div style="text-align:center;font-size:12px;color:#9ca3af;margin-top:24px;">Smart Library Management System</div>
  </div>
</body>
</html>`;
}

function loanReminderText(bookTitle: string, stage: 'due_soon' | 'due_today' | 'overdue'): string {
  return [
    'SLMS — Loan reminder',
    '',
    `${REMINDER_HEADINGS[stage]}: "${bookTitle}"`,
    '',
    '— Smart Library Management System',
  ].join('\n');
}

@Injectable()
export class EmailService {
  constructor() {
    if (!process.env.RESEND_API_KEY && !startupWarned) {
      startupWarned = true;
      console.warn('[EmailService] RESEND_API_KEY not set — emails will be logged to console only');
    }
  }

  sendPasswordReset(email: string, token: string): void {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    const link = `${frontendUrl}/reset-password?token=${token}`;

    console.warn(
      [
        '',
        '==== PASSWORD RESET LINK ====',
        `to:   ${email}`,
        `link: ${link}`,
        '=============================',
        '',
      ].join('\n'),
    );

    void sendViaResend({
      to: email,
      subject: 'SLMS — Password reset',
      html: passwordResetHtml(link),
      text: passwordResetText(link),
    });
  }

  sendReservationReady(email: string, bookTitle: string): void {
    console.warn(
      [
        '',
        '==== RESERVATION READY ====',
        `to:    ${email}`,
        `book:  "${bookTitle}"`,
        'status: available for pickup',
        '===========================',
        '',
      ].join('\n'),
    );

    void sendViaResend({
      to: email,
      subject: 'SLMS — Reservation ready',
      html: reservationReadyHtml(bookTitle),
      text: reservationReadyText(bookTitle),
    });
  }

  sendLoanReminder(
    email: string,
    bookTitle: string,
    stage: 'due_soon' | 'due_today' | 'overdue',
  ): void {
    console.warn(
      [
        '',
        `==== LOAN REMINDER (${stage}) ====`,
        `to:     ${email}`,
        `book:   "${bookTitle}"`,
        `status: ${REMINDER_STATUS[stage]}`,
        '=================================',
        '',
      ].join('\n'),
    );

    void sendViaResend({
      to: email,
      subject: 'SLMS — Loan reminder',
      html: loanReminderHtml(bookTitle, stage),
      text: loanReminderText(bookTitle, stage),
    });
  }
}
