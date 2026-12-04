import { CartItem, CartTotals, DiscountType } from '../shared/types/models.types';

/**
 * High-precision rounding to 2 decimal places (or minor units)
 * to avoid standard IEEE-754 floating point arithmetic anomalies.
 */
export function roundMoney(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates a single cart line item's subtotal, discount, tax, and line total,
 * with automatic multi-buy / quantity bundle promotion support.
 */
export function calculateLineItem(
  unitPrice: number,
  quantity: number,
  discountType: DiscountType = 'PERCENTAGE',
  discountValue: number = 0,
  taxRate: number = 0,
  taxEnabled: boolean = true,
  promoQty?: number | null,
  promoPrice?: number | null,
  isPromoActive?: boolean | number
): {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  total: number;
  promoSavings: number;
  bundlesApplied: number;
} {
  const rawSubtotal = roundMoney(unitPrice * quantity);

  if (rawSubtotal < 0) {
    // Return line item: preserves negative value and tax proportionally
    const taxAmount = taxEnabled && taxRate > 0 ? roundMoney((rawSubtotal * taxRate) / 100) : 0;
    const total = roundMoney(rawSubtotal + taxAmount);
    return {
      subtotal: rawSubtotal,
      discountAmount: 0,
      taxableAmount: rawSubtotal,
      taxAmount,
      total,
      promoSavings: 0,
      bundlesApplied: 0,
    };
  }

  // 1. Calculate Multi-Buy / Quantity Bundle Promotion
  let promoSavings = 0;
  let bundlesApplied = 0;
  const hasActivePromo =
    Boolean(isPromoActive) &&
    promoQty !== null &&
    promoQty !== undefined &&
    promoQty > 1 &&
    promoPrice !== null &&
    promoPrice !== undefined &&
    promoPrice >= 0;

  if (hasActivePromo && quantity >= promoQty!) {
    bundlesApplied = Math.floor(quantity / promoQty!);
    const remainder = quantity % promoQty!;
    const bundleCost = roundMoney(bundlesApplied * promoPrice!);
    const remainderCost = roundMoney(remainder * unitPrice);
    const promoLineCost = roundMoney(bundleCost + remainderCost);
    promoSavings = roundMoney(Math.max(0, rawSubtotal - promoLineCost));
  }

  // 2. Calculate Manual Item-Level Discount
  const baseForManualDiscount = roundMoney(Math.max(0, rawSubtotal - promoSavings));
  let manualDiscount = 0;
  if (discountType === 'PERCENTAGE') {
    const clampedPercent = Math.min(Math.max(discountValue, 0), 100);
    manualDiscount = roundMoney((baseForManualDiscount * clampedPercent) / 100);
  } else {
    manualDiscount = roundMoney(Math.min(Math.max(discountValue, 0), baseForManualDiscount));
  }

  const discountAmount = roundMoney(promoSavings + manualDiscount);
  const taxableAmount = roundMoney(Math.max(0, rawSubtotal - discountAmount));

  let taxAmount = 0;
  if (taxEnabled && taxRate > 0) {
    taxAmount = roundMoney((taxableAmount * taxRate) / 100);
  }

  const total = roundMoney(taxableAmount + taxAmount);

  return {
    subtotal: rawSubtotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    total,
    promoSavings,
    bundlesApplied,
  };
}

/**
 * Computes overall cart totals including invoice-level discounts and tax.
 */
export function calculateCartTotals(
  items: CartItem[],
  invoiceDiscountType: DiscountType = 'PERCENTAGE',
  invoiceDiscountValue: number = 0,
  taxRate: number = 15,
  taxEnabled: boolean = true
): CartTotals {
  let itemCount = 0;
  let subtotal = 0;
  let itemDiscountTotal = 0;

  for (const item of items) {
    itemCount += item.quantity;
    subtotal = roundMoney(subtotal + item.unit_price * item.quantity);
    itemDiscountTotal = roundMoney(itemDiscountTotal + (item.discount_amount || 0));
  }

  const afterItemDiscounts = roundMoney(subtotal - itemDiscountTotal);

  let invoiceDiscountTotal = 0;
  if (afterItemDiscounts > 0) {
    if (invoiceDiscountType === 'PERCENTAGE') {
      const clampedPercent = Math.min(Math.max(invoiceDiscountValue, 0), 100);
      invoiceDiscountTotal = roundMoney((afterItemDiscounts * clampedPercent) / 100);
    } else {
      invoiceDiscountTotal = roundMoney(
        Math.min(Math.max(invoiceDiscountValue, 0), afterItemDiscounts)
      );
    }
  }

  const totalDiscount = roundMoney(itemDiscountTotal + invoiceDiscountTotal);
  const taxableAmount = roundMoney(subtotal - totalDiscount);

  let taxTotal = 0;
  if (taxEnabled && taxRate > 0) {
    taxTotal = roundMoney((taxableAmount * taxRate) / 100);
  }

  const grandTotal = roundMoney(taxableAmount + taxTotal);

  return {
    itemCount,
    subtotal,
    itemDiscountTotal,
    invoiceDiscountType,
    invoiceDiscountValue,
    invoiceDiscountTotal,
    totalDiscount,
    taxableAmount,
    taxTotal,
    grandTotal,
  };
}

/**
 * Validates cash payment and calculates exact change.
 */
export function calculateCashChange(
  grandTotal: number,
  paidAmount: number
): {
  isValid: boolean;
  change: number;
  difference: number;
} {
  const roundedTotal = roundMoney(grandTotal);
  const roundedPaid = roundMoney(paidAmount);
  const change = roundMoney(roundedPaid - roundedTotal);

  if (change < 0) {
    return {
      isValid: false,
      change: 0,
      difference: roundMoney(Math.abs(change)),
    };
  }

  return {
    isValid: true,
    change,
    difference: 0,
  };
}
