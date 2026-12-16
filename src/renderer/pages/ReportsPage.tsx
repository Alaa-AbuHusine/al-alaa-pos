import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { toLocalDateString } from '../../shared/utils/dateTime';
import { useSettingsStore } from '../stores/settingsStore';
import { DailyReportSummary, ProductSaleReportItem } from '../../shared/types/models.types';
import { StatCard } from '../components/common/StatCard';
import { DollarSign, ShoppingBag, Banknote, CreditCard, Tag, TrendingUp, Calendar } from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const { t, tr } = useTranslation();
  const { settings } = useSettingsStore();

  const [date, setDate] = useState<string>(() => toLocalDateString());
  const [dailySummary, setDailySummary] = useState<DailyReportSummary | null>(null);
  const [productSales, setProductSales] = useState<ProductSaleReportItem[]>([]);
  const [valuation, setValuation] = useState<{ totalItems: number; totalCostValue: number; totalRetailValue: number } | null>(null);
  const [loading, setLoading] = useState(false);

  const loadReports = async () => {
    setLoading(true);
    try {
      if (window.api?.reports) {
        const [summary, prodSales, val] = await Promise.all([
          window.api.reports.getDailySummary(date),
          window.api.reports.getProductSales(date, date),
          window.api.reports.getInventoryValuation(),
        ]);
        setDailySummary(summary);
        setProductSales(prodSales);
        setValuation(val);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [date]);

  return (
    <div className="h-full w-full p-6 flex flex-col gap-5 overflow-hidden">
      {/* Header & Date Picker */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">{t('reports_title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {tr('مؤشرات المبيعات اليومية، أداء المنتجات، وتقييم المخزون', 'Daily sales KPIs, product performance and inventory valuation')}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
          <Calendar className="w-4 h-4 text-blue-600" />
          <span className="text-xs font-bold text-slate-600">{tr('تاريخ التقرير:', 'Report date:')}</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="text-xs font-bold text-slate-900 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200 focus:outline-none"
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          title={t('today_sales')}
          value={`${(dailySummary?.totalSales || 0).toFixed(2)} ${settings.currency_symbol}`}
          subtitle={`${tr('صافي الإيراد', 'Net revenue')}: ${(dailySummary?.netRevenue || 0).toFixed(2)}`}
          icon={<DollarSign className="w-5 h-5" />}
          variant="emerald"
        />

        <StatCard
          title={t('transactions_count')}
          value={`${dailySummary?.totalTransactions || 0} ${tr('عملية', 'transactions')}`}
          subtitle={`${tr('خصومات', 'Discounts')}: ${(dailySummary?.totalDiscount || 0).toFixed(2)}`}
          icon={<ShoppingBag className="w-5 h-5" />}
          variant="blue"
        />

        <StatCard
          title={t('cash_sales')}
          value={`${(dailySummary?.cashSales || 0).toFixed(2)} ${settings.currency_symbol}`}
          subtitle={tr('سداد نقدي مباشر', 'Paid in cash')}
          icon={<Banknote className="w-5 h-5" />}
          variant="amber"
        />

        <StatCard
          title={t('card_sales')}
          value={`${(dailySummary?.cardSales || 0).toFixed(2)} ${settings.currency_symbol}`}
          subtitle={tr('شبكة وبطاقات ائتمان', 'Card payments')}
          icon={<CreditCard className="w-5 h-5" />}
          variant="purple"
        />
      </div>

      {/* Two Column Layout: Product Sales Table + Valuation Summary */}
      <div className="flex-1 grid grid-cols-12 gap-5 overflow-hidden">
        {/* Top Selling Products */}
        <div className="col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <span>{t('top_selling_products')}</span>
            </h3>
            <span className="text-xs text-slate-400 font-medium">
              {tr('لتاريخ', 'For')}: {date}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-start border-collapse">
              <thead className="bg-slate-50/50 text-xs font-bold text-slate-500 uppercase sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">{tr('رمز المنتج (SKU)', 'SKU')}</th>
                  <th className="px-4 py-3">{t('col_product')}</th>
                  <th className="px-4 py-3 text-center">{tr('الكمية المباعة', 'Qty Sold')}</th>
                  <th className="px-4 py-3 text-center">{tr('الخصومات', 'Discounts')}</th>
                  <th className="px-4 py-3 text-end">{tr('إجمالي الإيراد', 'Revenue')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {productSales.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      {tr('لا توجد مبيعات مسجلة في هذا اليوم', 'No sales recorded on this day')}
                    </td>
                  </tr>
                ) : (
                  productSales.map((ps) => (
                    <tr key={ps.product_id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-xs text-slate-700">{ps.sku}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{ps.name_ar}</td>
                      <td className="px-4 py-3 text-center font-bold font-mono text-slate-800">
                        {ps.quantity_sold}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-xs text-slate-500">
                        {ps.total_discount > 0 ? `-${ps.total_discount.toFixed(2)}` : '0.00'}
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-black text-sm text-emerald-700">
                        {ps.total_revenue.toFixed(2)} {settings.currency_symbol}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Inventory Valuation Card */}
        <div className="col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col gap-4">
          <h3 className="font-bold text-sm text-slate-800 border-b border-slate-100 pb-2">
            {t('inventory_valuation')}
          </h3>

          <div className="flex flex-col gap-3">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-xs text-slate-500 font-medium block">{tr('إجمالي عدد القطع المخزنة', 'Total units in stock')}</span>
              <span className="text-xl font-black text-slate-900">{valuation?.totalItems || 0} {tr('قطعة', 'pcs')}</span>
            </div>

            <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100">
              <span className="text-xs text-blue-700 font-medium block">{t('total_cost_val')}</span>
              <span className="text-xl font-black text-blue-950 font-mono">
                {(valuation?.totalCostValue || 0).toFixed(2)} {settings.currency_symbol}
              </span>
            </div>

            <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100">
              <span className="text-xs text-emerald-700 font-medium block">{t('total_retail_val')}</span>
              <span className="text-xl font-black text-emerald-950 font-mono">
                {(valuation?.totalRetailValue || 0).toFixed(2)} {settings.currency_symbol}
              </span>
            </div>

            <div className="p-4 bg-purple-50/50 rounded-xl border border-purple-100">
              <span className="text-xs text-purple-700 font-medium block">{tr('هامش الربح التقديري المتوقع', 'Estimated profit margin')}</span>
              <span className="text-xl font-black text-purple-950 font-mono">
                {(
                  (valuation?.totalRetailValue || 0) - (valuation?.totalCostValue || 0)
                ).toFixed(2)}{' '}
                {settings.currency_symbol}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
