import { Injectable } from '@nestjs/common';

@Injectable()
export class EmailService {
  sendPasswordReset(email: string, token: string): void {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    const link = `${frontendUrl}/reset-password?token=${token}`;
    // Swap this for SMTP / SendGrid in production
    console.warn(`[EmailService] Password reset link for ${email}: ${link}`);
  }
}
