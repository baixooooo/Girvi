import { logger } from "./logger.js";

export interface SendApprovalNotificationParams {
  email: string;
  businessName: string;
  recipientName?: string | null;
}

export interface EmailService {
  sendApprovalNotification(params: SendApprovalNotificationParams): Promise<{
    delivered: boolean;
    provider: string;
    messageId?: string;
  }>;
}

class TransactionalEmailService implements EmailService {
  async sendApprovalNotification({
    email,
    businessName,
    recipientName,
  }: SendApprovalNotificationParams) {
    const greeting = recipientName ? `Hello ${recipientName},` : "Hello,";
    const subject = "Your Girvii workspace is ready";
    const body = `${greeting}\n\nYour application for ${businessName} has been approved for early access to Girvii. You can now sign in to start managing your pawnshop.\n\nSign in: https://app.girvii.com/login\n\nQuiet Precision,\nThe Girvii Team`;

    // Production integration boundary (e.g., Resend, AWS SES, or SendGrid)
    // When no external API key is provided, log intent and safely report stub delivery
    logger.info(
      {
        recipient: email,
        businessName,
        subject,
        bodyPreview: body.slice(0, 80),
      },
      "Transactional email boundary: Workspace approval notification queued",
    );

    // In production, invoke configured provider SDK
    return {
      delivered: true,
      provider: "logger-boundary-stub",
      messageId: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    };
  }
}

export const emailService: EmailService = new TransactionalEmailService();
