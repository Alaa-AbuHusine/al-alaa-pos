import { describe, it, expect, beforeEach } from 'vitest';
import { createDatabase, IDatabase } from '../../src/main/database/connection';
import { runMigrations } from '../../src/main/database/migrator';
import { seedDatabase } from '../../src/main/database/seed';
import { CustomerRepository } from '../../src/infrastructure/repositories/customerRepository';
import { CustomerService } from '../../src/application/services/customerService';
import { SaleRepository } from '../../src/infrastructure/repositories/saleRepository';
import { SettingsRepository } from '../../src/infrastructure/repositories/settingsRepository';
import { SalesService } from '../../src/application/services/salesService';

import { ProductRepository } from '../../src/infrastructure/repositories/productRepository';

describe('CustomerService & Credit Sales / Debt Ledger', () => {
  let db: IDatabase;
  let productRepo: ProductRepository;
  let customerRepo: CustomerRepository;
  let customerService: CustomerService;
  let saleRepo: SaleRepository;
  let settingsRepo: SettingsRepository;
  let salesService: SalesService;

  beforeEach(async () => {
    db = await createDatabase(':memory:');
    runMigrations(db);
    seedDatabase(db);

    productRepo = new ProductRepository(db);
    customerRepo = new CustomerRepository(db);
    customerService = new CustomerService(customerRepo);
    saleRepo = new SaleRepository(db);
    settingsRepo = new SettingsRepository(db);
    salesService = new SalesService(saleRepo, settingsRepo);

    settingsRepo.update({ tax_enabled: false, tax_rate: 0 });
  });

  it('creates and retrieves a new customer', () => {
    const res = customerService.create(
      {
        name: 'صالح العمري',
        phone: '0798765432',
        initial_debt: 25.5,
        notes: 'عميل دائم',
      },
      1,
      "Ala'a Hakim"
    );

    expect(res.success).toBe(true);
    expect(res.customer).toBeDefined();
    expect(res.customer?.name).toBe('صالح العمري');
    expect(res.customer?.phone).toBe('0798765432');
    expect(res.customer?.current_debt_balance).toBe(25.5);

    const transactions = customerService.getTransactions(res.customer!.id);
    expect(transactions.length).toBe(1);
    expect(transactions[0].transaction_type).toBe('ADJUSTMENT');
    expect(transactions[0].amount).toBe(25.5);
  });

  it('prevents duplicate phone numbers for customers', () => {
    customerService.create({ name: 'عميل 1', phone: '0791111111' });
    const duplicate = customerService.create({ name: 'عميل 2', phone: '0791111111' });

    expect(duplicate.success).toBe(false);
    expect(duplicate.error).toContain('يوجد عميل مسجل مسبقاً');
  });

  it('registers partial and full debt payments, correctly decreasing customer balance', () => {
    const createRes = customerService.create({
      name: 'طارق الزعبي',
      phone: '0792222222',
      initial_debt: 100.0,
    });
    const customer = createRes.customer!;

    // 1. Partial payment of 40 JD
    const pay1 = customerService.registerPayment({
      customerId: customer.id,
      amount: 40.0,
      paymentMethod: 'CASH',
      notes: 'دفعة أولى نقداً',
      userId: 1,
      userDisplayName: "Ala'a Hakim",
    });

    expect(pay1.success).toBe(true);
    expect(pay1.customer?.current_debt_balance).toBe(60.0);
    expect(pay1.transaction?.previous_balance).toBe(100.0);
    expect(pay1.transaction?.new_balance).toBe(60.0);

    // 2. Full remaining payment of 60 JD
    const pay2 = customerService.registerPayment({
      customerId: customer.id,
      amount: 60.0,
      paymentMethod: 'CARD',
      notes: 'سداد كامل الرصيد بالبطاقة',
      userId: 1,
      userDisplayName: "Ala'a Hakim",
    });

    expect(pay2.success).toBe(true);
    expect(pay2.customer?.current_debt_balance).toBe(0.0);

    const history = customerService.getTransactions(customer.id);
    expect(history.length).toBe(3); // Initial + Pay1 + Pay2
  });

  it('processes a credit sale (آجل) in POS and updates customer balance and ledger automatically', () => {
    // 1. Create a test product
    const prod = productRepo.create({
      sku: 'TEST-CREDIT',
      name_ar: 'منتج تجريبي',
      cost_price: 3.0,
      selling_price: 5.0,
      initial_stock: 20,
      track_inventory: 1,
      tax_rate: 0,
    });

    // 2. Create a customer with 0 initial debt
    const createRes = customerService.create({
      name: 'محمود خليل',
      phone: '0793333333',
    });
    const customer = createRes.customer!;
    expect(customer.current_debt_balance).toBe(0);

    // 3. Execute Credit Sale of 10.00 JD total with 2.00 JD down payment
    const saleRes = salesService.createSale({
      userId: 1,
      userDisplayName: "Ala'a Hakim",
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      items: [
        {
          product_id: prod.id,
          sku: prod.sku,
          name_ar: prod.name_ar,
          unit_price: 5.0,
          quantity: 2,
          discount_type: 'PERCENTAGE',
          discount_value: 0,
          discount_amount: 0,
          tax_rate: 0,
          tax_amount: 0,
          line_subtotal: 10.0,
          line_total: 10.0,
          track_inventory: 1,
        },
      ],
      invoiceDiscountType: 'PERCENTAGE',
      invoiceDiscountValue: 0,
      paymentMethod: 'CREDIT',
      paidAmount: 2.0, // 2 JD down payment, 8 JD debt
    });

    if (!saleRes.success) {
      console.log('CREATE SALE ERROR:', saleRes.error);
    }
    expect(saleRes.success).toBe(true);
    expect(saleRes.sale).toBeDefined();
    expect(saleRes.sale?.invoice_number).toMatch(/^\d{6}$/); // Pure 6-digit number
    expect(saleRes.sale?.debt_amount).toBe(8.0);
    expect(saleRes.sale?.paid_amount).toBe(2.0);
    expect(saleRes.sale?.customer_id).toBe(customer.id);

    // Verify receipt has customer name, phone, and 6-digit invoice
    expect(saleRes.receiptData?.customerName).toBe('محمود خليل');
    expect(saleRes.receiptData?.customerPhone).toBe('0793333333');
    expect(saleRes.receiptData?.debtAmount).toBe(8.0);
    expect(saleRes.receiptData?.invoiceNumber).toMatch(/^\d{6}$/);
    expect(saleRes.receiptData?.footerMessageAr).toContain('شكراً لاختياركم');

    // 3. Verify Customer balance increased by 8.00 JD
    const updatedCustomer = customerService.getById(customer.id)!;
    expect(updatedCustomer.current_debt_balance).toBe(8.0);

    // 4. Verify transaction in customer ledger
    const txs = customerService.getTransactions(customer.id);
    expect(txs.length).toBe(1);
    expect(txs[0].transaction_type).toBe('CREDIT_SALE');
    expect(txs[0].amount).toBe(8.0);
    expect(txs[0].new_balance).toBe(8.0);
    expect(txs[0].reference_id).toBe(saleRes.sale?.invoice_number);
  });
});
