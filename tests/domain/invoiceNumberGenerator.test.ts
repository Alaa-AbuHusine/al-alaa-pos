import { describe, it, expect } from 'vitest';
import { formatInvoiceNumber, parseInvoiceSequence } from '../../src/domain/invoiceNumberGenerator';

describe('Invoice Number Generator', () => {
  it('formats pure 6-digit numeric invoice numbers (e.g. 100001, 100011)', () => {
    expect(formatInvoiceNumber('', 1)).toBe('100001');
    expect(formatInvoiceNumber('', 11)).toBe('100011');
    expect(formatInvoiceNumber('NUMERIC', 42)).toBe('100042');
  });

  it('supports zero-padded 6-digit numeric sequence (e.g. 000011, 000124)', () => {
    expect(formatInvoiceNumber('000000', 11)).toBe('000011');
    expect(formatInvoiceNumber('ZERO_PAD', 124)).toBe('000124');
  });

  it('parses sequence number from pure 6-digit numeric string', () => {
    expect(parseInvoiceSequence('100001')).toBe(1);
    expect(parseInvoiceSequence('100042')).toBe(42);
    expect(parseInvoiceSequence('000123')).toBe(123);
    expect(parseInvoiceSequence('')).toBe(0);
  });
});
