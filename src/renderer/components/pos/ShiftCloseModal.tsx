import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../i18n';
import { useAuthStore } from '../../stores/authStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import {
  DollarSign,
  Printer,
  LogOut,
  CheckCircle,
  AlertTriangle,
  CreditCard,
  Banknote,
  Calendar,
  User,
} from 'lucide-react';
import { DailyReportSummary } from '../../../shared/types/models.types';

interface ShiftCloseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShiftCloseModal: React.FC<ShiftCloseModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { t } = useTranslation();
  const { user, logout } = useAuthStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();

  const [summary, setSummary] = useState<DailyReportSummary | null>(null);
  const [actualCash, setActualCash] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const currency = settings.currency_symbol || 'د.أ';
  const todayStr = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (isOpen) {
      fetchSummary();
      setActualCash('');
    }
  }, [isOpen]);

  const fetchSummary = async () => {
    setLoading(true);
    try {
      if (window.api?.reports) {
        const data = await window.api.reports.getDailySummary(todayStr);
        setSummary(data);
      }
    } catch (err) {
      console.error('Failed to load shift summary', err);
      showToast('فشل في جلب ملخص مبيعات الوردية', 'error');
    } finally {
      setLoading(false);
    }
  };

  const expectedCash = summary?.cashSales || 0;
  const countedCashNumber = parseFloat(actualCash) || 0;
  const hasEnteredActual = actualCash.trim() !== '';
  const diff = countedCashNumber - expectedCash;

  const handlePrintZReport = async () => {
    if (!summary) return;
    try {
      const receiptData = {
        invoiceNumber: `Z-REP-${todayStr.replace(/-/g, '')}-${Date.now().toString().slice(-4)}`,
        date: new Date().toLocaleDateString('ar-SA'),
        time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
        cashierName: user?.display_name || 'الكاشير',
        storeName: settings.store_name,
        storePhone: settings.store_phone,
        storeAddress: settings.store_address,
        items: [
          {
            name: 'مبيعات النقد (Cash)',
            quantity: 1,
            unitPrice: summary.cashSales,
            discount: 0,
            total: summary.cashSales,
          },
          {
            name: 'مبيعات الشبكة / البطاقة (Card)',
            quantity: 1,
            unitPrice: summary.cardSales,
            discount: 0,
            total: summary.cardSales,
          },
          {
            name: 'إجمالي الخصومات (Discounts)',
            quantity: 1,
            unitPrice: -summary.totalDiscount,
            discount: 0,
            total: -summary.totalDiscount,
          },
        ],
        subtotal: summary.totalSales,
        discountTotal: summary.totalDiscount,
        taxTotal: summary.totalTax,
        grandTotal: summary.totalSales,
        paidAmount: countedCashNumber || summary.cashSales,
        changeAmount: diff,
        currencySymbol: currency,
        paymentMethod: `تقرير إغلاق كاش (${summary.totalTransactions} فواتير)`,
        footerMessageAr: `تقرير تسوية الوردية اليومية - الفارق: ${diff.toFixed(2)} ${currency}`,
        receiptWidth: (settings.receipt_width as '58mm' | '80mm') || '80mm',
      };

      if (window.api?.printer) {
        await window.api.printer.printReceipt(receiptData);
        showToast('تم إرسال تقرير إغلاق الكاش إلى الطابعة بنجاح', 'success');
      } else {
        window.print();
      }
    } catch (err) {
      console.error('Failed to print Z report', err);
      showToast('تعذر طباعة تقرير الإغلاق', 'error');
    }
  };

  const handleConfirmCloseShift = async () => {
    showToast('تم إغلاق الوردية بنجاح وتسجيل الخروج', 'success');
    onClose();
    await logout();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="إغلاق الكاش وتسوية الوردية (Z-Report)"
      maxWidth="xl"
    >
      <div className="flex flex-col gap-4 w-full overflow-x-hidden">
        {/* Cashier & Shift Info Header */}
        <div className="bg-slate-900 text-white p-4 rounded-2xl flex items-center justify-between shadow-inner">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm text-white">{user?.display_name || 'الكاشير'}</h4>
              <span className="text-xs text-slate-400">
                {user?.role_name === 'ADMIN' ? 'المدير العام' : 'كاشير نقطة البيع'}
              </span>
            </div>
          </div>
          <div className="text-left font-mono text-xs text-slate-400 flex items-center gap-1.5 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            <span>{todayStr}</span>
          </div>
        </div>

        {/* Sales Breakdown Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* Total Sales */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col shadow-2xs">
            <span className="text-[11px] font-bold text-slate-500">إجمالي المبيعات</span>
            <span className="text-lg font-black font-mono text-slate-900 mt-1">
              {(summary?.totalSales || 0).toFixed(2)}
            </span>
            <span className="text-[10px] text-slate-400">{currency}</span>
          </div>

          {/* Invoices Count */}
          <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col shadow-2xs">
            <span className="text-[11px] font-bold text-slate-500">عدد الفواتير</span>
            <span className="text-lg font-black font-mono text-blue-600 mt-1">
              {summary?.totalTransactions || 0}
            </span>
            <span className="text-[10px] text-slate-400">فاتورة منجزة</span>
          </div>

          {/* Cash Sales (System Expected) */}
          <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200 flex flex-col shadow-2xs">
            <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
              <Banknote className="w-3 h-3 text-emerald-600" />
              النقد المتوقع
            </span>
            <span className="text-lg font-black font-mono text-emerald-700 mt-1">
              {(summary?.cashSales || 0).toFixed(2)}
            </span>
            <span className="text-[10px] text-emerald-600 font-bold">{currency} (في الدرج)</span>
          </div>

          {/* Card / POS Sales */}
          <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200 flex flex-col shadow-2xs">
            <span className="text-[11px] font-bold text-blue-800 flex items-center gap-1">
              <CreditCard className="w-3 h-3 text-blue-600" />
              مبيعات الشبكة
            </span>
            <span className="text-lg font-black font-mono text-blue-700 mt-1">
              {(summary?.cardSales || 0).toFixed(2)}
            </span>
            <span className="text-[10px] text-blue-600 font-bold">{currency} (بطاقة)</span>
          </div>
        </div>

        {/* Actual Counted Cash Input & Reconciliation */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col gap-3">
          <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
            <DollarSign className="w-4 h-4 text-emerald-600" />
            <span>المبلغ النقدي الفعلي المعدود في الدرج ({currency}):</span>
          </label>
          <div className="flex items-center gap-3">
            <input
              type="number"
              step="any"
              value={actualCash}
              onChange={(e) => setActualCash(e.target.value)}
              placeholder="أدخل المبلغ الموجود فعلياً بالصندوق..."
              className="flex-1 px-4 py-2.5 bg-white border border-slate-300 rounded-xl font-mono text-lg font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setActualCash(String(expectedCash))}
              className="px-3 py-2.5 bg-slate-200 hover:bg-slate-300 rounded-xl text-xs font-bold text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              مطابق للنظام
            </button>
          </div>

          {/* Reconciliation Difference Badge */}
          {hasEnteredActual && (
            <div
              className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                Math.abs(diff) < 0.01
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : diff > 0
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                {Math.abs(diff) < 0.01 ? (
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
                <span>
                  {Math.abs(diff) < 0.01
                    ? 'الرصيد مطابق تماماً للنظام'
                    : diff > 0
                    ? 'يوجد فائض / زيادة نقدية في الصندوق'
                    : 'يوجد عجز نقدي في الصندوق'}
                </span>
              </div>
              <span className="font-mono text-sm font-black">
                {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} {currency}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200 w-full">
          <Button
            type="button"
            variant="outline"
            onClick={handlePrintZReport}
            icon={<Printer className="w-4 h-4" />}
            className="w-full sm:w-auto px-4 py-2.5 font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer shrink-0"
          >
            طباعة تقرير الإغلاق (Z-Report)
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 text-xs sm:text-sm font-bold cursor-pointer"
            >
              إلغاء
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleConfirmCloseShift}
              icon={<LogOut className="w-4 h-4" />}
              className="flex-1 sm:flex-none px-5 py-2.5 text-xs sm:text-sm font-black bg-rose-600 hover:bg-rose-700 text-white shadow-md whitespace-nowrap cursor-pointer"
            >
              تأكيد الإغلاق وتسجيل الخروج
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
