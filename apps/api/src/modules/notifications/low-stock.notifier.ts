import { env } from '../../config/env.js';
import { isMailConfigured, sendMail } from '../../shared/mail/mailer.js';
import { logger } from '../../shared/utils/logger.js';
import { dashboardService } from '../dashboard/dashboard.service.js';

function recipients(): string[] {
  return (env.LOW_STOCK_ALERT_EMAILS ?? '')
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) =>
    char === '&'
      ? '&amp;'
      : char === '<'
        ? '&lt;'
        : char === '>'
          ? '&gt;'
          : char === '"'
            ? '&quot;'
            : '&#39;',
  );
}

function renderDigest(
  rows: readonly { sku: string; name: string; onHand: number; reorderLevel: number }[],
): string {
  const lines = rows
    .map(
      (row) =>
        `<tr><td>${escapeHtml(row.sku)}</td><td>${escapeHtml(row.name)}</td>` +
        `<td style="text-align:right">${row.onHand}</td>` +
        `<td style="text-align:right">${row.reorderLevel}</td></tr>`,
    )
    .join('');

  return (
    `<p>${rows.length} component(s) are at or below their reorder level.</p>` +
    '<table cellpadding="6" style="border-collapse:collapse">' +
    '<thead><tr><th align="left">SKU</th><th align="left">Name</th>' +
    '<th align="right">On hand</th><th align="right">Reorder level</th></tr></thead>' +
    `<tbody>${lines}</tbody></table>`
  );
}

export const lowStockNotifier = {
  /**
   * Sends one digest email covering every component currently at or below
   * reorder level. A no-op (not an error) whenever SMTP or the recipient
   * list is unset, or there is nothing to report — this runs unattended on a
   * daily schedule, so staying quiet is the correct behaviour, not a bug to
   * surface.
   */
  async run(): Promise<void> {
    const to = recipients();
    if (!isMailConfigured() || to.length === 0) return;

    const rows = await dashboardService.lowStockItems();
    if (rows.length === 0) return;

    await sendMail({
      to,
      subject: `Low stock: ${rows.length} component(s) need reordering`,
      html: renderDigest(rows),
    });

    logger.info({ count: rows.length, recipients: to.length }, 'Low-stock digest sent');
  },
};
