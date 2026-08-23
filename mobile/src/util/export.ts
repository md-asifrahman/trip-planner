import type { LocalTripDetail } from '../db/models';

import { formatDate, formatDateRange, formatMoney, formatSignedMoney } from './format';
import { computeSettlement } from './settlement';
import { packingCategoryLabel } from './packing';

/**
 * Renders a whole trip as plain text for the share sheet.
 *
 * The web app exports a PDF through the browser's print dialog, which has no equivalent here. Text
 * is what actually travels: it pastes into a message, an email, or a notes app, and — the reason
 * it is built this way — it is produced entirely from local rows, so a traveller with no signal
 * can still hand their itinerary to someone.
 */
export function tripToText(trip: LocalTripDetail): string {
  const lines: string[] = [];
  const currency = trip.baseCurrency;

  lines.push(trip.title || 'Untitled trip');
  if (trip.destination) lines.push(trip.destination);
  lines.push(formatDateRange(trip.startDate, trip.endDate));
  if (trip.description) lines.push('', trip.description);

  if (trip.members.length > 0) {
    lines.push('', 'TRAVELLERS', ...trip.members.map((m) => `- ${m.name ?? m.email ?? 'Member'}`));
  }

  if (trip.days.length > 0) {
    lines.push('', 'ITINERARY');
    trip.days.forEach((day, index) => {
      const heading = [day.title, day.date ? formatDate(day.date) : null]
        .filter((part): part is string => !!part && part !== '—')
        .join(' · ');
      lines.push('', `Day ${index + 1}${heading ? ` — ${heading}` : ''}`);

      if (day.activities.length === 0) {
        lines.push('  (nothing planned)');
        return;
      }
      for (const activity of day.activities) {
        const detail = [
          activity.time,
          activity.address,
          activity.cost ? formatMoney(activity.cost, currency) : null,
        ]
          .filter(Boolean)
          .join(' · ');
        lines.push(`  • ${activity.title}${detail ? ` (${detail})` : ''}`);
        if (activity.notes) lines.push(`      ${activity.notes}`);
      }
    });
  }

  if (trip.expenses.length > 0) {
    const settlement = computeSettlement(trip.expenses, trip.members);
    lines.push('', 'BUDGET', `Total: ${formatMoney(settlement.total, currency)}`);
    if (trip.budgetLimit) lines.push(`Budget: ${formatMoney(trip.budgetLimit, currency)}`);

    for (const expense of trip.expenses) {
      const paidBy = expense.paidByName ? ` — ${expense.paidByName}` : '';
      lines.push(`  • ${expense.title ?? 'Expense'}: ${formatMoney(expense.amount, expense.currency ?? currency)}${paidBy}`);
    }

    if (settlement.balances.length > 0) {
      lines.push('', 'BALANCES');
      for (const balance of settlement.balances) {
        lines.push(`  ${balance.name}: ${formatSignedMoney(balance.net, currency)}`);
      }
    }
    if (settlement.transfers.length > 0) {
      lines.push('', 'SETTLE UP');
      for (const transfer of settlement.transfers) {
        lines.push(`  ${transfer.fromName} pays ${transfer.toName} ${formatMoney(transfer.amount, currency)}`);
      }
    }
  }

  if (trip.packingItems.length > 0) {
    lines.push('', 'PACKING');
    for (const item of trip.packingItems) {
      const quantity = item.quantity > 1 ? ` ×${item.quantity}` : '';
      lines.push(`  [${item.packed ? 'x' : ' '}] ${item.name}${quantity} (${packingCategoryLabel(item.category)})`);
    }
  }

  if (trip.notes.length > 0) {
    lines.push('', 'NOTES');
    for (const note of trip.notes) {
      lines.push('', `— ${note.title ?? 'Note'}`);
      if (note.content) lines.push(note.content);
    }
  }

  return lines.join('\n');
}
