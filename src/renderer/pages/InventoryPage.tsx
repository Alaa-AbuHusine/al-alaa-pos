import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { formatDbDateTime } from '../../shared/utils/dateTime';
import { useSettingsStore } from '../stores/settingsStore';
import { Product, LowStockItem, InventoryTransaction, InventoryTransactionType } from '../../shared/types/models.types';
import { StatCard } from '../components/common/StatCard';
import { Button } from '../components/common/Button';
import { StockAdjustmentModal } from '../components/inventory/StockAdjustmentModal';
import { Boxes, AlertTriangle, ArrowUpDown, History, Plus, Layers } from 'lucide-react';

const TRANSACTION_TYPE_LABELS: Record<InventoryTransactionType, [string, string]> = {
  SALE: ['بيع', 'Sale'],
  SALE_RETURN: ['مرتجع بيع', 'Sale return'],
  PURCHASE: ['شراء / توريد', 'Purchase'],
  ADJUSTMENT_IN: ['إضافة للمخزون', 'Stock in'],
  ADJUSTMENT_OUT: ['خصم / تالف', 'Stock out'],
  INITIAL: ['رصيد افتتاحي', 'Opening stock'],
};

export const InventoryPage: React.FC = () => {
  const { t, tr } = useTranslation();
  const { settings } = useSettingsStore();

  const [activeTab, setActiveTab] = useState<'levels' | 'history'>('levels');
  const [products, setProducts] = useState<Product[]>([]);
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      if (window.api?.inventory) {
        const [overview, lowStock, txs] = await Promise.all([
          window.api.inventory.getOverview(),
          window.api.inventory.getLowStock(),
          window.api.inventory.getTransactions({ limit: 100 }),
        ]);
        setProducts(overview);
        setLowStockItems(lowStock);
        setTransactions(txs);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAdjust = (prod: Product) => {
    setSelectedProduct(prod);
    setIsAdjustModalOpen(true);
  };

  const totalUnits = products.reduce((sum, p) => sum + (p.track_inventory ? p.stock_quantity : 0), 0);

  return (
    <div className="h-full w-full p-6 flex flex-col gap-5 overflow-hidden">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">{t('inventory_title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {tr('مراقبة مستويات المخزون، تنبيهات النقص، وسجل الحركات', 'Monitor stock levels, low-stock alerts and movement history')}
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
          <button
            onClick={() => setActiveTab('levels')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'levels'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tr('مستويات المخزون', 'Stock Levels')}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'history'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tr('سجل حركات المخزون', 'Stock Movements')} (Audit Trail)
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard
          title={tr('إجمالي عدد القطع بالمخزن', 'Total units in stock')}
          value={`${totalUnits} ${tr('قطعة', 'pcs')}`}
          subtitle={tr('في جميع المنتجات المتتبعة', 'Across all tracked products')}
          icon={<Boxes className="w-5 h-5" />}
          variant="blue"
        />

        <StatCard
          title={tr('المنتجات المنخفضة المخزون', 'Low-stock products')}
          value={lowStockItems.length}
          subtitle={tr('تتطلب إعادة طلب وتوريد', 'Need reordering')}
          icon={<AlertTriangle className="w-5 h-5" />}
          variant={lowStockItems.length > 0 ? 'amber' : 'emerald'}
        />

        <StatCard
          title={tr('إجمالي المنتجات المسجلة', 'Registered products')}
          value={products.length}
          subtitle={tr('أصناف مفعلة بالنظام', 'Active items')}
          icon={<Layers className="w-5 h-5" />}
          variant="slate"
        />
      </div>

      {/* Main Table Content */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        {activeTab === 'levels' ? (
          /* Stock Levels View */
          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-start border-collapse">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">{tr('رمز المنتج (SKU)', 'SKU')}</th>
                  <th className="px-4 py-3">{t('col_product')}</th>
                  <th className="px-4 py-3">{tr('الباركود الرئيسي', 'Primary Barcode')}</th>
                  <th className="px-4 py-3 text-center">{tr('الكمية الحالية', 'Current Qty')}</th>
                  <th className="px-4 py-3 text-center">{t('low_stock_threshold')}</th>
                  <th className="px-4 py-3 text-center">{tr('حالة المخزون', 'Stock Status')}</th>
                  <th className="px-4 py-3 text-end">{tr('إجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {products.map((p) => {
                  const isLow = p.track_inventory === 1 && p.stock_quantity <= p.low_stock_threshold;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-xs text-slate-700">{p.sku}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{p.name_ar}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        {p.primary_barcode || '-'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-mono font-black text-base text-slate-900">
                          {p.stock_quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-xs text-slate-500">
                        {p.low_stock_threshold}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {p.track_inventory === 0 ? (
                          <span className="text-xs text-slate-400">{tr('غير متتبع', 'Not tracked')}</span>
                        ) : isLow ? (
                          <span className="bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1 justify-center w-fit mx-auto">
                            <AlertTriangle className="w-3 h-3" />
                            {tr('مخزون منخفض', 'Low stock')}
                          </span>
                        ) : (
                          <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full w-fit mx-auto block">
                            {tr('متوفر بشكل جيد', 'In stock')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenAdjust(p)}
                          icon={<ArrowUpDown className="w-3.5 h-3.5" />}
                        >
                          {tr('تعديل المخزون', 'Adjust Stock')}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* Inventory Audit Trail View */
          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-start border-collapse">
              <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">{tr('التاريخ والوقت', 'Date & Time')}</th>
                  <th className="px-4 py-3">{t('col_product')}</th>
                  <th className="px-4 py-3">{t('tx_type')}</th>
                  <th className="px-4 py-3 text-center">{t('tx_qty')}</th>
                  <th className="px-4 py-3 text-center">{t('tx_prev')}</th>
                  <th className="px-4 py-3 text-center">{t('tx_new')}</th>
                  <th className="px-4 py-3">{tr('المستخدم / المسؤول', 'User')}</th>
                  <th className="px-4 py-3">{tr('ملاحظات', 'Notes')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      {tr('لا توجد حركات مسجلة', 'No movements recorded')}
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono text-slate-500">
                        {formatDbDateTime(tx.created_at)}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {tx.product_name_ar}
                        <span className="block text-[11px] text-slate-400 font-normal font-mono">
                          {tx.product_sku}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                            tx.transaction_type === 'SALE'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : tx.transaction_type === 'PURCHASE'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}
                        >
                          {TRANSACTION_TYPE_LABELS[tx.transaction_type]
                            ? tr(...TRANSACTION_TYPE_LABELS[tx.transaction_type])
                            : tx.transaction_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-bold font-mono">
                        {tx.transaction_type === 'SALE' || tx.transaction_type === 'ADJUSTMENT_OUT' ? (
                          <span className="text-rose-600">-{tx.quantity}</span>
                        ) : (
                          <span className="text-emerald-600">+{tx.quantity}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-slate-500">{tx.previous_quantity}</td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-slate-900">{tx.new_quantity}</td>
                      <td className="px-4 py-3 text-slate-700">{tx.user_display_name || tr('النظام', 'System')}</td>
                      <td className="px-4 py-3 text-slate-500">{tx.note || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock Adjustment Modal */}
      <StockAdjustmentModal
        isOpen={isAdjustModalOpen}
        onClose={() => setIsAdjustModalOpen(false)}
        product={selectedProduct}
        onAdjusted={loadData}
      />
    </div>
  );
};
