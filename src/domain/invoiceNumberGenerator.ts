/**
 * Generates a pure 6-digit numeric invoice number (e.g. 100001, 100002, 100024 or 000124).
 * Enforces pure 6-digit format without any prefixes or year components.
 */
export function formatInvoiceNumber(prefix: string = '', sequence: number): string {
  const cleanPrefix = (prefix || '').trim();

  if (cleanPrefix === '000000' || cleanPrefix === 'ZERO_PAD') {
    return String(sequence).padStart(6, '0');
  }

  // Default pure 6-digit numeric sequence starting at 100001
  return String(100000 + sequence);
}

export function parseInvoiceSequence(invoiceNumber: string): number {
  if (!invoiceNumber) return 0;
  const digits = invoiceNumber.replace(/\D/g, '');
  if (!digits) return 0;

  const num = parseInt(digits, 10);
  if (isNaN(num)) return 0;

  if (num > 100000) {
    return num - 100000;
  }
  return num;
}
