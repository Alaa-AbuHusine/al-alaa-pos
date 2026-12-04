import { SaleRepository } from '../../infrastructure/repositories/saleRepository';
import { SettingsRepository } from '../../infrastructure/repositories/settingsRepository';
import { Sale } from '../../shared/types/models.types';
import { CreateSaleInput } from '../../shared/types/ipc.types';
import { ReceiptData } from '../../shared/types/printer.types';
import { CreateSaleSchema } from '../../shared/validation/schemas';

export class SalesService {
  constructor(
    private saleRepo: SaleRepository,
    private settingsRepo: SettingsRepository
  ) {}

  createSale(input: CreateSaleInput): {
    success: boolean;
    sale?: Sale;
    receiptData?: ReceiptData;
    error?: string;
  } {
    try {
      const validation = CreateSaleSchema.safeParse(input);
      if (!validation.success) {
        return {
          success: false,
          error: validation.error.errors.map((e) => e.message).join(', '),
        };
      }

      const sale = this.saleRepo.createSale(input);
      const receiptData = this.generateReceiptData(sale);

      return {
        success: true,
        sale,
        receiptData,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'فشل إتمام عملية البيع / Failed to complete sale',
      };
    }
  }

  getById(id: number): Sale | null {
    return this.saleRepo.getById(id);
  }

  getByInvoiceNumber(invoiceNumber: string): Sale | null {
    return this.saleRepo.getByInvoiceNumber(invoiceNumber);
  }

  getAll(options?: {
    startDate?: string;
    endDate?: string;
    paymentMethod?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Sale[] {
    return this.saleRepo.getAll(options);
  }

  voidSale(saleId: number, reason: string, userId: number): { success: boolean; error?: string } {
    try {
      this.saleRepo.voidSale(saleId, reason, userId);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل إلغاء الفاتورة / Failed to void sale' };
    }
  }

  generateReceiptData(sale: Sale): ReceiptData {
    const settings = this.settingsRepo.getAll();
    const dateObj = new Date(sale.created_at);

    const items = (sale.items || []).map((item) => ({
      name: item.product_name_snapshot,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      discount: item.discount_amount,
      total: item.total,
    }));

    const rawMethod: any = sale.payment_method;
    let paymentMethodLabel = 'نقداً';
    let saleType = 'نقدي';

    if (rawMethod === 'CREDIT' || String(rawMethod).includes('آجل') || String(rawMethod).includes('حساب')) {
      paymentMethodLabel = 'آجل (على الحساب)';
      saleType = 'آجل (على الحساب)';
    } else if (rawMethod === 'CARD' || String(rawMethod).includes('بطاقة') || String(rawMethod).includes('مدى')) {
      paymentMethodLabel = 'بطاقة مدى / ائتمان';
      saleType = 'بطاقة / مدى';
    } else if (typeof rawMethod === 'object' && rawMethod !== null) {
      paymentMethodLabel = rawMethod.name || rawMethod.label || 'نقداً';
      saleType = paymentMethodLabel;
    }

    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const hh = String(dateObj.getHours()).padStart(2, '0');
    const min = String(dateObj.getMinutes()).padStart(2, '0');
    const ss = String(dateObj.getSeconds()).padStart(2, '0');

    return {
      storeName: settings.store_name,
      storeAddress: settings.store_address,
      storePhone: settings.store_phone,
      invoiceNumber: sale.invoice_number,
      date: `${yyyy}-${mm}-${dd}`,
      time: `${hh}:${min}:${ss}`,
      cashierName: sale.user_display_name || "Ala'a Hakim",
      customerName: sale.customer_name_snapshot || null,
      customerPhone: sale.customer_phone_snapshot || null,
      saleType,
      debtAmount: sale.debt_amount || 0,
      items,
      subtotal: sale.subtotal,
      discountTotal: sale.discount_amount,
      taxTotal: sale.tax_amount,
      grandTotal: sale.total_amount,
      paymentMethod: paymentMethodLabel,
      paidAmount: sale.paid_amount,
      changeAmount: sale.change_amount,
      currencySymbol: settings.currency_symbol || 'د.أ',
      footerMessageAr: settings.receipt_footer_ar || 'شكراً لاختياركم متجرنا ونتمنى أن تزورونا مجدداً',
      footerMessageEn: settings.receipt_footer_en,
      receiptWidth: settings.receipt_width || '58mm',
      printerName: settings.printer_name,
      notes: sale.notes,
    };
  }

  clearSalesData(): { success: boolean; message?: string; count?: number } {
    try {
      const res = this.saleRepo.clearSalesData();
      return { success: true, count: res.count };
    } catch (e: any) {
      return { success: false, message: e.message };
    }
  }
}
