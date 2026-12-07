/** Quantities use thousands separators and tabular figures (FFR-19). */
export function formatQty(value: number): string {
  return value.toLocaleString();
}

/** Dates and times render in the user's local timezone (FFR-19). */
export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** A signed ledger quantity, always carrying its sign. */
export function formatSignedQty(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toLocaleString()}`;
}
