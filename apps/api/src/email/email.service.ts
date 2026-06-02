import { Injectable } from '@nestjs/common';

/**
 * Development email sink.
 *
 * This service does NOT send real email. Every method writes a clearly
 * delimited block to the API server log (stderr via Nest's Logger) so the
 * payload can be copy-pasted out of the terminal during local development
 * and demos.
 *
 * Production deployments must swap this implementation for a real transport
 * (e.g. Resend, SendGrid, Mailgun, or SMTP via nodemailer). The public method
 * signatures are the contract — keep them stable when introducing the real
 * transport so callers in AuthService, LoansService, and JobsService do not
 * have to change.
 */
@Injectable()
export class EmailService {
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
  }

  sendLoanReminder(
    email: string,
    bookTitle: string,
    stage: 'due_soon' | 'due_today' | 'overdue',
  ): void {
    const messages = {
      due_soon: `due in 2 days`,
      due_today: `due today`,
      overdue: `overdue — please return`,
    };
    console.warn(
      [
        '',
        `==== LOAN REMINDER (${stage}) ====`,
        `to:     ${email}`,
        `book:   "${bookTitle}"`,
        `status: ${messages[stage]}`,
        '=================================',
        '',
      ].join('\n'),
    );
  }
}
