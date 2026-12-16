import { IDatabase } from '../../main/database/connection';
import { Sale, SaleItem, Payment, SaleStatus } from '../../shared/types/models.types';
import { CreateSaleInput } from '../../shared/types/ipc.types';
import { calculateCartTotals, calculateCashChange, roundMoney } from '../../domain/calculationEngine';
import { formatInvoiceNumber } from '../../domain/invoiceNumberGenerator';

export class SaleRepository {
  constructor(private db: IDatabase) {}

  /**
   * Complete transactional sale creation.
   * Atomically validates stock, inserts sale + snapshots + payment,
   * deducts stock, and records inventory transaction audit.
   */
  createSale(input: CreateSaleInput): Sale {
    const saleTx = this.db.transaction(() => {
      if (!input.items || input.items.length === 0) {
        throw new Error('لا توجد عناصر في سلة الشراء / Cart is empty');
      }

      const taxRateSetting = this.db
        .prepare("SELECT value FROM settings WHERE key = 'tax_rate'")
        .get() as { value: string } | undefined;
      const taxEnabledSetting = this.db
        .prepare("SELECT value FROM settings WHERE key = 'tax_enabled'")
        .get() as { value: string } | undefined;
      const allowNegSetting = this.db
        .prepare("SELECT value FROM settings WHERE key = 'allow_negative_stock'")
        .get() as { value: string } | undefined;
      const prefixSetting = this.db
        .prepare("SELECT value FROM settings WHERE key = 'invoice_prefix'")
        .get() as { value: string } | undefined;

      const taxRate = parseFloat(taxRateSetting?.value || '15');
      const taxEnabled = taxEnabledSetting?.value !== 'false';
      const allowNegativeStock = allowNegSetting?.value === 'true';
      const invoicePrefix = prefixSetting?.value || '';

      // 2. Validate items & stock
      for (const item of input.items) {
        const prod = this.db
          .prepare('SELECT id, name_ar, stock_quantity, track_inventory, active FROM products WHERE id = ?')
          .get(item.product_id) as
          | { id: number; name_ar: string; stock_quantity: number; track_inventory: number; active: number }
          | undefined;

        if (!prod || prod.active === 0) {
          throw new Error(`المنتج [${item.name_ar}] غير متوفر أو تم تعطيله / Product is unavailable`);
        }

        if (prod.track_inventory === 1 && !allowNegativeStock) {
          if (prod.stock_quantity < item.quantity) {
            throw new Error(
              `الكمية المطلوبة من [${prod.name_ar}] (${item.quantity}) غير متوفرة. المتبقي: ${prod.stock_quantity} / Not enough stock for [${prod.name_ar}] (${item.quantity} requested). Remaining: ${prod.stock_quantity}`
            );
          }
        }
      }

      // 3. Calculate financial totals
      const totals = calculateCartTotals(
        input.items,
        input.invoiceDiscountType,
        input.invoiceDiscountValue,
        taxRate,
        taxEnabled
      );

      // 4. Validate payment & customer
      let paidAmount = roundMoney(input.paidAmount);
      let changeAmount = 0;
      let debtAmount = 0;
      let customerRow: { id: number; name: string; phone: string; current_debt_balance: number } | null = null;

      if (input.paymentMethod === 'CREDIT') {
        if (!input.customerId) {
          throw new Error('يجب تحديد العميل لإتمام عملية البيع الآجل / Customer is required for credit sale');
        }

        customerRow = this.db
          .prepare('SELECT id, name, phone, current_debt_balance FROM customers WHERE id = ?')
          .get(input.customerId) as any;

        if (!customerRow) {
          throw new Error('العميل المحدد غير موجود في النظام / Selected customer not found');
        }

        paidAmount = Math.max(0, Math.min(paidAmount, totals.grandTotal));
        debtAmount = roundMoney(totals.grandTotal - paidAmount);
        changeAmount = 0;
      } else if (input.paymentMethod === 'CASH') {
        const cashValidation = calculateCashChange(totals.grandTotal, paidAmount);
        if (!cashValidation.isValid) {
          throw new Error(
            `المبلغ المدفوع (${paidAmount}) أقل من إجمالي الفاتورة (${totals.grandTotal}) / Insufficient cash payment`
          );
        }
        changeAmount = cashValidation.change;
        debtAmount = 0;
      } else {
        // CARD or other electronic payment
        paidAmount = totals.grandTotal;
        changeAmount = 0;
        debtAmount = 0;
      }

      // If customer is selected for cash/card as well, fetch details
      if (!customerRow && input.customerId) {
        customerRow = this.db
          .prepare('SELECT id, name, phone, current_debt_balance FROM customers WHERE id = ?')
          .get(input.customerId) as any;
      }

      // 5. Generate unique pure 6-digit invoice number
      const countRes = this.db.prepare('SELECT COUNT(*) as count FROM sales').get() as { count: number };
      const nextSequence = countRes.count + 1;
      const invoiceNumber = formatInvoiceNumber(invoicePrefix, nextSequence);

      // If credit sale generated debt, update customer balance and ledger
      if (customerRow && debtAmount > 0) {
        const prevBal = roundMoney(customerRow.current_debt_balance);
        const newBal = roundMoney(prevBal + debtAmount);

        this.db.prepare(`
          UPDATE customers 
          SET current_debt_balance = ?, updated_at = CURRENT_TIMESTAMP 
          WHERE id = ?
        `).run(newBal, customerRow.id);

        this.db.prepare(`
          INSERT INTO customer_transactions (
            customer_id, transaction_type, amount, previous_balance, new_balance,
            payment_method, reference_id, user_id, user_display_name, notes
          ) VALUES (?, 'CREDIT_SALE', ?, ?, ?, 'CREDIT', ?, ?, ?, ?)
        `).run(
          customerRow.id,
          debtAmount,
          prevBal,
          newBal,
          invoiceNumber,
          input.userId,
          input.userDisplayName || null,
          `فاتورة بيع آجل رقم #${invoiceNumber}`
        );
      }

      // 6. Insert Sale Record
      const insertSale = this.db.prepare(`
        INSERT INTO sales (
          invoice_number, user_id, customer_id, customer_name_snapshot,
          customer_phone_snapshot, subtotal, discount_amount,
          invoice_discount_type, invoice_discount_value, tax_amount,
          total_amount, paid_amount, change_amount, debt_amount,
          payment_method, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)
      `);

      const saleInfo = insertSale.run(
        invoiceNumber,
        input.userId,
        customerRow?.id || null,
        customerRow?.name || input.customerName || null,
        customerRow?.phone || input.customerPhone || null,
        totals.subtotal,
        totals.totalDiscount,
        input.invoiceDiscountType,
        input.invoiceDiscountValue,
        totals.taxTotal,
        totals.grandTotal,
        paidAmount,
        changeAmount,
        debtAmount,
        input.paymentMethod,
        input.notes || null
      );

      const saleId = Number(saleInfo.lastInsertRowid);

      // 7. Insert Sale Items (Snapshots) and Deduct Inventory
      const insertSaleItem = this.db.prepare(`
        INSERT INTO sale_items (
          sale_id, product_id, product_name_snapshot, barcode_snapshot,
          unit_price, cost_price_snapshot, quantity, discount_type,
          discount_value, discount_amount, tax_rate, tax_amount,
          subtotal, total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const updateStock = this.db.prepare(`
        UPDATE products SET stock_quantity = stock_quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `);

      const insertTx = this.db.prepare(`
        INSERT INTO inventory_transactions (
          product_id, transaction_type, quantity, previous_quantity, new_quantity,
          reference_type, reference_id, user_id, note
        ) VALUES (?, 'SALE', ?, ?, ?, 'SALE_INVOICE', ?, ?, ?)
      `);

      for (const item of input.items) {
        const prod = this.db
          .prepare('SELECT stock_quantity, cost_price FROM products WHERE id = ?')
          .get(item.product_id) as { stock_quantity: number; cost_price: number };

        const prevStock = prod.stock_quantity;
        const newStock = prevStock - item.quantity;

        insertSaleItem.run(
          saleId,
          item.product_id,
          item.name_ar,
          item.barcode || null,
          item.unit_price,
          prod.cost_price || item.cost_price || 0,
          item.quantity,
          item.discount_type,
          item.discount_value,
          item.discount_amount,
          item.tax_rate,
          item.tax_amount,
          item.line_subtotal,
          item.line_total
        );

        if (item.track_inventory === 1) {
          updateStock.run(item.quantity, item.product_id);

          insertTx.run(
            item.product_id,
            item.quantity,
            prevStock,
            newStock,
            String(saleId),
            input.userId,
            `Sale ${invoiceNumber}`
          );
        }
      }

      // 8. Insert Payment Record
      this.db
        .prepare(`
          INSERT INTO payments (sale_id, payment_method, amount, reference)
          VALUES (?, ?, ?, ?)
        `)
        .run(saleId, input.paymentMethod, paidAmount, invoiceNumber);

      // 9. Audit Log
      this.db
        .prepare(`
          INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_value)
          VALUES (?, 'SALE_COMPLETED', 'SALE', ?, ?)
        `)
        .run(
          input.userId,
          String(saleId),
          JSON.stringify({
            invoiceNumber,
            grandTotal: totals.grandTotal,
            paymentMethod: input.paymentMethod,
          })
        );

      return this.getById(saleId)!;
    });

    return saleTx();
  }

  getById(id: number): Sale | null {
    const sql = `
      SELECT s.*, u.display_name as user_display_name
      FROM sales s
      LEFT JOIN users u ON s.user_id = u.id
      WHERE s.id = ?
    `;
    const row = this.db.prepare(sql).get(id) as any;
    if (!row) return null;
    return this.mapRowToSale(row);
  }

  getByInvoiceNumber(invoiceNumber: string): Sale | null {
    const q = invoiceNumber.trim();
    const sql = `
      SELECT s.*, u.display_name as user_display_name
      FROM sales s
      LEFT JOIN users u ON s.user_id = u.id
      WHERE s.invoice_number = ?
         OR s.invoice_number LIKE ?
      ORDER BY s.id DESC
      LIMIT 1
    `;
    const row = this.db.prepare(sql).get(q, `%${q}`) as any;
    if (!row) return null;
    return this.mapRowToSale(row);
  }

  getAll(options?: {
    startDate?: string;
    endDate?: string;
    paymentMethod?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Sale[] {
    let sql = `
      SELECT s.*, u.display_name as user_display_name
      FROM sales s
      LEFT JOIN users u ON s.user_id = u.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (options?.startDate) {
      sql += ` AND s.created_at >= ?`;
      params.push(options.startDate);
    }
    if (options?.endDate) {
      sql += ` AND s.created_at <= ?`;
      params.push(options.endDate);
    }
    if (options?.paymentMethod) {
      sql += ` AND s.payment_method = ?`;
      params.push(options.paymentMethod);
    }
    if (options?.status) {
      sql += ` AND s.status = ?`;
      params.push(options.status);
    }

    sql += ` ORDER BY s.created_at DESC LIMIT ? OFFSET ?`;
    params.push(options?.limit ?? 50, options?.offset ?? 0);

    const rows = this.db.prepare(sql).all(...params) as any[];
    return rows.map((r) => this.mapRowToSale(r));
  }

  voidSale(saleId: number, reason: string, userId: number): void {
    const voidTx = this.db.transaction(() => {
      const sale = this.getById(saleId);
      if (!sale) {
        throw new Error('الفاتورة غير موجودة / Sale not found');
      }

      if (sale.status === 'VOIDED') {
        throw new Error('تم إلغاء هذه الفاتورة مسبقاً / Sale already voided');
      }

      this.db
        .prepare("UPDATE sales SET status = 'VOIDED', notes = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
        .run(reason || 'Voided by user', saleId);

      if (sale.items) {
        for (const item of sale.items) {
          const prod = this.db
            .prepare('SELECT stock_quantity, track_inventory FROM products WHERE id = ?')
            .get(item.product_id) as { stock_quantity: number; track_inventory: number } | undefined;

          if (prod && prod.track_inventory === 1) {
            const prevStock = prod.stock_quantity;
            const newStock = prevStock + item.quantity;

            this.db
              .prepare('UPDATE products SET stock_quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
              .run(newStock, item.product_id);

            this.db
              .prepare(`
                INSERT INTO inventory_transactions (
                  product_id, transaction_type, quantity, previous_quantity, new_quantity,
                  reference_type, reference_id, user_id, note
                ) VALUES (?, 'SALE_RETURN', ?, ?, ?, 'VOID_INVOICE', ?, ?, ?)
              `)
              .run(
                item.product_id,
                item.quantity,
                prevStock,
                newStock,
                String(saleId),
                userId,
                `Voided invoice ${sale.invoice_number}: ${reason}`
              );
          }
        }
      }

      this.db
        .prepare(`
          INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_value, new_value)
          VALUES (?, 'SALE_VOIDED', 'SALE', ?, 'COMPLETED', ?)
        `)
        .run(userId, String(saleId), reason);
    });

    voidTx();
  }

  clearSalesData(): { success: boolean; count: number } {
    const tx = this.db.transaction(() => {
      const countRes = this.db.prepare('SELECT COUNT(*) as count FROM sales').get() as { count: number };
      this.db.prepare('DELETE FROM sale_items').run();
      this.db.prepare('DELETE FROM payments').run();
      this.db.prepare('DELETE FROM sales').run();
      this.db.prepare("DELETE FROM inventory_transactions WHERE transaction_type = 'SALE'").run();
      return { success: true, count: countRes ? countRes.count : 0 };
    });

    return tx();
  }

  private mapRowToSale(row: any): Sale {
    const items = this.db
      .prepare('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id ASC')
      .all(row.id) as SaleItem[];

    const payments = this.db
      .prepare('SELECT * FROM payments WHERE sale_id = ? ORDER BY id ASC')
      .all(row.id) as Payment[];

    return {
      id: row.id,
      invoice_number: row.invoice_number,
      user_id: row.user_id,
      user_display_name: row.user_display_name,
      customer_id: row.customer_id || null,
      customer_name_snapshot: row.customer_name_snapshot || null,
      customer_phone_snapshot: row.customer_phone_snapshot || null,
      subtotal: Number(row.subtotal),
      discount_amount: Number(row.discount_amount),
      invoice_discount_type: row.invoice_discount_type,
      invoice_discount_value: Number(row.invoice_discount_value || 0),
      tax_amount: Number(row.tax_amount),
      total_amount: Number(row.total_amount),
      paid_amount: Number(row.paid_amount),
      change_amount: Number(row.change_amount),
      debt_amount: Number(row.debt_amount || 0),
      payment_method: row.payment_method,
      status: row.status as SaleStatus,
      notes: row.notes,
      items,
      payments,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }
}
