export interface ReceiptItemPrint {
  name: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
}

export interface ReceiptData {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  invoiceNumber: string;
  date: string;
  time: string;
  cashierName: string;
  customerName?: string | null;
  customerPhone?: string | null;
  saleType?: string; // 'نقدي' | 'شبكة / مدى' | 'آجل (على الحساب)'
  debtAmount?: number;
  items: ReceiptItemPrint[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  paymentMethod: string;
  paidAmount: number;
  changeAmount: number;
  currencySymbol: string;
  footerMessageAr: string;
  footerMessageEn?: string;
  receiptWidth: '58mm' | '80mm';
  printerName?: string;
  notes?: string | null;
}

export interface PrinterDevice {
  name: string;
  displayName: string;
  description?: string;
  isDefault: boolean;
  status: 'online' | 'offline' | 'unknown';
}

export interface PrintResult {
  success: boolean;
  message?: string;
  error?: string;
}
