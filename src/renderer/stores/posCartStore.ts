import { create } from 'zustand';
import { CartItem, CartTotals, DiscountType, HeldSale, Product } from '../../shared/types/models.types';
import { calculateCartTotals, calculateLineItem, roundMoney } from '../../domain/calculationEngine';
import { trNow, useI18nStore } from '../i18n';

interface ReturnItemInput {
  product_id: number;
  name_ar: string;
  name_en?: string | null;
  unit_price: number;
  cost_price?: number;
  sku?: string;
  barcode?: string;
  quantity: number;
  tax_rate?: number;
}

export interface RemoveLastItemResult {
  success: boolean;
  item?: CartItem;
  decremented?: boolean;
  remainingQty?: number;
}

interface PosCartState {
  items: CartItem[];
  invoiceDiscountType: DiscountType;
  invoiceDiscountValue: number;
  heldSales: HeldSale[];
  isReturnMode: boolean;
  exchangeInvoiceNumber: string | null;

  // Actions
  addProductToCart: (product: Product, quantity?: number, taxRate?: number, taxEnabled?: boolean) => { success: boolean; message?: string };
  addReturnItemFromInvoice: (item: ReturnItemInput, originalInvoiceNumber: string) => void;
  updateQuantity: (productId: number, quantity: number, isReturn?: boolean, taxRate?: number, taxEnabled?: boolean) => void;
  decrementItemQuantity: (productId: number, isReturn?: boolean, taxRate?: number, taxEnabled?: boolean) => void;
  updateItemDiscount: (productId: number, type: DiscountType, value: number, taxRate?: number, taxEnabled?: boolean) => void;
  setInvoiceDiscount: (type: DiscountType, value: number) => void;
  removeItem: (productId: number) => void;
  removeLastItem: (taxRate?: number, taxEnabled?: boolean) => RemoveLastItemResult;
  toggleReturnMode: () => boolean;
  setReturnMode: (enabled: boolean) => void;
  setExchangeInvoiceNumber: (invoiceNumber: string | null) => void;
  clearCart: () => void;

  // Held Sales
  holdCurrentSale: (customerNote?: string) => boolean;
  recallHeldSale: (heldSaleId: string) => boolean;
  removeHeldSale: (heldSaleId: string) => void;

  // Calculation selector helper
  getTotals: (taxRate?: number, taxEnabled?: boolean) => CartTotals;
}

export const usePosCartStore = create<PosCartState>((set, get) => ({
  items: [],
  invoiceDiscountType: 'PERCENTAGE',
  invoiceDiscountValue: 0,
  heldSales: [],
  isReturnMode: false,
  exchangeInvoiceNumber: null,

  toggleReturnMode: () => {
    const next = !get().isReturnMode;
    set({ isReturnMode: next });
    return next;
  },

  setReturnMode: (enabled: boolean) => {
    set({ isReturnMode: enabled });
  },

  setExchangeInvoiceNumber: (invoiceNumber: string | null) => {
    set({ exchangeInvoiceNumber: invoiceNumber });
  },

  // Remove Last Item (F7): Completely removes the very last added item row from the cart list
  removeLastItem: (_taxRate = 15, _taxEnabled = true) => {
    const currentItems = [...get().items];
    if (currentItems.length === 0) {
      return { success: false };
    }

    // Most recent item is at the end of the array (chronological order)
    const removedItem = currentItems.pop();
    const hasRemainingReturns = currentItems.some((i) => i.is_return || i.quantity < 0);
    set({
      items: currentItems,
      exchangeInvoiceNumber: hasRemainingReturns ? get().exchangeInvoiceNumber : null,
    });

    return {
      success: true,
      item: removedItem,
      decremented: false,
      remainingQty: 0,
    };
  },

  decrementItemQuantity: (productId: number, isReturn = false, taxRate = 15, taxEnabled = true) => {
    const currentItems = [...get().items];
    const index = currentItems.findIndex(
      (i) => i.product_id === productId && Boolean(i.is_return) === isReturn
    );

    if (index === -1) return;

    const item = currentItems[index];
    const absQty = Math.abs(item.quantity);

    if (absQty > 1) {
      const newQty = isReturn ? item.quantity + 1 : item.quantity - 1;
      const calculated = calculateLineItem(
        item.unit_price,
        newQty,
        item.discount_type,
        item.discount_value,
        item.tax_rate ?? taxRate,
        taxEnabled,
        item.promo_qty,
        item.promo_price,
        item.is_promo_active
      );

      currentItems[index] = {
        ...item,
        quantity: newQty,
        discount_amount: calculated.discountAmount,
        tax_amount: calculated.taxAmount,
        line_subtotal: calculated.subtotal,
        line_total: calculated.total,
        promo_savings: calculated.promoSavings,
        bundles_applied: calculated.bundlesApplied,
      };

      set({ items: currentItems });
    } else {
      // Remove row completely
      currentItems.splice(index, 1);
      const hasRemainingReturns = currentItems.some((i) => i.is_return || i.quantity < 0);
      set({
        items: currentItems,
        exchangeInvoiceNumber: hasRemainingReturns ? get().exchangeInvoiceNumber : null,
      });
    }
  },

  addReturnItemFromInvoice: (item: ReturnItemInput, originalInvoiceNumber: string) => {
    const returnQty = -Math.abs(item.quantity);
    const effectiveTaxRate = item.tax_rate ?? 15;
    const calculated = calculateLineItem(
      item.unit_price,
      returnQty,
      'PERCENTAGE',
      0,
      effectiveTaxRate,
      true
    );

    const returnItem: CartItem = {
      product_id: item.product_id,
      sku: item.sku || `PROD-${item.product_id}`,
      barcode: item.barcode || '',
      name_ar: item.name_ar,
      name_en: item.name_en,
      unit_price: item.unit_price,
      cost_price: item.cost_price || 0,
      quantity: returnQty,
      stock_quantity: 999,
      track_inventory: 1,
      tax_rate: effectiveTaxRate,
      discount_type: 'PERCENTAGE',
      discount_value: 0,
      discount_amount: calculated.discountAmount,
      tax_amount: calculated.taxAmount,
      line_subtotal: calculated.subtotal,
      line_total: calculated.total,
      promo_savings: 0,
      bundles_applied: 0,
      is_return: true,
    };

    const currentItems = [...get().items];
    // Append to bottom (chronological order)
    set({
      items: [...currentItems, returnItem],
      exchangeInvoiceNumber: originalInvoiceNumber,
      isReturnMode: false,
    });
  },

  addProductToCart: (product, quantity = 1, taxRate = 15, taxEnabled = true) => {
    const isReturn = get().isReturnMode;
    const baseQty = Math.max(1, Math.floor(Number(quantity) || 1));
    const qtyToAdd = isReturn ? -baseQty : baseQty;

    const currentItems = [...get().items];
    const existingIndex = currentItems.findIndex(
      (i) => i.product_id === product.id && Boolean(i.is_return) === isReturn
    );

    if (existingIndex >= 0) {
      const existing = currentItems[existingIndex];
      // Increment existing quantity
      const newQty = Number(existing.quantity) + qtyToAdd;

      // Check stock if tracked (only for normal sales, not returns)
      if (!isReturn && product.track_inventory === 1 && newQty > product.stock_quantity) {
        return {
          success: false,
          message: `المتوفر فقط ${product.stock_quantity} قطعة / Only ${product.stock_quantity} available in stock`,
        };
      }

      const calculated = calculateLineItem(
        existing.unit_price,
        newQty,
        existing.discount_type,
        existing.discount_value,
        existing.tax_rate,
        taxEnabled,
        existing.promo_qty,
        existing.promo_price,
        existing.is_promo_active
      );

      currentItems[existingIndex] = {
        ...existing,
        quantity: newQty,
        discount_amount: calculated.discountAmount,
        tax_amount: calculated.taxAmount,
        line_subtotal: calculated.subtotal,
        line_total: calculated.total,
        promo_savings: calculated.promoSavings,
        bundles_applied: calculated.bundlesApplied,
      };

      set({ items: currentItems });
      return { success: true };
    } else {
      // Check stock if tracked (only for normal sales)
      if (!isReturn && product.track_inventory === 1 && baseQty > product.stock_quantity) {
        return {
          success: false,
          message: `المتوفر فقط ${product.stock_quantity} قطعة / Only ${product.stock_quantity} available in stock`,
        };
      }

      const effectiveTaxRate = product.tax_rate ?? taxRate;
      const calculated = calculateLineItem(
        product.selling_price,
        qtyToAdd,
        'PERCENTAGE',
        0,
        effectiveTaxRate,
        taxEnabled,
        product.promo_qty,
        product.promo_price,
        product.is_promo_active
      );

      const newItem: CartItem = {
        product_id: product.id,
        sku: product.sku,
        barcode: product.primary_barcode || (product.barcodes && product.barcodes[0]?.barcode) || '',
        name_ar: product.name_ar,
        name_en: product.name_en,
        unit_price: product.selling_price,
        cost_price: product.cost_price,
        quantity: qtyToAdd,
        stock_quantity: product.stock_quantity,
        track_inventory: product.track_inventory,
        tax_rate: effectiveTaxRate,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: calculated.discountAmount,
        tax_amount: calculated.taxAmount,
        line_subtotal: calculated.subtotal,
        line_total: calculated.total,
        promo_qty: product.promo_qty,
        promo_price: product.promo_price,
        is_promo_active: product.is_promo_active,
        promo_savings: calculated.promoSavings,
        bundles_applied: calculated.bundlesApplied,
        is_return: isReturn,
      };

      // Append to the bottom of the list (chronological order)
      set({ items: [...currentItems, newItem] });
      return { success: true };
    }
  },

  updateQuantity: (productId, quantity, isReturn, taxRate = 15, taxEnabled = true) => {
    if (quantity === 0) {
      const remaining = get().items.filter(
        (i) => !(i.product_id === productId && (isReturn === undefined || Boolean(i.is_return) === isReturn))
      );
      const hasRemainingReturns = remaining.some((i) => i.is_return || i.quantity < 0);
      set({
        items: remaining,
        exchangeInvoiceNumber: hasRemainingReturns ? get().exchangeInvoiceNumber : null,
      });
      return;
    }

    const currentItems = get().items.map((item) => {
      if (item.product_id === productId && (isReturn === undefined || Boolean(item.is_return) === isReturn)) {
        const effectiveTaxRate = item.tax_rate ?? taxRate;
        const calculated = calculateLineItem(
          item.unit_price,
          quantity,
          item.discount_type,
          item.discount_value,
          effectiveTaxRate,
          taxEnabled,
          item.promo_qty,
          item.promo_price,
          item.is_promo_active
        );
        return {
          ...item,
          quantity,
          discount_amount: calculated.discountAmount,
          tax_amount: calculated.taxAmount,
          line_subtotal: calculated.subtotal,
          line_total: calculated.total,
          promo_savings: calculated.promoSavings,
          bundles_applied: calculated.bundlesApplied,
        };
      }
      return item;
    });

    set({ items: currentItems });
  },

  updateItemDiscount: (productId, type, value, _taxRate, taxEnabled = true) => {
    const currentItems = get().items.map((item) => {
      if (item.product_id === productId) {
        const calculated = calculateLineItem(
          item.unit_price,
          item.quantity,
          type,
          value,
          item.tax_rate,
          taxEnabled,
          item.promo_qty,
          item.promo_price,
          item.is_promo_active
        );
        return {
          ...item,
          discount_type: type,
          discount_value: value,
          discount_amount: calculated.discountAmount,
          tax_amount: calculated.taxAmount,
          line_subtotal: calculated.subtotal,
          line_total: calculated.total,
          promo_savings: calculated.promoSavings,
          bundles_applied: calculated.bundlesApplied,
        };
      }
      return item;
    });

    set({ items: currentItems });
  },

  setInvoiceDiscount: (type, value) => {
    set({
      invoiceDiscountType: type,
      invoiceDiscountValue: Math.max(0, value),
    });
  },

  removeItem: (productId) => {
    const remaining = get().items.filter((i) => i.product_id !== productId);
    const hasRemainingReturns = remaining.some((i) => i.is_return || i.quantity < 0);
    set({
      items: remaining,
      exchangeInvoiceNumber: hasRemainingReturns ? get().exchangeInvoiceNumber : null,
    });
  },

  clearCart: () => {
    set({
      items: [],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      isReturnMode: false,
      exchangeInvoiceNumber: null,
    });
  },

  holdCurrentSale: (customerNote) => {
    const { items, invoiceDiscountType, invoiceDiscountValue, heldSales, exchangeInvoiceNumber } = get();
    if (items.length === 0) return false;

    const newHeld: HeldSale = {
      id: `HOLD-${Date.now()}`,
      heldAt: new Date().toLocaleTimeString(useI18nStore.getState().language === 'ar' ? 'ar-JO' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      customerNote:
        customerNote ||
        (exchangeInvoiceNumber
          ? trNow(`استبدال عن ${exchangeInvoiceNumber}`, `Exchange for ${exchangeInvoiceNumber}`)
          : trNow(`فاتورة معلقة (${items.length} أصناف)`, `Held invoice (${items.length} items)`)),
      items: [...items],
      invoiceDiscountType,
      invoiceDiscountValue,
    };

    set({
      heldSales: [newHeld, ...heldSales],
      items: [],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      isReturnMode: false,
      exchangeInvoiceNumber: null,
    });

    return true;
  },

  recallHeldSale: (heldSaleId) => {
    const { heldSales } = get();
    const held = heldSales.find((h) => h.id === heldSaleId);
    if (!held) return false;

    set({
      items: held.items,
      invoiceDiscountType: held.invoiceDiscountType,
      invoiceDiscountValue: held.invoiceDiscountValue,
      heldSales: heldSales.filter((h) => h.id !== heldSaleId),
      isReturnMode: false,
    });

    return true;
  },

  removeHeldSale: (heldSaleId) => {
    set({ heldSales: get().heldSales.filter((h) => h.id !== heldSaleId) });
  },

  getTotals: (taxRate = 15, taxEnabled = true) => {
    const { items, invoiceDiscountType, invoiceDiscountValue } = get();
    return calculateCartTotals(items, invoiceDiscountType, invoiceDiscountValue, taxRate, taxEnabled);
  },
}));
