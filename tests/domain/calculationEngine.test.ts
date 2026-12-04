import { describe, it, expect } from 'vitest';
import {
  calculateLineItem,
  calculateCartTotals,
  calculateCashChange,
  roundMoney,
} from '../../src/domain/calculationEngine';
import { CartItem } from '../../src/shared/types/models.types';

describe('Financial Calculation Engine', () => {
  it('correctly rounds money values to 2 decimal places', () => {
    expect(roundMoney(10.555)).toBe(10.56);
    expect(roundMoney(10.554)).toBe(10.55);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });

  it('calculates line item without discount', () => {
    const res = calculateLineItem(10, 2, 'PERCENTAGE', 0, 15, true);
    expect(res.subtotal).toBe(20);
    expect(res.discountAmount).toBe(0);
    expect(res.taxableAmount).toBe(20);
    expect(res.taxAmount).toBe(3); // 15% of 20 = 3
    expect(res.total).toBe(23);
  });

  it('calculates line item with percentage discount', () => {
    const res = calculateLineItem(100, 1, 'PERCENTAGE', 10, 15, true);
    expect(res.subtotal).toBe(100);
    expect(res.discountAmount).toBe(10);
    expect(res.taxableAmount).toBe(90);
    expect(res.taxAmount).toBe(13.5); // 15% of 90 = 13.5
    expect(res.total).toBe(103.5);
  });

  it('calculates line item with fixed discount', () => {
    const res = calculateLineItem(50, 2, 'FIXED', 20, 15, true);
    expect(res.subtotal).toBe(100);
    expect(res.discountAmount).toBe(20);
    expect(res.taxableAmount).toBe(80);
    expect(res.taxAmount).toBe(12);
    expect(res.total).toBe(92);
  });

  it('calculates negative returned line item correctly with negative total', () => {
    const res = calculateLineItem(7, -1, 'PERCENTAGE', 0, 0, false);
    expect(res.subtotal).toBe(-7);
    expect(res.discountAmount).toBe(0);
    expect(res.taxableAmount).toBe(-7);
    expect(res.total).toBe(-7);
  });

  it('calculates cart totals with invoice-level discount and tax', () => {
    const sampleItems: CartItem[] = [
      {
        product_id: 1,
        sku: 'SKU1',
        name_ar: 'منتج 1',
        unit_price: 10,
        cost_price: 5,
        quantity: 2,
        stock_quantity: 10,
        track_inventory: 1,
        tax_rate: 15,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 3,
        line_subtotal: 20,
        line_total: 23,
      },
      {
        product_id: 2,
        sku: 'SKU2',
        name_ar: 'منتج 2',
        unit_price: 30,
        cost_price: 15,
        quantity: 1,
        stock_quantity: 5,
        track_inventory: 1,
        tax_rate: 15,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 4.5,
        line_subtotal: 30,
        line_total: 34.5,
      },
    ];

    const totals = calculateCartTotals(sampleItems, 'PERCENTAGE', 10, 15, true);
    // Subtotal = 20 + 30 = 50
    // Invoice discount = 10% of 50 = 5
    // Taxable amount = 45
    // Tax = 15% of 45 = 6.75
    // Grand total = 45 + 6.75 = 51.75
    expect(totals.itemCount).toBe(3);
    expect(totals.subtotal).toBe(50);
    expect(totals.totalDiscount).toBe(5);
    expect(totals.taxableAmount).toBe(45);
    expect(totals.taxTotal).toBe(6.75);
    expect(totals.grandTotal).toBe(51.75);
  });

  it('calculates cart totals for exchange scenario (new items total minus returned credit)', () => {
    const exchangeCart: CartItem[] = [
      {
        product_id: 101,
        sku: 'NEW-1',
        name_ar: 'منتج جديد',
        unit_price: 24,
        cost_price: 12,
        quantity: 1,
        stock_quantity: 10,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: 24,
        line_total: 24,
      },
      {
        product_id: 102,
        sku: 'RET-1',
        name_ar: 'منتج مرتجع',
        unit_price: 7,
        cost_price: 3,
        quantity: -1,
        stock_quantity: 10,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: -7,
        line_total: -7,
        is_return: true,
      },
    ];

    const totals = calculateCartTotals(exchangeCart, 'PERCENTAGE', 0, 0, false);
    expect(totals.subtotal).toBe(17);
    expect(totals.grandTotal).toBe(17);
  });

  it('validates cash change correctly (Test 3)', () => {
    const res = calculateCashChange(10, 15);
    expect(res.isValid).toBe(true);
    expect(res.change).toBe(5);
    expect(res.difference).toBe(0);
  });

  it('rejects insufficient cash payment (Test 4)', () => {
    const res = calculateCashChange(10, 5);
    expect(res.isValid).toBe(false);
    expect(res.change).toBe(0);
    expect(res.difference).toBe(5);
  });

  describe('Multi-Buy / Quantity Bundle Promotion Calculations', () => {
    it('applies exact bundle promo (e.g. 3 for 1.00 SAR with unit price 0.50)', () => {
      const res = calculateLineItem(0.5, 3, 'PERCENTAGE', 0, 0, false, 3, 1.0, 1);
      expect(res.subtotal).toBe(1.5);
      expect(res.discountAmount).toBe(0.5);
      expect(res.promoSavings).toBe(0.5);
      expect(res.bundlesApplied).toBe(1);
      expect(res.taxableAmount).toBe(1.0);
      expect(res.total).toBe(1.0);
    });

    it('calculates bundle promo with remainder items (e.g. 4 items with 3 for 1.00 bundle)', () => {
      const res = calculateLineItem(0.5, 4, 'PERCENTAGE', 0, 0, false, 3, 1.0, 1);
      // 4 * 0.50 = 2.00 raw subtotal
      // 1 bundle (1.00) + 1 single (0.50) = 1.50
      // savings = 0.50
      expect(res.subtotal).toBe(2.0);
      expect(res.promoSavings).toBe(0.5);
      expect(res.bundlesApplied).toBe(1);
      expect(res.taxableAmount).toBe(1.5);
      expect(res.total).toBe(1.5);
    });

    it('calculates multiple bundles with remainder (e.g. 7 items with 3 for 1.00 bundle)', () => {
      const res = calculateLineItem(0.5, 7, 'PERCENTAGE', 0, 0, false, 3, 1.0, 1);
      // 7 * 0.50 = 3.50 raw subtotal
      // 2 bundles (2.00) + 1 single (0.50) = 2.50
      // savings = 1.00
      expect(res.subtotal).toBe(3.5);
      expect(res.promoSavings).toBe(1.0);
      expect(res.bundlesApplied).toBe(2);
      expect(res.taxableAmount).toBe(2.5);
      expect(res.total).toBe(2.5);
    });

    it('does not apply bundle promo when quantity is below promoQty threshold', () => {
      const res = calculateLineItem(0.5, 2, 'PERCENTAGE', 0, 0, false, 3, 1.0, 1);
      expect(res.subtotal).toBe(1.0);
      expect(res.promoSavings).toBe(0);
      expect(res.bundlesApplied).toBe(0);
      expect(res.taxableAmount).toBe(1.0);
      expect(res.total).toBe(1.0);
    });

    it('does not apply bundle promo when isPromoActive is 0 or false', () => {
      const res = calculateLineItem(0.5, 6, 'PERCENTAGE', 0, 0, false, 3, 1.0, 0);
      expect(res.subtotal).toBe(3.0);
      expect(res.promoSavings).toBe(0);
      expect(res.bundlesApplied).toBe(0);
      expect(res.taxableAmount).toBe(3.0);
      expect(res.total).toBe(3.0);
    });
  });
});
