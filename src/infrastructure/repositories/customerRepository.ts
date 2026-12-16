import { IDatabase } from '../../main/database/connection';
import { Customer, CustomerTransaction, Sale } from '../../shared/types/models.types';
import { CreateCustomerInput, UpdateCustomerInput, CustomerPaymentInput } from '../../shared/types/ipc.types';
import { roundMoney } from '../../domain/calculationEngine';

export class CustomerRepository {
  constructor(private db: IDatabase) {}

  getAll(search?: string): Customer[] {
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      return this.db
        .prepare(
          `SELECT * FROM customers 
           WHERE name LIKE ? OR phone LIKE ? 
           ORDER BY current_debt_balance DESC, name ASC`
        )
        .all(q, q) as Customer[];
    }
    return this.db
      .prepare('SELECT * FROM customers ORDER BY current_debt_balance DESC, name ASC')
      .all() as Customer[];
  }

  getById(id: number): Customer | null {
    const row = this.db.prepare('SELECT * FROM customers WHERE id = ?').get(id) as Customer | undefined;
    return row || null;
  }

  getByPhone(phone: string): Customer | null {
    const row = this.db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone.trim()) as Customer | undefined;
    return row || null;
  }

  search(query: string): Customer[] {
    if (!query || !query.trim()) {
      return this.getAll();
    }
    const q = `%${query.trim()}%`;
    return this.db
      .prepare(
        `SELECT * FROM customers 
         WHERE name LIKE ? OR phone LIKE ? 
         ORDER BY current_debt_balance DESC, name ASC LIMIT 20`
      )
      .all(q, q) as Customer[];
  }

  create(data: CreateCustomerInput, userId?: number, userDisplayName?: string): Customer {
    const createTx = this.db.transaction(() => {
      const cleanName = data.name.trim();
      const cleanPhone = data.phone.trim();
      const initialDebt = roundMoney(Math.max(0, data.initial_debt || 0));

      const existing = this.getByPhone(cleanPhone);
      if (existing) {
        throw new Error(`يوجد عميل مسجل مسبقاً بهذا الرقم (${cleanPhone}) / Phone number already exists`);
      }

      const insertStmt = this.db.prepare(`
        INSERT INTO customers (name, phone, current_debt_balance, notes)
        VALUES (?, ?, ?, ?)
      `);

      const res = insertStmt.run(cleanName, cleanPhone, initialDebt, data.notes || null);
      const customerId = Number(res.lastInsertRowid);

      if (initialDebt > 0) {
        this.db.prepare(`
          INSERT INTO customer_transactions (
            customer_id, transaction_type, amount, previous_balance, new_balance,
            payment_method, reference_id, user_id, user_display_name, notes
          ) VALUES (?, 'ADJUSTMENT', ?, 0, ?, 'CASH', 'INITIAL_BALANCE', ?, ?, 'رصيد دين افتتاحي عند التسجيل')
        `).run(customerId, initialDebt, initialDebt, userId || null, userDisplayName || null);
      }

      return this.getById(customerId)!;
    });

    return createTx();
  }

  update(data: UpdateCustomerInput): Customer {
    const cleanName = data.name.trim();
    const cleanPhone = data.phone.trim();

    const existingWithPhone = this.getByPhone(cleanPhone);
    if (existingWithPhone && existingWithPhone.id !== data.id) {
      throw new Error(`رقم الهاتف (${cleanPhone}) مستخدم لعميل آخر / Phone number belongs to another customer`);
    }

    this.db.prepare(`
      UPDATE customers 
      SET name = ?, phone = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(cleanName, cleanPhone, data.notes || null, data.id);

    const updated = this.getById(data.id);
    if (!updated) {
      throw new Error('العميل غير موجود / Customer not found');
    }
    return updated;
  }

  delete(id: number): void {
    const customer = this.getById(id);
    if (!customer) {
      throw new Error('العميل غير موجود / Customer not found');
    }

    if (customer.current_debt_balance > 0.001) {
      throw new Error(
        `لا يمكن حذف العميل لأنه مدين بمبلغ (${customer.current_debt_balance.toFixed(2)}). يجب تسديد الرصيد أولاً / Cannot delete a customer who owes ${customer.current_debt_balance.toFixed(2)}. Settle the balance first`
      );
    }

    this.db.prepare('DELETE FROM customers WHERE id = ?').run(id);
  }

  /**
   * Registers debt payment from a customer.
   * Atomically subtracts amount from current_debt_balance and inserts into customer_transactions.
   */
  registerPayment(data: CustomerPaymentInput): { transaction: CustomerTransaction; customer: Customer } {
    const paymentTx = this.db.transaction(() => {
      const customer = this.getById(data.customerId);
      if (!customer) {
        throw new Error('العميل غير موجود / Customer not found');
      }

      const payAmount = roundMoney(data.amount);
      if (payAmount <= 0) {
        throw new Error('مبلغ السداد يجب أن يكون أكبر من الصفر / Payment amount must be greater than 0');
      }

      const previousBalance = roundMoney(customer.current_debt_balance);
      const newBalance = roundMoney(Math.max(0, previousBalance - payAmount));

      // 1. Update customer current_debt_balance
      this.db.prepare(`
        UPDATE customers 
        SET current_debt_balance = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(newBalance, customer.id);

      // 2. Insert into customer_transactions
      const insertTx = this.db.prepare(`
        INSERT INTO customer_transactions (
          customer_id, transaction_type, amount, previous_balance, new_balance,
          payment_method, reference_id, user_id, user_display_name, notes
        ) VALUES (?, 'DEBT_PAYMENT', ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const refId = `PAY-${Date.now().toString().slice(-6)}`;
      const res = insertTx.run(
        customer.id,
        payAmount,
        previousBalance,
        newBalance,
        data.paymentMethod || 'CASH',
        refId,
        data.userId || null,
        data.userDisplayName || null,
        data.notes || 'تسديد دفعة دين'
      );

      const txRow = this.db
        .prepare('SELECT * FROM customer_transactions WHERE id = ?')
        .get(Number(res.lastInsertRowid)) as CustomerTransaction;

      const updatedCustomer = this.getById(customer.id)!;

      return { transaction: txRow, customer: updatedCustomer };
    });

    return paymentTx();
  }

  getTransactions(customerId: number): CustomerTransaction[] {
    return this.db
      .prepare(
        `SELECT * FROM customer_transactions 
         WHERE customer_id = ? 
         ORDER BY created_at DESC, id DESC`
      )
      .all(customerId) as CustomerTransaction[];
  }

  getCustomerSales(customerId: number): Sale[] {
    return this.db
      .prepare(
        `SELECT * FROM sales 
         WHERE customer_id = ? 
         ORDER BY created_at DESC`
      )
      .all(customerId) as Sale[];
  }
}
