import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { formatDbDateTime } from '../../shared/utils/dateTime';
import { useCustomerStore } from '../stores/customerStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useUiStore } from '../stores/uiStore';
import { Customer, Sale } from '../../shared/types/models.types';
import { ReceiptData } from '../../shared/types/printer.types';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import { Modal } from '../components/common/Modal';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import {
  UserCheck,
  Search,
  Plus,
  Edit2,
  Trash2,
  CreditCard,
  Banknote,
  Receipt,
  FileText,
  Calendar,
  Phone,
  Wallet,
  CheckCircle2,
  Clock,
  Printer,
  ChevronLeft,
} from 'lucide-react';

export const CustomersPage: React.FC = () => {
  const { t, tr } = useTranslation();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();
  const {
    customers,
    selectedCustomer,
    transactions,
    customerSales,
    isLoading,
    searchQuery,
    setSearchQuery,
    fetchCustomers,
    selectCustomer,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    registerPayment,
  } = useCustomerStore();

  const [activeFilter, setActiveFilter] = useState<'ALL' | 'DEBT_ONLY' | 'SETTLED'>('ALL');
  const [activeTab, setActiveTab] = useState<'LEDGER' | 'INVOICES'>('LEDGER');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [previewReceiptData, setPreviewReceiptData] = useState<ReceiptData | null>(null);

  // Form states
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formInitialDebt, setFormInitialDebt] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);

  // Payment form states
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'CARD'>('CASH');
  const [payNotes, setPayNotes] = useState('');

  useEffect(() => {
    fetchCustomers();
  }, []);

  // Filter customers
  const filteredCustomers = customers.filter((c) => {
    if (activeFilter === 'DEBT_ONLY' && c.current_debt_balance <= 0.001) return false;
    if (activeFilter === 'SETTLED' && c.current_debt_balance > 0.001) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
    }
    return true;
  });

  const totalDebtSum = customers.reduce((sum, c) => sum + (c.current_debt_balance || 0), 0);
  const indebtedCustomersCount = customers.filter((c) => c.current_debt_balance > 0.001).length;

  const handleOpenAddModal = () => {
    setFormName('');
    setFormPhone('');
    setFormInitialDebt('');
    setFormNotes('');
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (c: Customer) => {
    setFormName(c.name);
    setFormPhone(c.phone);
    setFormNotes(c.notes || '');
    setIsEditModalOpen(true);
  };

  const handleOpenPayModal = () => {
    if (!selectedCustomer) return;
    setPayAmount(String(selectedCustomer.current_debt_balance > 0 ? selectedCustomer.current_debt_balance : ''));
    setPayMethod('CASH');
    setPayNotes(tr('تسديد دفعة نقدية', 'Cash payment'));
    setIsPayModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPhone.trim()) {
      showToast(tr('يرجى ملء الاسم ورقم الهاتف', 'Please fill in the name and phone number'), 'warning');
      return;
    }

    setFormSubmitting(true);
    try {
      if (isEditModalOpen && selectedCustomer) {
        const res = await updateCustomer({
          id: selectedCustomer.id,
          name: formName,
          phone: formPhone,
          notes: formNotes,
        });
        if (res.success) {
          showToast(tr('تم تحديث بيانات العميل بنجاح', 'Customer updated'), 'success');
          setIsEditModalOpen(false);
        } else {
          showToast(res.error || tr('فشل التحديث', 'Update failed'), 'error');
        }
      } else {
        const res = await createCustomer({
          name: formName,
          phone: formPhone,
          initial_debt: parseFloat(formInitialDebt) || 0,
          notes: formNotes,
        });
        if (res.success && res.customer) {
          showToast(tr('تمت إضافة العميل بنجاح', 'Customer added'), 'success');
          setIsAddModalOpen(false);
          selectCustomer(res.customer);
        } else {
          showToast(res.error || tr('فشلت الإضافة', 'Failed to add'), 'error');
        }
      }
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!selectedCustomer) return;
    if (selectedCustomer.current_debt_balance > 0.001) {
      showToast(tr('لا يمكن حذف عميل عليه ديون قائمة', 'A customer with outstanding debt cannot be deleted'), 'error');
      return;
    }

    if (window.confirm(
        tr(
          `هل أنت متأكد من حذف العميل [${selectedCustomer.name}]؟`,
          `Are you sure you want to delete the customer [${selectedCustomer.name}]?`
        )
      )) {
      const res = await deleteCustomer(selectedCustomer.id);
      if (res.success) {
        showToast(tr('تم حذف العميل بنجاح', 'Customer deleted'), 'success');
      } else {
        showToast(res.error || tr('فشل الحذف', 'Delete failed'), 'error');
      }
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amountNum = parseFloat(payAmount);
    if (!amountNum || amountNum <= 0) {
      showToast(tr('يرجى إدخال مبلغ صحيح', 'Please enter a valid amount'), 'warning');
      return;
    }

    setFormSubmitting(true);
    try {
      const res = await registerPayment({
        customerId: selectedCustomer.id,
        amount: amountNum,
        paymentMethod: payMethod,
        notes: payNotes,
      });

      if (res.success) {
        showToast(tr('تم تسجيل دفعة السداد وتحديث الحساب بنجاح', 'Payment recorded and account updated'), 'success');
        setIsPayModalOpen(false);
      } else {
        showToast(res.error || tr('فشل تسجيل الدفعة', 'Failed to record the payment'), 'error');
      }
    } finally {
      setFormSubmitting(false);
    }
  };

  const handlePreviewInvoice = async (saleId: number) => {
    try {
      if (window.api?.printer) {
        const receipt = await window.api.printer.previewReceipt(saleId);
        if (receipt) {
          setPreviewReceiptData(receipt);
          setIsReceiptOpen(true);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const payAmountNum = parseFloat(payAmount) || 0;
  const remainingPreview = selectedCustomer
    ? Math.max(0, selectedCustomer.current_debt_balance - payAmountNum)
    : 0;

  return (
    <div className="h-full w-full p-4 sm:p-5 flex flex-col gap-4 overflow-hidden bg-slate-50">
      {/* Top Banner: KPI Stats & Actions */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 shrink-0">
        {/* Left Title & Action */}
        <div className="md:col-span-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900 leading-tight">{t('customers_title')}</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">{t('customers_subtitle')}</p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenAddModal}
            icon={<Plus className="w-4 h-4" />}
            className="font-bold text-xs shrink-0 cursor-pointer"
          >
            {t('add_customer')}
          </Button>
        </div>

        {/* KPI 1: Total Outstanding Debts */}
        <div className="md:col-span-4 bg-gradient-to-br from-rose-50 to-rose-100/50 p-3.5 rounded-2xl border border-rose-200/80 shadow-2xs flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wide">
              {t('total_customer_debts')}
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-xl font-black font-mono text-rose-900">
                {totalDebtSum.toFixed(2)}
              </span>
              <span className="text-xs font-bold text-rose-700">{settings.currency_symbol}</span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-rose-200/70 text-rose-800 flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        {/* KPI 2: Customer Counts */}
        <div className="md:col-span-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
              {t('active_customers_count')}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl font-black font-mono text-slate-900">{customers.length}</span>
              <span className="text-xs text-rose-600 font-bold">
                ({indebtedCustomersCount} {tr('عليهم ديون', 'with debts')})
              </span>
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Split Layout: Customer List (Left) + Detail Ledger (Right) */}
      <div className="flex-1 grid grid-cols-12 gap-4 overflow-hidden">
        {/* Left Column: Customer Directory (4 cols) */}
        <div className="col-span-12 md:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
          {/* Search & Filter Bar */}
          <div className="p-3 border-b border-slate-100 flex flex-col gap-2 bg-slate-50/50">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={t('search_customer')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 ps-9 pe-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>

            {/* Filter Tabs */}
            <div className="grid grid-cols-3 gap-1 bg-slate-200/60 p-1 rounded-xl text-[11px] font-bold">
              <button
                onClick={() => setActiveFilter('ALL')}
                className={`py-1 rounded-lg transition-all ${
                  activeFilter === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr('الكل', 'All')} ({customers.length})
              </button>
              <button
                onClick={() => setActiveFilter('DEBT_ONLY')}
                className={`py-1 rounded-lg transition-all ${
                  activeFilter === 'DEBT_ONLY'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-rose-700'
                }`}
              >
                {tr('عليهم دين', 'In debt')} ({indebtedCustomersCount})
              </button>
              <button
                onClick={() => setActiveFilter('SETTLED')}
                className={`py-1 rounded-lg transition-all ${
                  activeFilter === 'SETTLED' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr('خالص', 'Settled')} ({customers.length - indebtedCustomersCount})
              </button>
            </div>
          </div>

          {/* Customer Cards List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
            {isLoading ? (
              <div className="py-12 text-center text-xs text-slate-400">{tr('جاري تحميل العملاء...', 'Loading customers...')}</div>
            ) : filteredCustomers.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">{t('no_customers_found')}</div>
            ) : (
              filteredCustomers.map((customer) => {
                const isSelected = selectedCustomer?.id === customer.id;
                const hasDebt = customer.current_debt_balance > 0.001;

                return (
                  <div
                    key={customer.id}
                    onClick={() => selectCustomer(customer)}
                    className={`p-3 rounded-xl cursor-pointer transition-all mb-1 ${
                      isSelected
                        ? 'bg-blue-50/80 border-2 border-blue-500 shadow-2xs'
                        : 'hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-xs text-slate-900 truncate">
                          {customer.name}
                        </span>
                        <span className="text-[10.5px] font-mono text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{customer.phone}</span>
                        </span>
                      </div>

                      {/* Debt Badge */}
                      <div className="text-end shrink-0">
                        {hasDebt ? (
                          <div className="bg-rose-100 text-rose-800 px-2 py-0.5 rounded-lg border border-rose-200 flex flex-col items-end">
                            <span className="text-[9px] font-bold">{tr('مطلوب', 'Due')}</span>
                            <span className="text-xs font-black font-mono">
                              {customer.current_debt_balance.toFixed(2)} {settings.currency_symbol}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>{tr('خالص', 'Settled')}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Customer Details & Financial Statement (8 cols) */}
        <div className="col-span-12 md:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
          {selectedCustomer ? (
            <>
              {/* Customer Profile Banner */}
              <div className="p-4 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center font-black text-xl text-white shadow-xs">
                    {selectedCustomer.name.charAt(0)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-base text-white">{selectedCustomer.name}</h3>
                      {selectedCustomer.notes && (
                        <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md font-medium">
                          {selectedCustomer.notes}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 font-mono mt-0.5 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-blue-400" />
                      <span>{selectedCustomer.phone}</span>
                    </div>
                  </div>
                </div>

                {/* Balance & Quick Actions */}
                <div className="flex items-center gap-3">
                  <div className="bg-slate-800/90 border border-slate-700 px-4 py-2 rounded-xl text-end">
                    <span className="text-[10px] font-bold text-slate-400 block">{t('current_debt')}</span>
                    <span
                      className={`text-lg font-black font-mono ${
                        selectedCustomer.current_debt_balance > 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {selectedCustomer.current_debt_balance.toFixed(2)} {settings.currency_symbol}
                    </span>
                  </div>

                  <Button
                    variant="success"
                    size="sm"
                    onClick={handleOpenPayModal}
                    icon={<Banknote className="w-4 h-4" />}
                    className="font-bold text-xs h-10 px-3 cursor-pointer"
                  >
                    {t('register_debt_payment')}
                  </Button>

                  <button
                    onClick={() => handleOpenEditModal(selectedCustomer)}
                    className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-slate-700"
                    title={t('edit_customer')}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  <button
                    onClick={handleDeleteCustomer}
                    disabled={selectedCustomer.current_debt_balance > 0.001}
                    className="w-9 h-9 rounded-xl bg-rose-950/40 hover:bg-rose-600 disabled:opacity-30 text-rose-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-rose-900/50"
                    title={tr('حذف العميل', 'Delete customer')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Sub-Header Tabs: Ledger vs Invoices */}
              <div className="px-4 pt-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveTab('LEDGER')}
                    className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition-all cursor-pointer ${
                      activeTab === 'LEDGER'
                        ? 'border-blue-600 text-blue-700 bg-white rounded-t-lg'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>{t('customer_ledger')}</span>
                    <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-mono">
                      {transactions.length}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab('INVOICES')}
                    className={`flex items-center gap-1.5 px-4 py-2 border-b-2 font-bold text-xs transition-all cursor-pointer ${
                      activeTab === 'INVOICES'
                        ? 'border-blue-600 text-blue-700 bg-white rounded-t-lg'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Receipt className="w-4 h-4" />
                    <span>{t('customer_invoices')}</span>
                    <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded-full font-mono">
                      {customerSales.length}
                    </span>
                  </button>
                </div>
              </div>

              {/* Tab Content Area */}
              <div className="flex-1 overflow-y-auto p-4">
                {activeTab === 'LEDGER' ? (
                  /* Ledger Table */
                  transactions.length === 0 ? (
                    <div className="py-16 text-center text-xs text-slate-400">
                      {tr('لا توجد حركات ديون أو دفعات سابقة لهذا العميل', 'No debt or payment history for this customer')}
                    </div>
                  ) : (
                    <table className="w-full text-start border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-600 uppercase font-bold sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="p-2.5">{tr('التاريخ والوقت', 'Date & Time')}</th>
                          <th className="p-2.5">{tr('نوع الحركة', 'Type')}</th>
                          <th className="p-2.5">{tr('المرجع / الملاحظة', 'Reference / Note')}</th>
                          <th className="p-2.5 text-center">{tr('المبلغ', 'Amount')}</th>
                          <th className="p-2.5 text-center">{tr('الرصيد السابق', 'Previous Balance')}</th>
                          <th className="p-2.5 text-end">{tr('الرصيد الجديد', 'New Balance')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {transactions.map((tx) => {
                          const isDebt = tx.transaction_type === 'CREDIT_SALE' || tx.transaction_type === 'ADJUSTMENT';

                          return (
                            <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="p-2.5 font-mono text-slate-500">
                                {formatDbDateTime(tx.created_at)}
                              </td>
                              <td className="p-2.5">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] ${
                                    isDebt ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {isDebt ? t('credit_sale_tag') : t('debt_payment_tag')}
                                </span>
                              </td>
                              <td className="p-2.5 text-slate-700 font-medium">{tx.notes || tx.reference_id}</td>
                              <td
                                className={`p-2.5 text-center font-mono font-bold text-sm ${
                                  isDebt ? 'text-rose-700' : 'text-emerald-700'
                                }`}
                              >
                                {isDebt ? `+${tx.amount.toFixed(2)}` : `-${tx.amount.toFixed(2)}`}
                              </td>
                              <td className="p-2.5 text-center font-mono text-slate-500">
                                {tx.previous_balance.toFixed(2)}
                              </td>
                              <td className="p-2.5 text-end font-mono font-black text-slate-900">
                                {tx.new_balance.toFixed(2)} {settings.currency_symbol}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )
                ) : (
                  /* Purchase Invoices Table */
                  customerSales.length === 0 ? (
                    <div className="py-16 text-center text-xs text-slate-400">
                      {tr('لا توجد فواتير مشتريات مسجلة لهذا العميل', 'No purchase invoices for this customer')}
                    </div>
                  ) : (
                    <table className="w-full text-start border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-600 uppercase font-bold sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="p-2.5">{tr('رقم الفاتورة', 'Invoice #')}</th>
                          <th className="p-2.5">{tr('التاريخ والوقت', 'Date & Time')}</th>
                          <th className="p-2.5">{tr('طريقة الدفع', 'Payment Method')}</th>
                          <th className="p-2.5 text-center">{tr('إجمالي الفاتورة', 'Invoice Total')}</th>
                          <th className="p-2.5 text-center">{tr('المدفوع', 'Paid')}</th>
                          <th className="p-2.5 text-center">{tr('المسجل بالدين', 'On Credit')}</th>
                          <th className="p-2.5 text-end">{tr('معاينة', 'Preview')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {customerSales.map((sale) => (
                          <tr key={sale.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="p-2.5 font-mono font-bold text-blue-700">{sale.invoice_number}</td>
                            <td className="p-2.5 font-mono text-slate-500">
                              {formatDbDateTime(sale.created_at)}
                            </td>
                            <td className="p-2.5">
                              <span
                                className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                                  sale.payment_method === 'CREDIT'
                                    ? 'bg-amber-100 text-amber-900'
                                    : sale.payment_method === 'CARD'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {sale.payment_method === 'CREDIT'
                                  ? tr('آجل (على الحساب)', 'Credit (on account)')
                                  : sale.payment_method === 'CARD'
                                    ? tr('بطاقة مدى', 'Card')
                                    : tr('نقداً', 'Cash')}
                              </span>
                            </td>
                            <td className="p-2.5 text-center font-mono font-bold text-slate-900">
                              {sale.total_amount.toFixed(2)}
                            </td>
                            <td className="p-2.5 text-center font-mono text-emerald-700 font-bold">
                              {sale.paid_amount.toFixed(2)}
                            </td>
                            <td className="p-2.5 text-center font-mono text-rose-700 font-bold">
                              {sale.debt_amount > 0 ? sale.debt_amount.toFixed(2) : '0.00'}
                            </td>
                            <td className="p-2.5 text-end">
                              <button
                                onClick={() => handlePreviewInvoice(sale.id)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>{tr('طباعة', 'Print')}</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-slate-400 p-8 text-center">
              <div className="w-16 h-16 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-400">
                <UserCheck className="w-8 h-8" />
              </div>
              <div className="max-w-xs">
                <h4 className="font-bold text-sm text-slate-700">{tr('لم يتم اختيار عميل', 'No customer selected')}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  {tr(
                    'اختر أحد العملاء من القائمة الجانبية لعرض كشف الحساب والديون المسجلة وسداد الدفعات',
                    'Pick a customer from the list to view their statement, recorded debts and payments'
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal 1: Add/Edit Customer Modal */}
      <Modal
        isOpen={isAddModalOpen || isEditModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setIsEditModalOpen(false);
        }}
        title={isEditModalOpen ? t('edit_customer') : t('add_customer')}
        maxWidth="md"
      >
        <form onSubmit={handleSaveCustomer} className="flex flex-col gap-4">
          <Input
            label={t('customer_name')}
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            placeholder={tr('مثال: أحمد مصطفى', 'e.g. Ahmad Mustafa')}
            required
            autoFocus
          />

          <Input
            label={t('customer_phone')}
            value={formPhone}
            onChange={(e) => setFormPhone(e.target.value)}
            placeholder={tr('مثال: 0791234567', 'e.g. 0791234567')}
            required
          />

          {isAddModalOpen && (
            <Input
              label={tr('رصيد دين افتتاحي سابق (اختياري)', 'Opening debt balance (optional)')}
              type="number"
              step="0.01"
              value={formInitialDebt}
              onChange={(e) => setFormInitialDebt(e.target.value)}
              placeholder="0.00"
            />
          )}

          <Input
            label={tr('ملاحظات العميل', 'Customer notes')}
            value={formNotes}
            onChange={(e) => setFormNotes(e.target.value)}
            placeholder={tr('عنوان أو ملاحظة...', 'Address or note...')}
          />

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              type="button"
              onClick={() => {
                setIsAddModalOpen(false);
                setIsEditModalOpen(false);
              }}
            >
              {t('cancel_btn')}
            </Button>
            <Button variant="primary" type="submit" loading={formSubmitting} className="font-bold">
              {isEditModalOpen ? tr('حفظ التعديلات', 'Save Changes') : tr('إضافة العميل', 'Add Customer')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Settle / Register Debt Payment Modal */}
      <Modal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        title={t('register_debt_payment')}
        maxWidth="md"
      >
        {selectedCustomer && (
          <form onSubmit={handleConfirmPayment} className="flex flex-col gap-4">
            {/* Customer Header Info */}
            <div className="p-3 bg-slate-100 rounded-xl flex items-center justify-between">
              <div>
                <span className="font-bold text-xs text-slate-900">{selectedCustomer.name}</span>
                <span className="text-[11px] font-mono text-slate-500 block">{selectedCustomer.phone}</span>
              </div>
              <div className="text-end">
                <span className="text-[10px] text-slate-500 block">{t('current_debt')}</span>
                <span className="text-sm font-black font-mono text-rose-700">
                  {selectedCustomer.current_debt_balance.toFixed(2)} {settings.currency_symbol}
                </span>
              </div>
            </div>

            {/* Payment Method Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-200/60 rounded-xl">
              <button
                type="button"
                onClick={() => setPayMethod('CASH')}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  payMethod === 'CASH' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>{t('payment_method_cash')}</span>
              </button>
              <button
                type="button"
                onClick={() => setPayMethod('CARD')}
                className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  payMethod === 'CARD' ? 'bg-white text-blue-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>{t('payment_method_card')}</span>
              </button>
            </div>

            {/* Amount Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">{t('payment_amount')}</label>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(selectedCustomer.current_debt_balance))}
                  className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                >
                  {tr('سداد كامل المبلغ', 'Pay full amount')} ({selectedCustomer.current_debt_balance.toFixed(2)})
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={selectedCustomer.current_debt_balance}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="0.00"
                className="w-full h-12 bg-white border-2 border-emerald-500 rounded-xl px-4 text-xl font-black font-mono text-slate-900 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
                required
                autoFocus
              />
            </div>

            {/* Remaining Preview */}
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-900">{t('remaining_balance_preview')}</span>
              <span className="font-black font-mono text-sm text-emerald-950">
                {remainingPreview.toFixed(2)} {settings.currency_symbol}
              </span>
            </div>

            <Input
              label={tr('ملاحظات السداد (اختياري)', 'Payment notes (optional)')}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder={tr('مثال: دفعة نقدية باليد', 'e.g. cash paid in hand')}
            />

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button variant="outline" type="button" onClick={() => setIsPayModalOpen(false)}>
                {t('cancel_btn')}
              </Button>
              <Button variant="success" type="submit" loading={formSubmitting} className="font-bold">
                {tr('تأكيد تسجيل السداد', 'Confirm Payment')}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Invoice Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        receiptData={previewReceiptData}
      />
    </div>
  );
};
