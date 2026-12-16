import { CustomerRepository } from '../../infrastructure/repositories/customerRepository';
import { Customer, CustomerTransaction, Sale } from '../../shared/types/models.types';
import { CreateCustomerInput, UpdateCustomerInput, CustomerPaymentInput } from '../../shared/types/ipc.types';

export class CustomerService {
  constructor(private customerRepo: CustomerRepository) {}

  getAll(search?: string): Customer[] {
    return this.customerRepo.getAll(search);
  }

  getById(id: number): Customer | null {
    return this.customerRepo.getById(id);
  }

  search(query: string): Customer[] {
    return this.customerRepo.search(query);
  }

  create(
    data: CreateCustomerInput,
    userId?: number,
    userDisplayName?: string
  ): { success: boolean; customer?: Customer; error?: string } {
    try {
      if (!data.name || !data.name.trim()) {
        return { success: false, error: 'اسم العميل مطلوب / Customer name is required' };
      }
      if (!data.phone || !data.phone.trim()) {
        return { success: false, error: 'رقم هاتف العميل مطلوب / Phone number is required' };
      }

      const customer = this.customerRepo.create(data, userId, userDisplayName);
      return { success: true, customer };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل إضافة العميل / Failed to create customer' };
    }
  }

  update(
    data: UpdateCustomerInput,
    _userId?: number
  ): { success: boolean; customer?: Customer; error?: string } {
    try {
      if (!data.name || !data.name.trim()) {
        return { success: false, error: 'اسم العميل مطلوب / Customer name is required' };
      }
      if (!data.phone || !data.phone.trim()) {
        return { success: false, error: 'رقم الهاتف مطلوب / Phone number is required' };
      }

      const customer = this.customerRepo.update(data);
      return { success: true, customer };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل تحديث بيانات العميل / Failed to update customer' };
    }
  }

  delete(id: number, _userId?: number): { success: boolean; error?: string } {
    try {
      this.customerRepo.delete(id);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل حذف العميل / Failed to delete customer' };
    }
  }

  registerPayment(data: CustomerPaymentInput): {
    success: boolean;
    transaction?: CustomerTransaction;
    customer?: Customer;
    error?: string;
  } {
    try {
      if (!data.customerId) {
        return { success: false, error: 'رقم العميل مطلوب / Customer ID is required' };
      }
      if (!data.amount || data.amount <= 0) {
        return { success: false, error: 'مبلغ الدفعة يجب أن يكون أكبر من الصفر / Payment amount must be greater than 0' };
      }

      const result = this.customerRepo.registerPayment(data);
      return {
        success: true,
        transaction: result.transaction,
        customer: result.customer,
      };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل تسجيل الدفعة / Failed to record the payment' };
    }
  }

  getTransactions(customerId: number): CustomerTransaction[] {
    return this.customerRepo.getTransactions(customerId);
  }

  getCustomerSales(customerId: number): Sale[] {
    return this.customerRepo.getCustomerSales(customerId);
  }
}
