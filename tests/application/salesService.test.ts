import { describe, it, expect, beforeEach } from 'vitest';
import { createDatabase, IDatabase } from '../../src/main/database/connection';
import { runMigrations } from '../../src/main/database/migrator';
import { seedDatabase } from '../../src/main/database/seed';
import { ProductRepository } from '../../src/infrastructure/repositories/productRepository';
import { SaleRepository } from '../../src/infrastructure/repositories/saleRepository';
import { SettingsRepository } from '../../src/infrastructure/repositories/settingsRepository';
import { SalesService } from '../../src/application/services/salesService';
import { CartItem } from '../../src/shared/types/models.types';

describe('SalesService & Critical Master POS Test Cases', () => {
  let db: IDatabase;
  let productRepo: ProductRepository;
  let saleRepo: SaleRepository;
  let settingsRepo: SettingsRepository;
  let salesService: SalesService;

  beforeEach(async () => {
    db = await createDatabase(':memory:');
    runMigrations(db);
    seedDatabase(db);

    productRepo = new ProductRepository(db);
    saleRepo = new SaleRepository(db);
    settingsRepo = new SettingsRepository(db);
    salesService = new SalesService(saleRepo, settingsRepo);

    // Default tests to 0% tax for clear round numbers unless testing tax
    settingsRepo.update({ tax_enabled: false, tax_rate: 0 });
  });

  // TEST 1 — Stock Deduction: Stock = 10, Sold = 2 -> Expected Stock = 8
  it('Test 1 — Stock Deduction: accurately deducts inventory upon completed sale', () => {
    const prod = productRepo.create({
      sku: 'TEST-DEDUCT',
      name_ar: 'منتج تجربة الخصم',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    const cartItems: CartItem[] = [
      {
        product_id: prod.id,
        sku: prod.sku,
        name_ar: prod.name_ar,
        unit_price: 10,
        cost_price: 5,
        quantity: 2,
        stock_quantity: 10,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: 20,
        line_total: 20,
      },
    ];

    const saleRes = salesService.createSale({
      userId: 1,
      items: cartItems,
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 20,
    });

    expect(saleRes.success).toBe(true);
    expect(saleRes.sale?.total_amount).toBe(20);

    // Verify stock is now 8
    const updatedProd = productRepo.getById(prod.id);
    expect(updatedProd?.stock_quantity).toBe(8);

    // Verify inventory audit transaction record was created
    const tx = db
      .prepare("SELECT * FROM inventory_transactions WHERE product_id = ? AND transaction_type = 'SALE'")
      .get(prod.id) as any;
    expect(tx).toBeDefined();
    expect(tx.quantity).toBe(2);
    expect(tx.previous_quantity).toBe(10);
    expect(tx.new_quantity).toBe(8);
  });

  // TEST 2 — Insufficient Stock: Stock = 2, Requested = 3 -> Expected = Sale rejected
  it('Test 2 — Insufficient Stock: rejects checkout when requested quantity exceeds available stock', () => {
    const prod = productRepo.create({
      sku: 'TEST-LOW-STOCK',
      name_ar: 'منتج قليل المخزون',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 2,
      track_inventory: 1,
      tax_rate: 0,
    });

    const cartItems: CartItem[] = [
      {
        product_id: prod.id,
        sku: prod.sku,
        name_ar: prod.name_ar,
        unit_price: 10,
        cost_price: 5,
        quantity: 3, // Requesting 3 when stock is only 2
        stock_quantity: 2,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: 30,
        line_total: 30,
      },
    ];

    const saleRes = salesService.createSale({
      userId: 1,
      items: cartItems,
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 30,
    });

    expect(saleRes.success).toBe(false);
    expect(saleRes.error).toContain('غير متوفرة');

    // Verify stock remains untouched at 2
    const currentProd = productRepo.getById(prod.id);
    expect(currentProd?.stock_quantity).toBe(2);
  });

  // TEST 3 — Cash Change: Total = 10, Paid = 15 -> Expected Change = 5
  it('Test 3 — Cash Change: accurately computes change for cash transactions', () => {
    const prod = productRepo.create({
      sku: 'TEST-CHANGE',
      name_ar: 'منتج حساب الفكة',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    const cartItems: CartItem[] = [
      {
        product_id: prod.id,
        sku: prod.sku,
        name_ar: prod.name_ar,
        unit_price: 10,
        cost_price: 5,
        quantity: 1,
        stock_quantity: 10,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: 10,
        line_total: 10,
      },
    ];

    const saleRes = salesService.createSale({
      userId: 1,
      items: cartItems,
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 15,
    });

    expect(saleRes.success).toBe(true);
    expect(saleRes.sale?.total_amount).toBe(10);
    expect(saleRes.sale?.paid_amount).toBe(15);
    expect(saleRes.sale?.change_amount).toBe(5);
  });

  // TEST 4 — Insufficient Cash: Total = 10, Paid = 5 -> Expected = Payment rejected
  it('Test 4 — Insufficient Cash: rejects sale when paid amount is less than total amount', () => {
    const prod = productRepo.create({
      sku: 'TEST-UNDERPAID',
      name_ar: 'منتج دفع ناقص',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    const cartItems: CartItem[] = [
      {
        product_id: prod.id,
        sku: prod.sku,
        name_ar: prod.name_ar,
        unit_price: 10,
        cost_price: 5,
        quantity: 1,
        stock_quantity: 10,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: 10,
        line_total: 10,
      },
    ];

    const saleRes = salesService.createSale({
      userId: 1,
      items: cartItems,
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 5, // Paid only 5 when total is 10
    });

    expect(saleRes.success).toBe(false);
    expect(saleRes.error).toContain('أقل من إجمالي الفاتورة');
  });

  // TEST 6 — Transaction Failure & Rollback:
  it('Test 6 — Transaction Failure: rolls back all changes if any error occurs in the transaction', () => {
    const prod1 = productRepo.create({
      sku: 'PROD-A',
      name_ar: 'منتج أ',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    const initialSalesCount = (db.prepare('SELECT count(*) as c FROM sales').get() as any).c;

    const cartItems: CartItem[] = [
      {
        product_id: prod1.id,
        sku: prod1.sku,
        name_ar: prod1.name_ar,
        unit_price: 10,
        cost_price: 5,
        quantity: 2,
        stock_quantity: 10,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: 20,
        line_total: 20,
      },
      {
        product_id: 999999, // Non-existent product ID
        sku: 'GHOST',
        name_ar: 'منتج غير موجود',
        unit_price: 10,
        cost_price: 5,
        quantity: 1,
        stock_quantity: 0,
        track_inventory: 1,
        tax_rate: 0,
        discount_type: 'PERCENTAGE',
        discount_value: 0,
        discount_amount: 0,
        tax_amount: 0,
        line_subtotal: 10,
        line_total: 10,
      },
    ];

    const saleRes = salesService.createSale({
      userId: 1,
      items: cartItems,
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 30,
    });

    expect(saleRes.success).toBe(false);

    // Verify ZERO sales were inserted
    const finalSalesCount = (db.prepare('SELECT count(*) as c FROM sales').get() as any).c;
    expect(finalSalesCount).toBe(initialSalesCount);

    // Verify prod1 stock was NOT deducted (atomic rollback preserved it at 10)
    const prod1After = productRepo.getById(prod1.id);
    expect(prod1After?.stock_quantity).toBe(10);
  });

  it('voids sale and restores inventory accurately', () => {
    const prod = productRepo.create({
      sku: 'TEST-VOID',
      name_ar: 'منتج تجربة الإلغاء',
      cost_price: 5,
      selling_price: 20,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    const saleRes = salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 20,
          cost_price: 5,
          quantity: 3,
          stock_quantity: 10,
          track_inventory: 1,
          tax_rate: 0,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 0,
          line_subtotal: 60,
          line_total: 60,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 60,
    });

    expect(saleRes.success).toBe(true);
    expect(productRepo.getById(prod.id)?.stock_quantity).toBe(7); // 10 - 3 = 7

    // Void the sale
    const voidRes = salesService.voidSale(saleRes.sale!.id, 'خطأ من الكاشير', 1);
    expect(voidRes.success).toBe(true);

    // Verify status is VOIDED
    const voidedSale = salesService.getById(saleRes.sale!.id);
    expect(voidedSale?.status).toBe('VOIDED');

    // Verify stock is restored back to 10
    expect(productRepo.getById(prod.id)?.stock_quantity).toBe(10);
  });

  it('handles sale with VAT tax calculation enabled (15% VAT)', () => {
    settingsRepo.update({ tax_enabled: true, tax_rate: 15 });

    const prod = productRepo.create({
      sku: 'TEST-VAT',
      name_ar: 'منتج خاضع للضريبة',
      cost_price: 10,
      selling_price: 100,
      initial_stock: 5,
      track_inventory: 1,
      tax_rate: 15,
    });

    const saleRes = salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 100,
          cost_price: 10,
          quantity: 1,
          stock_quantity: 5,
          track_inventory: 1,
          tax_rate: 15,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 15,
          line_subtotal: 100,
          line_total: 115,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 120, // 115 due, paid 120 -> 5 change
    });

    expect(saleRes.success).toBe(true);
    expect(saleRes.sale?.subtotal).toBe(100);
    expect(saleRes.sale?.tax_amount).toBe(15);
    expect(saleRes.sale?.total_amount).toBe(115);
    expect(saleRes.sale?.change_amount).toBe(5);
  });

  it('generates clean short numeric invoice numbers (e.g. 100001)', () => {
    const prod = productRepo.create({
      sku: 'TEST-NUM-INV',
      name_ar: 'منتج تجربة رقم الفاتورة',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    const saleRes = salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 10,
          cost_price: 5,
          quantity: 1,
          stock_quantity: 10,
          track_inventory: 1,
          tax_rate: 0,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 0,
          line_subtotal: 10,
          line_total: 10,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 10,
    });

    expect(saleRes.success).toBe(true);
    expect(saleRes.sale?.invoice_number).toMatch(/^\d{6}$/);
  });

  it('safely clears demo sales while preserving products and stock', () => {
    const prod = productRepo.create({
      sku: 'TEST-PRESERVED',
      name_ar: 'منتج محفوظ',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 10,
          cost_price: 5,
          quantity: 1,
          stock_quantity: 10,
          track_inventory: 1,
          tax_rate: 0,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 0,
          line_subtotal: 10,
          line_total: 10,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 10,
    });

    expect(saleRepo.getAll().length).toBeGreaterThan(0);

    const clearRes = salesService.clearSalesData();
    expect(clearRes.success).toBe(true);
    expect(saleRepo.getAll().length).toBe(0);

    // Products catalog preserved
    expect(productRepo.getById(prod.id)).toBeDefined();
  });

  it('dynamically binds the cashier display name on the created sale and receipt', () => {
    const prod = productRepo.create({
      sku: 'TEST-CASHIER-BIND',
      name_ar: 'منتج اختبار الكاشير',
      cost_price: 2,
      selling_price: 5,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    const res = salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 5,
          cost_price: 2,
          quantity: 1,
          stock_quantity: 10,
          track_inventory: 1,
          tax_rate: 0,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 0,
          line_subtotal: 5,
          line_total: 5,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 5,
    });

    expect(res.success).toBe(true);
    expect(res.sale?.user_display_name).toBe("Ala'a Hakim");
    expect(res.receiptData?.cashierName).toBe("Ala'a Hakim");
  });

  it('processes high-volume quantity sales accurately (e.g. 50 units in single stroke)', () => {
    const prod = productRepo.create({
      sku: 'BULK-ITEM',
      name_ar: 'مادة بيع بالجملة',
      cost_price: 0.5,
      selling_price: 1.0,
      initial_stock: 100,
      track_inventory: 1,
      tax_rate: 0,
    });

    const res = salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 1.0,
          cost_price: 0.5,
          quantity: 50,
          stock_quantity: 100,
          track_inventory: 1,
          tax_rate: 0,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 0,
          line_subtotal: 50.0,
          line_total: 50.0,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 50.0,
    });

    expect(res.success).toBe(true);
    expect(res.sale?.total_amount).toBe(50.0);
    const updatedProd = productRepo.getById(prod.id);
    expect(updatedProd?.stock_quantity).toBe(50); // 100 - 50 = 50
  });

  it('correctly resolves paymentMethod as clean string (نقداً / بطاقة) on receipts', () => {
    const prod = productRepo.create({
      sku: 'PAY-TEST',
      name_ar: 'منتج اختبار الدفع',
      cost_price: 1,
      selling_price: 2,
      initial_stock: 10,
      track_inventory: 1,
      tax_rate: 0,
    });

    // Test with standard CASH
    const cashRes = salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 2,
          cost_price: 1,
          quantity: 1,
          stock_quantity: 10,
          track_inventory: 1,
          tax_rate: 0,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 0,
          line_subtotal: 2,
          line_total: 2,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CASH',
      paidAmount: 2,
    });

    expect(cashRes.success).toBe(true);
    expect(cashRes.receiptData?.paymentMethod).toBe('نقداً');

    // Test with CARD
    const cardRes = salesService.createSale({
      userId: 1,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 2,
          cost_price: 1,
          quantity: 1,
          stock_quantity: 9,
          track_inventory: 1,
          tax_rate: 0,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_amount: 0,
          line_subtotal: 2,
          line_total: 2,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CARD',
      paidAmount: 2,
    });

    expect(cardRes.success).toBe(true);
    expect(cardRes.receiptData?.paymentMethod).toBe('بطاقة مدى / ائتمان');
  });
});
