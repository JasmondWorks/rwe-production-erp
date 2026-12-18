import nodemailer, { type Transporter } from 'nodemailer';

import { env } from '../../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Whether every SMTP_* var the digest needs is actually set.
 *
 * All-or-nothing on purpose: a partially-configured SMTP block (say, a host
 * but no credentials) is a config mistake, not a "feature half on" state, so
 * callers treat this the same as fully unset rather than trying to guess
 * what was meant.
 */
export function isMailConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASS && env.SMTP_FROM);
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!isMailConfigured()) {
    throw new Error('SMTP is not configured — call isMailConfigured() first');
  }
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

export async function sendMail(options: {
  to: readonly string[];
  subject: string;
  html: string;
}): Promise<void> {
  if (!isMailConfigured()) {
    logger.warn('sendMail called with SMTP not configured — dropping message');
    return;
  }

  await getTransporter().sendMail({
    from: env.SMTP_FROM,
    to: options.to.join(', '),
    subject: options.subject,
    html: options.html,
  });
}
