import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../i18n';
import { usePosCartStore } from '../../stores/posCartStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { PaymentMethod, Sale, Customer } from '../../../shared/types/models.types';
import { ReceiptData } from '../../../shared/types/printer.types';
import { calculateCashChange, roundMoney } from '../../../domain/calculationEngine';
import { playSuccessBeep, playErrorBeep } from '../../utils/beep';
import {
  Banknote,
  CreditCard,
  UserCheck,
  Check,
  Plus,
  Search,
  Phone,
  AlertCircle,
} from 'lucide-react';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaleComplete: (sale: Sale, receiptData?: ReceiptData) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  onSaleComplete,
}) => {
  const { t, tr } = useTranslation();
  const { user } = useAuthStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();
  const {
    items,
    invoiceDiscountType,
    invoiceDiscountValue,
    getTotals,
    clearCart,
  } = usePosCartStore();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paidInput, setPaidInput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  // Credit / Customer state
  const [customerList, setCustomerList] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [isQuickAddCustomerOpen, setIsQuickAddCustomerOpen] = useState<boolean>(false);

  // Quick Add Customer form
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickNotes, setQuickNotes] = useState('');
  const [quickAddLoading, setQuickAddLoading] = useState(false);

  const totals = getTotals(settings.tax_rate, settings.tax_enabled);
  const grandTotal = totals.grandTotal;

  const loadCustomers = async () => {
    try {
      if (window.api?.customers) {
        const list = await window.api.customers.getAll();
        setCustomerList(list);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Initialize paid amount and load customers on open
  useEffect(() => {
    if (isOpen) {
      setPaidInput(String(grandTotal));
      setPaymentMethod('CASH');
      setSelectedCustomerId(null);
      setCustomerSearchQuery('');
      setLoading(false);
      loadCustomers();
    }
  }, [isOpen, grandTotal]);

  const paidAmount = parseFloat(paidInput) || 0;
  const cashCalculation = calculateCashChange(grandTotal, paidAmount);

  const isCreditValid =
    paymentMethod !== 'CREDIT' ||
    (selectedCustomerId !== null && paidAmount <= grandTotal && paidAmount >= 0);

  const isCashValid =
    paymentMethod === 'CARD'
      ? true
      : paymentMethod === 'CREDIT'
      ? isCreditValid
      : cashCalculation.isValid;

  const selectedCustomerObj = customerList.find((c) => c.id === selectedCustomerId);
  const creditRemainingDebt = Math.max(0, roundMoney(grandTotal - (paidAmount || 0)));

  const handleKeypadPress = (val: string) => {
    if (val === 'C') {
      setPaidInput('');
    } else if (val === 'BACK') {
      setPaidInput((prev) => prev.slice(0, -1));
    } else if (val === '.') {
      if (!paidInput.includes('.')) {
        setPaidInput((prev) => (prev ? prev + '.' : '0.'));
      }
    } else {
      setPaidInput((prev) => (prev === '0' ? val : prev + val));
    }
  };

  const handleAddDenomination = (amount: number) => {
    const current = parseFloat(paidInput) || 0;
    setPaidInput(String(roundMoney(current + amount)));
  };

  const handleQuickAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim() || !quickPhone.trim()) {
      showToast(tr('يرجى كتابة اسم العميل ورقم الهاتف', 'Please enter the customer name and phone number'), 'warning');
      return;
    }

    setQuickAddLoading(true);
    try {
      if (window.api?.customers) {
        const res = await window.api.customers.create({
          name: quickName.trim(),
          phone: quickPhone.trim(),
          notes: quickNotes.trim() || undefined,
        });

        if (res.success && res.customer) {
          showToast(tr('تمت إضافة العميل بنجاح', 'Customer added'), 'success');
          await loadCustomers();
          setSelectedCustomerId(res.customer.id);
          setIsQuickAddCustomerOpen(false);
          setQuickName('');
          setQuickPhone('');
          setQuickNotes('');
        } else {
          showToast(res.error || tr('فشلت إضافة العميل', 'Failed to add the customer'), 'error');
        }
      }
    } finally {
      setQuickAddLoading(false);
    }
  };

  const handleCompleteSale = async () => {
    if (paymentMethod === 'CREDIT' && !selectedCustomerId) {
      playErrorBeep();
      showToast(tr('يرجى اختيار العميل لإتمام عملية البيع الآجل', 'Please select a customer to complete the credit sale'), 'warning');
      return;
    }

    if (!isCashValid) {
      playErrorBeep();
      showToast(t('insufficient_paid'), 'error');
      return;
    }

    if (!user) {
      playErrorBeep();
      showToast(tr('يرجى تسجيل الدخول أولاً', 'Please log in first'), 'error');
      return;
    }

    setLoading(true);
    try {
      if (window.api?.sales) {
        const { exchangeInvoiceNumber } = usePosCartStore.getState();
        const res = await window.api.sales.create({
          userId: user.id,
          userDisplayName: user.display_name,
          customerId: selectedCustomerId || null,
          customerName: selectedCustomerObj?.name || null,
          customerPhone: selectedCustomerObj?.phone || null,
          items,
          invoiceDiscountType,
          invoiceDiscountValue,
          paymentMethod,
          paidAmount: paymentMethod === 'CARD' ? grandTotal : paidAmount,
          notes: exchangeInvoiceNumber ? `استبدال عن فاتورة رقم #${exchangeInvoiceNumber}` : undefined,
        });

        if (res.success && res.sale) {
          playSuccessBeep();
          showToast(t('sale_success'), 'success');
          clearCart();
          onClose();
          onSaleComplete(res.sale, res.receiptData);
          return;
        } else {
          playErrorBeep();
          showToast(res.error || tr('فشلت العملية', 'The operation failed'), 'error');
        }
      }
    } catch (err: any) {
      playErrorBeep();
      showToast(err.message || tr('فشلت عملية البيع', 'The sale failed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const filteredCustomerList = customerList.filter((c) => {
    if (!customerSearchQuery.trim()) return true;
    const q = customerSearchQuery.trim().toLowerCase();
    return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('payment_title')} maxWidth="2xl">
      <div className="flex flex-col gap-5">
        {/* Payment Method Switcher (3 Tabs: Cash, Card, Credit) */}
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100 rounded-2xl border border-slate-200">
          <button
            onClick={() => {
              setPaymentMethod('CASH');
              setPaidInput(String(grandTotal));
            }}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              paymentMethod === 'CASH'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Banknote className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>{t('payment_method_cash')}</span>
          </button>

          <button
            onClick={() => {
              setPaymentMethod('CARD');
              setPaidInput(String(grandTotal));
            }}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              paymentMethod === 'CARD'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>{t('payment_method_card')}</span>
          </button>

          <button
            onClick={() => {
              setPaymentMethod('CREDIT');
              setPaidInput('0');
            }}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              paymentMethod === 'CREDIT'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            <span>{t('payment_method_credit')}</span>
          </button>
        </div>

        {/* Due and Financials Display */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col gap-0.5">
            <span className="text-[11px] font-bold text-slate-400 uppercase">{t('amount_due')}</span>
            <span className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
              {grandTotal.toFixed(2)} {settings.currency_symbol}
            </span>
          </div>

          {paymentMethod === 'CASH' ? (
            <div
              className={`p-3.5 border rounded-2xl flex flex-col gap-0.5 ${
                cashCalculation.isValid
                  ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50/50 border-rose-200 text-rose-950'
              }`}
            >
              <span className="text-[11px] font-bold uppercase opacity-70">
                {t('change_amount')}
              </span>
              <span className="text-xl sm:text-2xl font-black font-mono">
                {cashCalculation.change.toFixed(2)} {settings.currency_symbol}
              </span>
            </div>
          ) : paymentMethod === 'CARD' ? (
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-2xl flex flex-col gap-0.5 text-blue-900">
              <span className="text-[11px] font-bold uppercase opacity-70">{tr('حالة الدفع الإلكتروني', 'Card payment status')}</span>
              <span className="text-sm sm:text-base font-bold flex items-center gap-1.5 mt-1">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>{tr('جاهز للخصم من البطاقة', 'Ready to charge the card')}</span>
              </span>
            </div>
          ) : (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col gap-0.5 text-amber-950">
              <span className="text-[11px] font-bold uppercase opacity-80">{t('remaining_debt')}</span>
              <span className="text-xl sm:text-2xl font-black font-mono text-amber-900">
                {creditRemainingDebt.toFixed(2)} {settings.currency_symbol}
              </span>
            </div>
          )}
        </div>

        {/* 1. Cash Mode Controls */}
        {paymentMethod === 'CASH' && (
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-7 flex flex-col gap-2.5">
              <div className="relative">
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  {t('amount_paid')}
                </label>
                <input
                  type="text"
                  readOnly
                  value={paidInput}
                  className="w-full h-12 bg-slate-50 border-2 border-slate-200 rounded-2xl px-4 text-xl font-black font-mono text-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '.'].map((num) => (
                  <button
                    key={num}
                    onClick={() => handleKeypadPress(num)}
                    className="h-11 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl font-bold text-base text-slate-800 transition-all active:scale-95 shadow-2xs cursor-pointer"
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="col-span-5 flex flex-col gap-2">
              <span className="text-xs font-bold text-slate-600 mb-0.5">{tr('فئات نقدية سريعة', 'Quick cash amounts')}</span>
              <button
                onClick={() => setPaidInput(String(grandTotal))}
                className="py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs rounded-xl border border-blue-200 transition-colors cursor-pointer"
              >
                {t('exact_amount')} ({grandTotal.toFixed(2)})
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                {[5, 10, 20, 50, 100, 500].map((denom) => (
                  <button
                    key={denom}
                    onClick={() => handleAddDenomination(denom)}
                    className="py-2.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm text-slate-700 transition-colors shadow-2xs active:scale-95 cursor-pointer"
                  >
                    +{denom}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 2. Card Mode Banner */}
        {paymentMethod === 'CARD' && (
          <div className="p-5 bg-slate-50 rounded-2xl border border-slate-200 text-center flex flex-col items-center gap-2">
            <div className="w-14 h-14 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center">
              <CreditCard className="w-7 h-7" />
            </div>
            <div>
              <h4 className="font-bold text-sm sm:text-base text-slate-900">{t('confirm_card_payment')}</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-md">
                {tr(
                  'قم بتمرير أو إدخال بطاقة العميل في جهاز الدفع والتأكد من إتمام العملية، ثم اضغط على تأكيد الفاتورة.',
                  'Swipe or insert the customer card in the payment terminal, make sure the transaction is approved, then confirm the invoice.'
                )}
              </p>
            </div>
          </div>
        )}

        {/* 3. Credit (آجل / على الحساب) Mode Controls */}
        {paymentMethod === 'CREDIT' && (
          <div className="flex flex-col gap-3 bg-amber-50/40 p-3.5 rounded-2xl border border-amber-200/80">
            {/* Customer Search & Select Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-amber-700" />
                <span className="font-bold text-xs text-amber-950">{tr('تحديد العميل المستفيد:', 'Select the customer:')}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickAddCustomerOpen(true)}
                className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-blue-200 shadow-2xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{tr('إضافة عميل جديد', 'Add new customer')}</span>
              </button>
            </div>

            {/* Customer Select Dropdown / Quick List */}
            <div className="flex flex-col gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={tr('ابحث باسم العميل أو رقم الهاتف...', 'Search by customer name or phone...')}
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  className="w-full h-8 ps-8 pe-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>

              <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 bg-white rounded-xl border border-slate-200 p-1">
                {filteredCustomerList.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-400">
                    {tr(
                      'لا يوجد عميل بهذا الاسم. اضغط على "+ إضافة عميل جديد" لتسجيله فوراً.',
                      'No customer with this name. Click "+ Add new customer" to register one now.'
                    )}
                  </div>
                ) : (
                  filteredCustomerList.map((cust) => {
                    const isSelected = selectedCustomerId === cust.id;
                    return (
                      <div
                        key={cust.id}
                        onClick={() => setSelectedCustomerId(cust.id)}
                        className={`p-2 rounded-lg cursor-pointer flex items-center justify-between transition-all ${
                          isSelected ? 'bg-amber-500 text-white font-bold' : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold">{cust.name}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              isSelected ? 'text-amber-100' : 'text-slate-400'
                            }`}
                          >
                            ({cust.phone})
                          </span>
                        </div>
                        <div className="text-end font-mono text-[11px]">
                          <span className={`text-[9px] block ${isSelected ? 'text-amber-100' : 'text-slate-400'}`}>
                            {tr('الرصيد المدين', 'Debt balance')}
                          </span>
                          <span>{cust.current_debt_balance.toFixed(2)} {settings.currency_symbol}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Selected Customer Confirmation Alert */}
            {selectedCustomerObj ? (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-900">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>
                    {tr('العميل المختار', 'Selected customer')}: <strong>{selectedCustomerObj.name}</strong> ({selectedCustomerObj.phone})
                  </span>
                </div>
                <span className="font-mono font-bold text-emerald-800">
                  {tr('الرصيد السابق', 'Previous balance')}: {selectedCustomerObj.current_debt_balance.toFixed(2)} {settings.currency_symbol}
                </span>
              </div>
            ) : (
              <div className="p-2 bg-amber-100/70 border border-amber-300/80 rounded-xl flex items-center gap-2 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>{t('select_or_create_customer')}</span>
              </div>
            )}

            {/* Down payment input */}
            <div className="grid grid-cols-12 gap-3 items-center pt-2 border-t border-amber-200/60">
              <div className="col-span-6">
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  {t('paid_now')}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={grandTotal}
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-10 bg-white border border-slate-300 rounded-xl px-3 font-mono font-bold text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              <div className="col-span-6 flex gap-1.5 pt-4">
                <button
                  type="button"
                  onClick={() => setPaidInput('0')}
                  className="flex-1 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer shadow-2xs"
                >
                  {tr('بدون دفعة', 'No payment')} (0)
                </button>
                <button
                  type="button"
                  onClick={() => setPaidInput(String(roundMoney(grandTotal / 2)))}
                  className="flex-1 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer shadow-2xs"
                >
                  {tr('النصف', 'Half')} ({(grandTotal / 2).toFixed(2)})
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3">
          <Button variant="outline" size="lg" onClick={onClose} disabled={loading}>
            {t('cancel_btn')}
          </Button>

          <Button
            variant={paymentMethod === 'CREDIT' ? 'primary' : 'success'}
            size="xl"
            onClick={handleCompleteSale}
            loading={loading}
            disabled={!isCashValid || (paymentMethod === 'CREDIT' && !selectedCustomerId)}
            className="flex-1 text-base sm:text-lg font-black rounded-xl shadow-md cursor-pointer"
            icon={<Check className="w-5 h-5 sm:w-6 sm:h-6" />}
          >
            {paymentMethod === 'CREDIT'
              ? tr('تأكيد البيع الآجل وتسجيل الذمة', 'Confirm credit sale and record the debt')
              : t('complete_sale_btn')}
          </Button>
        </div>
      </div>

      {/* Inline Quick Add Customer Modal */}
      <Modal
        isOpen={isQuickAddCustomerOpen}
        onClose={() => setIsQuickAddCustomerOpen(false)}
        title={tr('إضافة عميل جديد سريع', 'Quick add customer')}
        maxWidth="sm"
      >
        <form onSubmit={handleQuickAddCustomer} className="flex flex-col gap-3">
          <Input
            label={tr('اسم العميل', 'Customer name')}
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder={tr('مثال: صالح العلي', 'e.g. Saleh Al-Ali')}
            required
            autoFocus
          />
          <Input
            label={tr('رقم الهاتف', 'Phone number')}
            value={quickPhone}
            onChange={(e) => setQuickPhone(e.target.value)}
            placeholder={tr('مثال: 0791234567', 'e.g. 0791234567')}
            required
          />
          <Input
            label={tr('ملاحظات (اختياري)', 'Notes (optional)')}
            value={quickNotes}
            onChange={(e) => setQuickNotes(e.target.value)}
            placeholder={tr('مثال: زبون دائم', 'e.g. regular customer')}
          />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="outline"
              type="button"
              onClick={() => setIsQuickAddCustomerOpen(false)}
            >
              {t('cancel_btn')}
            </Button>
            <Button variant="primary" type="submit" loading={quickAddLoading} className="font-bold">
              {tr('إضافة وتحديد العميل', 'Add and select customer')}
            </Button>
          </div>
        </form>
      </Modal>
    </Modal>
  );
};
