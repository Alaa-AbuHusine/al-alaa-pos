import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { useAuthStore } from '../stores/authStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useUiStore } from '../stores/uiStore';
import { Sale } from '../../shared/types/models.types';
import { ReceiptData } from '../../shared/types/printer.types';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import { PERMISSIONS } from '../../shared/constants/permissions';
import { Receipt, Search, Eye, RotateCcw, Calendar, CheckCircle2, XCircle } from 'lucide-react';

export const SalesHistoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, hasPermission } = useAuthStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();

  const [sales, setSales] = useState<Sale[]>([]);
  const [searchInvoice, setSearchInvoice] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedMethod, setSelectedMethod] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // Modals
  const [previewReceiptData, setPreviewReceiptData] = useState<ReceiptData | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [voidingSaleId, setVoidingSaleId] = useState<number | null>(null);
  const [voidReason, setVoidReason] = useState('طلب العميل إلغاء الفاتورة / Customer requested cancellation');

  const fetchSales = async () => {
    setLoading(true);
    try {
      if (window.api?.sales) {
        const data = await window.api.sales.getAll({
          status: selectedStatus || undefined,
          paymentMethod: selectedMethod || undefined,
          limit: 100,
        });
        setSales(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSales();
  }, [selectedStatus, selectedMethod]);

  const handlePreviewReceipt = async (sale: Sale) => {
    try {
      if (window.api?.printer) {
        const receipt = await window.api.printer.previewReceipt(sale.id);
        if (receipt) {
          setPreviewReceiptData(receipt);
          setIsReceiptModalOpen(true);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleVoidConfirm = async () => {
    if (!voidingSaleId || !user) return;

    try {
      if (window.api?.sales) {
        const res = await window.api.sales.voidSale(voidingSaleId, voidReason, user.id);
        if (res.success) {
          showToast('تم إلغاء الفاتورة وإعادة الكميات إلى المخزون بنجاح', 'success');
          fetchSales();
        } else {
          showToast(res.error || 'فشل إلغاء الفاتورة', 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || 'فشل إلغاء الفاتورة', 'error');
    } finally {
      setVoidingSaleId(null);
    }
  };

  const filteredSales = sales.filter((s) => {
    if (searchInvoice.trim()) {
      return s.invoice_number.toLowerCase().includes(searchInvoice.trim().toLowerCase());
    }
    return true;
  });

  return (
    <div className="h-full w-full p-6 flex flex-col gap-5 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">{t('sales_history_title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">استعراض فواتير المبيعات، إعادة الطباعة، والإلغاء</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex-1">
          <Input
            placeholder={t('search_invoice')}
            value={searchInvoice}
            onChange={(e) => setSearchInvoice(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </div>

        <div className="w-48">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">جميع الحالات</option>
            <option value="COMPLETED">{t('status_completed')}</option>
            <option value="VOIDED">{t('status_voided')}</option>
          </select>
        </div>

        <div className="w-48">
          <select
            value={selectedMethod}
            onChange={(e) => setSelectedMethod(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">جميع طرق الدفع</option>
            <option value="CASH">{t('payment_method_cash')}</option>
            <option value="CARD">{t('payment_method_card')}</option>
          </select>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-right border-collapse">
            <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">رقم الفاتورة</th>
                <th className="px-4 py-3">التاريخ والوقت</th>
                <th className="px-4 py-3">الكاشير</th>
                <th className="px-4 py-3">طريقة الدفع</th>
                <th className="px-4 py-3 text-center">حالة الفاتورة</th>
                <th className="px-4 py-3 text-left">المبلغ الإجمالي</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    لا توجد فواتير مطابقة
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-sm text-blue-700">
                      {sale.invoice_number}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 font-mono">
                      {new Date(sale.created_at).toLocaleString('ar-SA')}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 font-semibold">
                      {sale.user_display_name || 'كاشير'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {sale.payment_method === 'CASH' ? 'نقداً (Cash)' : 'بطاقة (Card)'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          sale.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {sale.status === 'COMPLETED' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t('status_completed')}</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{t('status_voided')}</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-left font-mono font-black text-base text-slate-900">
                      {sale.total_amount.toFixed(2)} {settings.currency_symbol}
                    </td>
                    <td className="px-4 py-3 text-left">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePreviewReceipt(sale)}
                          icon={<Eye className="w-3.5 h-3.5" />}
                        >
                          معاينة
                        </Button>

                        {sale.status === 'COMPLETED' && hasPermission(PERMISSIONS.SALES_VOID) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setVoidingSaleId(sale.id)}
                            icon={<RotateCcw className="w-3.5 h-3.5 text-rose-600" />}
                            className="text-rose-600 hover:bg-rose-50 border-rose-200"
                          >
                            إلغاء
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        receiptData={previewReceiptData}
      />

      {/* Void Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(voidingSaleId)}
        onClose={() => setVoidingSaleId(null)}
        onConfirm={handleVoidConfirm}
        title={t('confirm_void_title')}
        description={t('confirm_void_desc')}
        confirmText="تأكيد إلغاء الفاتورة"
      />
    </div>
  );
};
