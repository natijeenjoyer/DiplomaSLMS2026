import { Injectable } from '@nestjs/common';

@Injectable()
export class EmailService {
  sendPasswordReset(email: string, token: string): void {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    const link = `${frontendUrl}/reset-password?token=${token}`;
    console.warn(`[EmailService] Password reset link for ${email}: ${link}`);
  }

  sendReservationReady(email: string, bookTitle: string): void {
    console.warn(
      `[EmailService] Reservation ready for ${email}: "${bookTitle}" is available for pickup.`,
    );
  }

  sendLoanReminder(
    email: string,
    bookTitle: string,
    stage: 'due_soon' | 'due_today' | 'overdue',
  ): void {
    const messages = {
      due_soon: `your book "${bookTitle}" is due in 2 days`,
      due_today: `your book "${bookTitle}" is due today`,
      overdue: `your book "${bookTitle}" is overdue — please return it`,
    };
    console.warn(`[EmailService] Reminder to ${email}: ${messages[stage]}`);
  }
}
