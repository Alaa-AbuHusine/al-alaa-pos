import React, { useState } from 'react';
import { useTranslation } from '../../i18n';
import { usePosCartStore } from '../../stores/posCartStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore, PageRoute } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { ROUTE_PERMISSIONS } from '../../navigation';
import { Button } from '../common/Button';
import {
  CreditCard,
  Tag,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Delete,
  ArrowLeftRight,
  AlertTriangle,
  Receipt,
  PlusCircle,
  MinusCircle,
  Lock,
  Power,
  Package,
  Boxes,
  UserCheck,
  Users,
  Settings,
  BarChart3,
  TrendingUp,
} from 'lucide-react';

interface TotalsCardProps {
  onOpenPayment: () => void;
  onOpenDiscount: () => void;
  onOpenHeldSales: () => void;
  onOpenExchange: () => void;
  onHoldSale: () => void;
  onDeleteLastItem: () => void;
  onOpenReturnModal?: () => void;
  onOpenShiftClose?: () => void;
  onExitApp?: () => void;
}

type ActionTab = 'main' | 'other' | 'reports';

export const TotalsCard: React.FC<TotalsCardProps> = ({
  onOpenPayment,
  onOpenDiscount,
  onOpenHeldSales,
  onOpenExchange,
  onHoldSale,
  onDeleteLastItem,
  onOpenReturnModal,
  onOpenShiftClose,
  onExitApp,
}) => {
  const { t, tr } = useTranslation();
  const { items, heldSales, getTotals, exchangeInvoiceNumber } = usePosCartStore();
  const { settings } = useSettingsStore();
  const { setCurrentRoute } = useUiStore();
  const { hasPermission } = useAuthStore();
  // Hide shortcuts to pages the current user is not allowed to open.
  const canOpen = (route: PageRoute) => {
    const permission = ROUTE_PERMISSIONS[route];
    return !permission || hasPermission(permission);
  };

  const [activeTab, setActiveTab] = useState<ActionTab>('main');

  const totals = getTotals(settings.tax_rate, settings.tax_enabled);
  const isCartEmpty = items.length === 0;

  const returnItems = items.filter((i) => i.is_return || i.quantity < 0);
  const newItems = items.filter((i) => !i.is_return && i.quantity > 0);
  const hasReturns = returnItems.length > 0;
  const isExchange = hasReturns;

  const newItemsTotal = newItems.reduce((sum, i) => sum + i.line_total, 0);
  const returnedCredit = returnItems.reduce((sum, i) => sum + Math.abs(i.line_total), 0);
  const netBalance = totals.grandTotal;

  const isNegativeExchangeBlocked = hasReturns && netBalance < 0;

  const handleExitClick = () => {
    if (onExitApp) {
      onExitApp();
    } else {
      if (window.confirm(tr('هل أنت متأكد من رغبتك في إغلاق برنامج نقاط البيع؟', 'Are you sure you want to close the POS application?'))) {
        if (window.api?.system?.quit) {
          window.api.system.quit();
        } else {
          window.close();
        }
      }
    }
  };

  return (
    <div className="w-[380px] flex flex-col gap-3 shrink-0 h-full overflow-hidden justify-between">
      {/* ========================================================================= */}
      {/* TOP SECTION: Actions Grid + Category Navigation Sub-Tabs (الرئيسية/أخرى/تقارير) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl p-3 border border-slate-300 shadow-sm flex flex-col gap-2.5 shrink-0">
        {/* Dynamic Action Buttons Grid based on Active Tab */}
        <div className="min-h-[160px] flex flex-col justify-center">
          {/* TAB 1: الرئيسية (POS Daily Operations - 7 Streamlined Buttons) */}
          {activeTab === 'main' && (
            <div className="grid grid-cols-4 gap-1.5 animate-in fade-in duration-150">
              {/* 1. حذف الأخير (F7) */}
              <button
                type="button"
                onClick={onDeleteLastItem}
                disabled={isCartEmpty}
                className="flex flex-col items-center justify-center p-2 bg-white hover:bg-rose-50 disabled:opacity-40 disabled:hover:bg-white border border-slate-200 hover:border-rose-300 rounded-xl text-xs font-bold text-slate-800 hover:text-rose-600 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                title={tr('حذف آخر صنف بالكامل من الفاتورة (F7)', 'Remove the last item from the invoice (F7)')}
              >
                <Delete className="w-4.5 h-4.5 text-[#EF4444] group-hover:scale-110 transition-transform" />
                <span className="text-[10.5px] leading-tight font-bold">{tr('حذف الأخير', 'Delete Last')}</span>
              </button>

              {/* 2. إرجاع مادة (F3) */}
              <button
                type="button"
                onClick={onOpenReturnModal}
                disabled={isCartEmpty}
                className="flex flex-col items-center justify-center p-2 bg-white hover:bg-rose-50 disabled:opacity-40 disabled:hover:bg-white border border-slate-200 hover:border-rose-300 rounded-xl text-xs font-bold text-slate-800 hover:text-rose-600 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                title={tr('إرجاع مادة من الفاتورة (F3)', 'Return an item from an invoice (F3)')}
              >
                <RotateCcw className="w-4.5 h-4.5 text-[#EF4444] group-hover:scale-110 transition-transform" />
                <span className="text-[10.5px] leading-tight font-bold">{tr('إرجاع (F3)', 'Return (F3)')}</span>
              </button>

              {/* 3. انتظار (F8) - Dynamic Unified Hold & Recall with Counter Badge */}
              <button
                type="button"
                onClick={() => {
                  if (!isCartEmpty) {
                    onHoldSale();
                  } else {
                    onOpenHeldSales();
                  }
                }}
                className={`relative flex flex-col items-center justify-center p-2 border rounded-xl text-xs font-bold transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer ${
                  heldSales.length > 0 && isCartEmpty
                    ? 'bg-amber-50 hover:bg-amber-100/80 border-amber-300 text-amber-900'
                    : 'bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-800 hover:text-blue-700'
                }`}
                title={
                  !isCartEmpty
                    ? tr('وضع الفاتورة الحالية في الانتظار (F8)', 'Put the current invoice on hold (F8)')
                    : tr('استرجاع فواتير الانتظار (F8)', 'Recall held invoices (F8)')
                }
              >
                {heldSales.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-amber-500 text-slate-950 font-mono text-[9px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-xs border-2 border-white animate-pulse z-10">
                    {heldSales.length}
                  </span>
                )}
                <PauseCircle
                  className={`w-4.5 h-4.5 group-hover:scale-110 transition-transform ${
                    heldSales.length > 0 && isCartEmpty ? 'text-amber-600' : 'text-[#1D4ED8]'
                  }`}
                />
                <span className="text-[10.5px] leading-tight font-bold">{tr('انتظار (F8)', 'Hold (F8)')}</span>
              </button>

              {/* 4. خصم (F6) */}
              <button
                type="button"
                onClick={onOpenDiscount}
                disabled={isCartEmpty}
                className="flex flex-col items-center justify-center p-2 bg-white hover:bg-amber-50 disabled:opacity-40 disabled:hover:bg-white border border-slate-200 hover:border-amber-300 rounded-xl text-xs font-bold text-slate-800 hover:text-amber-700 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                title={tr('خصم على الفاتورة (F6)', 'Invoice discount (F6)')}
              >
                <Tag className="w-4.5 h-4.5 text-[#F59E0B] group-hover:scale-110 transition-transform" />
                <span className="text-[10.5px] leading-tight font-bold">{tr('خصم (F6)', 'Discount (F6)')}</span>
              </button>

              {/* 5. استبدال (F10) */}
              <button
                type="button"
                onClick={onOpenExchange}
                className={`flex flex-col items-center justify-center p-2 border rounded-xl text-xs font-bold transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer ${
                  isExchange
                    ? 'bg-[#F97316] border-[#F97316] text-white shadow-md'
                    : 'bg-white hover:bg-orange-50/70 border-slate-200 hover:border-orange-300 text-slate-800 hover:text-[#F97316]'
                }`}
                title={tr('استبدال مادة (F10)', 'Exchange an item (F10)')}
              >
                <ArrowLeftRight
                  className={`w-4.5 h-4.5 group-hover:scale-110 transition-transform ${isExchange ? 'text-white' : 'text-[#F97316]'}`}
                />
                <span className="text-[10.5px] leading-tight font-bold">{tr('استبدال (F10)', 'Exchange (F10)')}</span>
              </button>

              {/* 6. إغلاق الكاش (Shift Settlement) - Spans 2 Columns for Balanced Layout */}
              <button
                type="button"
                onClick={onOpenShiftClose}
                className="col-span-2 flex flex-col items-center justify-center p-2 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 rounded-xl text-xs font-bold text-slate-800 hover:text-indigo-700 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                title={tr('إغلاق الكاش وتسوية الوردية وطباعة التقرير', 'Close the till, settle the shift and print the report')}
              >
                <Lock className="w-4.5 h-4.5 text-indigo-600 group-hover:scale-110 transition-transform" />
                <span className="text-[10.5px] leading-tight font-bold">{tr('إغلاق الكاش', 'Close Till')}</span>
              </button>

              {/* 7. خروج من البرنامج */}
              <button
                type="button"
                onClick={handleExitClick}
                className="flex flex-col items-center justify-center p-2 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 rounded-xl text-xs font-bold text-slate-800 hover:text-rose-600 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                title={tr('إغلاق وتأكيد الخروج من برنامج نقاط البيع', 'Close and exit the POS application')}
              >
                <Power className="w-4.5 h-4.5 text-rose-600 group-hover:scale-110 transition-transform" />
                <span className="text-[10.5px] leading-tight font-bold">{tr('خروج', 'Exit')}</span>
              </button>
            </div>
          )}

          {/* TAB 2: أخرى (Management & Navigation - 6 Buttons) */}
          {activeTab === 'other' && (
            <div className="grid grid-cols-3 gap-1.5 animate-in fade-in duration-150">
              {/* 1. إدارة المنتجات */}
              {canOpen('products') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('products')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl text-xs font-bold text-slate-800 hover:text-blue-700 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                >
                  <Package className="w-4.5 h-4.5 text-blue-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[10.5px] leading-tight font-bold">{tr('المنتجات', 'Products')}</span>
                </button>
              )}

              {/* 2. المخزون والكميات */}
              {canOpen('inventory') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('inventory')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 rounded-xl text-xs font-bold text-slate-800 hover:text-amber-700 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                >
                  <Boxes className="w-4.5 h-4.5 text-amber-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[10.5px] leading-tight font-bold">{tr('المخزون', 'Inventory')}</span>
                </button>
              )}

              {/* 3. سجل المبيعات */}
              {canOpen('sales') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('sales')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl text-xs font-bold text-slate-800 hover:text-emerald-700 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                >
                  <Receipt className="w-4.5 h-4.5 text-emerald-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[10.5px] leading-tight font-bold">{tr('المبيعات', 'Sales')}</span>
                </button>
              )}

              {/* 4. حسابات العملاء والديون */}
              {canOpen('customers') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('customers')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-purple-50 border border-slate-200 hover:border-purple-300 rounded-xl text-xs font-bold text-slate-800 hover:text-purple-700 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                >
                  <UserCheck className="w-4.5 h-4.5 text-purple-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[10.5px] leading-tight font-bold">{tr('العملاء والديون', 'Customers & Debts')}</span>
                </button>
              )}

              {/* 5. المستخدمين والصلاحيات */}
              {canOpen('users') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('users')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-cyan-50 border border-slate-200 hover:border-cyan-300 rounded-xl text-xs font-bold text-slate-800 hover:text-cyan-700 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                >
                  <Users className="w-4.5 h-4.5 text-cyan-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[10.5px] leading-tight font-bold">{tr('المستخدمين', 'Users')}</span>
                </button>
              )}

              {/* 6. إعدادات النظام */}
              {canOpen('settings') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('settings')}
                  className="flex flex-col items-center justify-center p-2 bg-white hover:bg-slate-100 border border-slate-200 hover:border-slate-400 rounded-xl text-xs font-bold text-slate-800 hover:text-slate-900 transition-all shadow-2xs active:scale-95 gap-1 group cursor-pointer"
                >
                  <Settings className="w-4.5 h-4.5 text-slate-600 group-hover:scale-110 transition-transform" />
                  <span className="text-[10.5px] leading-tight font-bold">{tr('الإعدادات', 'Settings')}</span>
                </button>
              )}
            </div>
          )}

          {/* TAB 3: تقارير (Reports Navigation) */}
          {activeTab === 'reports' && (
            <div className="grid grid-cols-2 gap-2 animate-in fade-in duration-150">
              {canOpen('reports') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('reports')}
                  className="flex flex-col items-center justify-center p-3 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-xl text-xs font-bold text-slate-800 hover:text-blue-700 transition-all shadow-2xs active:scale-95 gap-1.5 group cursor-pointer"
                >
                  <BarChart3 className="w-5 h-5 text-blue-600 group-hover:scale-110 transition-transform" />
                  <span className="text-xs leading-tight font-bold">{tr('التقارير والمؤشرات', 'Reports & KPIs')}</span>
                </button>
              )}

              {canOpen('reports') && (
                <button
                  type="button"
                  onClick={() => setCurrentRoute('reports')}
                  className="flex flex-col items-center justify-center p-3 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl text-xs font-bold text-slate-800 hover:text-emerald-700 transition-all shadow-2xs active:scale-95 gap-1.5 group cursor-pointer"
                >
                  <TrendingUp className="w-5 h-5 text-emerald-600 group-hover:scale-110 transition-transform" />
                  <span className="text-xs leading-tight font-bold">{tr('تقرير حركة المبيعات', 'Sales Activity Report')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sub-Tabs Toggle Bar (الرئيسية / أخرى / تقارير) */}
        <div className="flex items-center justify-between bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('main')}
            className={`flex-1 py-1.5 text-xs font-black rounded-lg transition-all cursor-pointer ${
              activeTab === 'main'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            {tr('الرئيسية', 'Main')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('other')}
            className={`flex-1 py-1.5 text-xs font-black rounded-lg transition-all cursor-pointer ${
              activeTab === 'other'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            {tr('أخرى', 'More')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex-1 py-1.5 text-xs font-black rounded-lg transition-all cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            {tr('تقارير', 'Reports')}
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* BOTTOM SECTION: Invoice Totals Summary Card & Large Checkout Button (F4) */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl p-4 border border-slate-300 shadow-sm flex flex-col gap-3 shrink-0">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">{t('summary_title')}</h3>
          {isExchange ? (
            <span className="text-[10.5px] font-bold text-orange-900 bg-orange-100 px-2.5 py-0.5 rounded-full border border-orange-200 flex items-center gap-1">
              <Receipt className="w-3 h-3 text-[#F97316]" />
              {exchangeInvoiceNumber ? `${t('exchange_title')} #${exchangeInvoiceNumber}` : t('btn_exchange_item')}
            </span>
          ) : (
            <span className="text-[10.5px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
              {t('cash_sales_badge')}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 text-xs">
          {/* If Exchange: Show Detailed Breakdown of New Items vs Returned Credit */}
          {hasReturns ? (
            <div className="flex flex-col gap-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <div className="flex justify-between items-center text-slate-800 font-semibold text-xs">
                <span className="flex items-center gap-1 text-slate-600">
                  <PlusCircle className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {t('new_items_total')}
                </span>
                <span className="font-bold text-slate-900 font-mono">
                  {newItemsTotal.toFixed(2)} {settings.currency_symbol}
                </span>
              </div>
              <div className="flex justify-between items-center text-[#EF4444] font-bold text-xs bg-rose-50/80 px-2 py-1 rounded-lg border border-rose-200">
                <span className="flex items-center gap-1 text-rose-800">
                  <MinusCircle className="w-3.5 h-3.5 text-[#EF4444]" />
                  {t('returned_items_credit')}
                </span>
                <span className="font-mono text-xs font-black">
                  -{returnedCredit.toFixed(2)} {settings.currency_symbol}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex justify-between items-center text-slate-600 font-medium">
              <span>{t('subtotal')}</span>
              <span className="font-bold text-slate-900 font-mono">
                {totals.subtotal.toFixed(2)} {settings.currency_symbol}
              </span>
            </div>
          )}

          {/* Items count */}
          <div className="flex justify-between items-center text-slate-500 text-xs">
            <span>{t('items_count')}</span>
            <span className="font-bold text-slate-800 font-mono">
              {totals.itemCount} {t('pieces')}
            </span>
          </div>

          {/* Discounts */}
          {totals.totalDiscount > 0 && (
            <div className="flex justify-between items-center text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-xs">
              <span className="flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-[#059669]" />
                {t('discount')}
              </span>
              <span className="font-mono font-bold">
                -{totals.totalDiscount.toFixed(2)} {settings.currency_symbol}
              </span>
            </div>
          )}

          {/* Tax */}
          {settings.tax_enabled && (
            <div className="flex justify-between items-center text-slate-600 text-xs">
              <span>{t('tax')}</span>
              <span className="font-semibold text-slate-900 font-mono">
                {totals.taxTotal.toFixed(2)} {settings.currency_symbol}
              </span>
            </div>
          )}
        </div>

        <div className="h-px bg-slate-200" />

        {/* Grand Total Area (Prominent & High Contrast) */}
        <div
          className={`p-3.5 rounded-xl flex flex-col gap-1 shadow-inner transition-colors ${
            isNegativeExchangeBlocked
              ? 'bg-rose-950 text-white border-2 border-rose-500/40'
              : hasReturns && netBalance >= 0
                ? 'bg-emerald-950 text-white border-2 border-emerald-500/40'
                : 'bg-slate-900 text-white'
          }`}
        >
          <div className="flex justify-between items-center">
            <span className="text-[11px] uppercase tracking-wider text-slate-300 font-bold">
              {hasReturns ? (netBalance >= 0 ? t('net_balance_due') : t('surplus_remaining_credit')) : t('grand_total')}
            </span>
            {hasReturns && (
              <span
                className={`text-[9px] font-bold px-2 py-0.5 rounded-md ${
                  netBalance >= 0 ? 'bg-emerald-400/20 text-emerald-300' : 'bg-amber-400/20 text-amber-300'
                }`}
              >
                {netBalance >= 0 ? tr('مطلوب دفعه', 'To pay') : tr('رصيد دائن متبقي', 'Credit remaining')}
              </span>
            )}
          </div>

          <div className="flex items-baseline justify-between">
            <span
              className={`text-3xl font-black tracking-tight font-mono ${
                hasReturns && netBalance >= 0 ? 'text-emerald-300' : 'text-white'
              }`}
            >
              {Math.abs(netBalance).toFixed(2)}
            </span>
            <span className="text-base font-bold text-blue-400">{settings.currency_symbol}</span>
          </div>

          {/* Cart Lock Warning if Negative in Exchange */}
          {isNegativeExchangeBlocked && (
            <div className="mt-1 pt-1 border-t border-rose-800/80 flex items-start gap-1 text-rose-200 text-[11px] font-semibold leading-tight">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span>
                {t('negative_exchange_blocked_msg')} ({Math.abs(totals.grandTotal).toFixed(2)}{' '}
                {settings.currency_symbol}).
              </span>
            </div>
          )}
        </div>

        {/* Big Checkout Button (F4) - Solid, vibrant Emerald Green (#059669 / hover #047857) */}
        <Button
          variant="success"
          size="xl"
          onClick={onOpenPayment}
          disabled={isCartEmpty || isNegativeExchangeBlocked}
          icon={<CreditCard className="w-5 h-5" />}
          className="w-full py-3.5 text-lg font-black rounded-xl shadow-md hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed bg-[#059669] hover:bg-[#047857] text-white cursor-pointer"
        >
          {isExchange ? t('complete_exchange_btn') : t('checkout_btn')}
        </Button>
      </div>
    </div>
  );
};
