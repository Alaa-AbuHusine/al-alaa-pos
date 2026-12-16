import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from '../../i18n';
import { formatTime12h, parseDbTimestamp, toLocalDateString } from '../../../shared/utils/dateTime';
import { usePosCartStore } from '../../stores/posCartStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { Modal } from '../common/Modal';
import { Sale, SaleItem } from '../../../shared/types/models.types';
import { playScanBeep } from '../../utils/beep';
import { Search, ArrowLeftRight, Calendar, Receipt, Plus, Minus, AlertCircle, Barcode } from 'lucide-react';

interface ExchangeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExchangeModal: React.FC<ExchangeModalProps> = ({ isOpen, onClose }) => {
  const { t, language } = useTranslation();
  const { addReturnItemFromInvoice } = usePosCartStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();

  const [invoiceQuery, setInvoiceQuery] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [returnQuantities, setReturnQuantities] = useState<{ [itemId: number]: number }>({});

  const searchInputRef = useRef<HTMLInputElement>(null);
  const scanBufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);

  const loadRecentSales = useCallback(async () => {
    try {
      setIsLoading(true);
      if (window.api?.sales) {
        const sales = await window.api.sales.getAll({ limit: 8, status: 'COMPLETED' });
        setRecentSales(sales);
      }
    } catch (err) {
      console.error('Error loading recent sales for exchange:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSearchInvoice = useCallback(
    async (queryToSearch: string) => {
      const q = queryToSearch.trim();
      if (!q) return;

      try {
        setIsLoading(true);
        if (window.api?.sales) {
          const sale = await window.api.sales.getByInvoiceNumber(q);
          if (sale) {
            playScanBeep();
            setSelectedSale(sale);
            setInvoiceQuery(sale.invoice_number);

            // Initialize return quantity to 1 for all items
            const initialQty: { [id: number]: number } = {};
            sale.items?.forEach((item) => {
              if (item.id) initialQty[item.id] = 1;
            });
            setReturnQuantities(initialQty);
            showToast(
              language === 'ar'
                ? `تم العثور على الفاتورة ${sale.invoice_number}`
                : `Invoice found: ${sale.invoice_number}`,
              'success'
            );
          } else {
            showToast(
              language === 'ar'
                ? `لم يتم العثور على فاتورة برقم (${q})`
                : `No invoice found with number (${q})`,
              'warning'
            );
          }
        }
      } catch (err) {
        console.error('Search invoice error:', err);
        showToast(language === 'ar' ? 'حدث خطأ أثناء البحث عن الفاتورة' : 'Error searching for invoice', 'error');
      } finally {
        setIsLoading(false);
      }
    },
    [language, showToast]
  );

  // Initialize and focus on open
  useEffect(() => {
    if (isOpen) {
      setInvoiceQuery('');
      setSelectedSale(null);
      setReturnQuantities({});
      loadRecentSales();
      setTimeout(() => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }, 100);
    }
  }, [isOpen, loadRecentSales]);

  // Hardware Barcode Scanner listener inside modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const currentTime = Date.now();
      const timeDiff = currentTime - lastKeyTimeRef.current;
      lastKeyTimeRef.current = currentTime;

      // Enter key indicates end of barcode sequence
      if (e.key === 'Enter') {
        if (scanBufferRef.current.length >= 4) {
          const scanned = scanBufferRef.current.trim();
          scanBufferRef.current = '';
          e.preventDefault();
          handleSearchInvoice(scanned);
          return;
        }
        scanBufferRef.current = '';
        return;
      }

      // Reset buffer if manual slow human typing
      if (timeDiff > 60 && scanBufferRef.current.length > 0) {
        scanBufferRef.current = '';
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        scanBufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleSearchInvoice]);

  const handleSelectRecentSale = (sale: Sale) => {
    setSelectedSale(sale);
    setInvoiceQuery(sale.invoice_number);
    const initialQty: { [id: number]: number } = {};
    sale.items?.forEach((item) => {
      if (item.id) initialQty[item.id] = 1;
    });
    setReturnQuantities(initialQty);
  };

  const handleQtyChange = (itemId: number, maxQty: number, delta: number) => {
    setReturnQuantities((prev) => {
      const current = prev[itemId] || 1;
      const next = Math.min(Math.max(1, current + delta), maxQty);
      return { ...prev, [itemId]: next };
    });
  };

  const handleConfirmExchangeItem = (item: SaleItem) => {
    if (!selectedSale) return;
    const qtyToReturn = item.id ? (returnQuantities[item.id] || 1) : 1;

    addReturnItemFromInvoice(
      {
        product_id: item.product_id,
        name_ar: item.product_name_snapshot,
        unit_price: item.unit_price,
        cost_price: item.cost_price_snapshot,
        barcode: item.barcode_snapshot || '',
        quantity: qtyToReturn,
        tax_rate: item.tax_rate,
      },
      selectedSale.invoice_number
    );

    const creditAmount = (item.unit_price * qtyToReturn).toFixed(2);
    showToast(
      language === 'ar'
        ? `تمت إضافة [${item.product_name_snapshot}] كمرتجع بقيمة (-${creditAmount} ${settings.currency_symbol}). يرجى مسح المواد البديلة لإتمام الاستبدال`
        : `Added [${item.product_name_snapshot}] as return credit (-${creditAmount} ${settings.currency_symbol}). Please scan replacement items to complete checkout`,
      'success'
    );

    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('exchange_title')}
      maxWidth="2xl"
    >
      <div className="flex flex-col gap-4">
        {/* Step 1: Search / Select Invoice */}
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
            <span>{t('exchange_scan_hint')}</span>
            <span className="text-[11px] text-blue-600 font-semibold flex items-center gap-1">
              <Barcode className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'جاهز للمسح المباشر' : 'Ready to scan'}</span>
            </span>
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={invoiceQuery}
                onChange={(e) => setInvoiceQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSearchInvoice(invoiceQuery);
                  }
                }}
                placeholder={language === 'ar' ? 'امسح رمز الفاتورة أو اكتب مثلاً: 100001' : 'Scan or type invoice #, e.g. 100001'}
                className="w-full h-12 ps-11 pe-4 bg-white border-2 border-blue-400 focus:border-blue-600 rounded-xl text-sm font-bold font-mono focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs"
                autoFocus
              />
            </div>
            <button
              onClick={() => handleSearchInvoice(invoiceQuery)}
              disabled={isLoading || !invoiceQuery.trim()}
              className="px-6 h-12 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Search className="w-4 h-4" />
              <span>{t('exchange_search_btn')}</span>
            </button>
          </div>
        </div>

        {/* If no sale selected yet: Show Recent Completed Invoices */}
        {!selectedSale && (
          <div className="flex flex-col gap-2 mt-1">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              {t('exchange_recent_invoices')}
            </span>

            {isLoading ? (
              <div className="py-8 text-center text-sm font-medium text-slate-500">
                {language === 'ar' ? 'جاري تحميل الفواتير...' : 'Loading invoices...'}
              </div>
            ) : recentSales.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                {language === 'ar' ? 'لا توجد فواتير سابقة مسجلة' : 'No previous invoices found'}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {recentSales.map((sale) => (
                  <div
                    key={sale.id}
                    onClick={() => handleSelectRecentSale(sale)}
                    className="p-3 bg-white hover:bg-blue-50/70 border border-slate-200 hover:border-blue-300 rounded-2xl cursor-pointer transition-all shadow-2xs group flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-black text-xs text-blue-700 group-hover:underline">
                        {sale.invoice_number}
                      </span>
                      <span className="font-mono font-bold text-xs text-slate-900">
                        {sale.total_amount.toFixed(2)} {settings.currency_symbol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {formatTime12h(parseDbTimestamp(sale.created_at), false)}
                      </span>
                      <span>{sale.items?.length || 0} {t('pieces')}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Selected Invoice Details & Items to Exchange */}
        {selectedSale && (
          <div className="flex flex-col gap-3 mt-1 animate-in fade-in duration-150">
            {/* Selected Invoice Banner */}
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-blue-950 font-mono">
                      {selectedSale.invoice_number}
                    </span>
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                      {t('status_completed')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                    <span>{toLocalDateString(parseDbTimestamp(selectedSale.created_at))}</span>
                    <span>• {selectedSale.user_display_name || t('cashier')}</span>
                    <span className="font-black text-slate-800">
                      {t('col_total')}: {selectedSale.total_amount.toFixed(2)} {settings.currency_symbol}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setSelectedSale(null);
                  setInvoiceQuery('');
                  setTimeout(() => searchInputRef.current?.focus(), 50);
                }}
                className="text-xs font-bold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl transition-colors"
              >
                {language === 'ar' ? 'مسح / تغيير الفاتورة' : 'Clear / Change Invoice'}
              </button>
            </div>

            {/* Instruction Notice */}
            <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                {language === 'ar'
                  ? 'حدد المادة والكمية التي يريد العميل إرجاعها، ثم انقر استبدال لإضافتها كرصيد دائن بالسلة.'
                  : 'Select the item and quantity to return, then click exchange to add credit to the cart.'}
              </span>
            </div>

            {/* Invoice Purchased Items List */}
            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl bg-white shadow-2xs">
              {(selectedSale.items || []).map((item) => {
                const returnQty = item.id ? (returnQuantities[item.id] || 1) : 1;
                const returnTotal = (item.unit_price * returnQty).toFixed(2);

                return (
                  <div
                    key={item.id}
                    className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-slate-900">
                        {item.product_name_snapshot}
                      </span>
                      <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                        {item.barcode_snapshot && <span>{t('col_sku')}: {item.barcode_snapshot}</span>}
                        <span>• {t('col_unit_price')}: {item.unit_price.toFixed(2)} {settings.currency_symbol}</span>
                        <span>• {t('col_qty')}: {item.quantity}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Return Quantity Stepper */}
                      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
                        <button
                          onClick={() => item.id && handleQtyChange(item.id, item.quantity, -1)}
                          disabled={returnQty <= 1}
                          className="w-6 h-6 flex items-center justify-center bg-white hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded-lg transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center font-bold text-xs text-slate-800">
                          {returnQty}
                        </span>
                        <button
                          onClick={() => item.id && handleQtyChange(item.id, item.quantity, 1)}
                          disabled={returnQty >= item.quantity}
                          className="w-6 h-6 flex items-center justify-center bg-white hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded-lg transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Return Action Button */}
                      <button
                        onClick={() => handleConfirmExchangeItem(item)}
                        className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition-colors"
                        title={t('exchange_this_item_btn')}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>{t('exchange_this_item_btn')} (-{returnTotal} {settings.currency_symbol})</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
