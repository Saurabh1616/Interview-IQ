import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
export const mailConfigured = Boolean(transport);

export async function sendPasswordReset(to: string, name: string, link: string) {
  await transport?.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Reset your InterviewIQ password',
    text: `Hi ${name},\n\nUse this link to choose a new password. It works once and expires in one hour.\n\n${link}\n\nIf you did not ask for this, ignore this email. Your password has not changed.\n`,
  });
}
