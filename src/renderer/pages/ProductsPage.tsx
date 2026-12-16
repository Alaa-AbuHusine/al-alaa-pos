import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { useSettingsStore } from '../stores/settingsStore';
import { useUiStore } from '../stores/uiStore';
import { Product, Category } from '../../shared/types/models.types';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ProductModal } from '../components/products/ProductModal';
import { Plus, Search, Edit2, Trash2, Tag, Check, X, AlertTriangle, Zap } from 'lucide-react';

export const ProductsPage: React.FC = () => {
  const { t, tr, language } = useTranslation();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | ''>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<number | null>(null);

  const fetchCategories = async () => {
    try {
      if (window.api?.categories) {
        const data = await window.api.categories.getAll();
        setCategories(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchProducts = async () => {
    setLoading(true);
    try {
      if (window.api?.products) {
        const data = await window.api.products.getAll({
          category_id: selectedCategory ? Number(selectedCategory) : undefined,
          search: search.trim() || undefined,
        });
        setProducts(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [selectedCategory, search]);

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = async (prod: Product) => {
    try {
      if (window.api?.products) {
        const fullProd = await window.api.products.getById(prod.id);
        setEditingProduct(fullProd || prod);
        setIsModalOpen(true);
      }
    } catch {
      setEditingProduct(prod);
      setIsModalOpen(true);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingProductId) return;
    try {
      if (window.api?.products) {
        const res = await window.api.products.delete(deletingProductId);
        if (res.success) {
          showToast(tr('تم تعطيل المنتج بنجاح', 'Product deactivated'), 'success');
          fetchProducts();
        } else {
          showToast(res.error || tr('فشل حذف المنتج', 'Failed to delete the product'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || tr('فشل حذف المنتج', 'Failed to delete the product'), 'error');
    } finally {
      setDeletingProductId(null);
    }
  };

  return (
    <div className="h-full w-full p-6 flex flex-col gap-5 overflow-hidden">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">{t('products_catalog')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{tr('إدارة قائمة الأصناف، الأسعار، والباركودات', 'Manage items, prices and barcodes')}</p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenCreate}
          icon={<Plus className="w-5 h-5" />}
          className="font-bold"
        >
          {t('create_product_btn')}
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="flex items-center gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex-1">
          <Input
            placeholder={t('search_products')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </div>

        <div className="w-64">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value ? Number(e.target.value) : '')}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">{t('all_categories')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_ar}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Table */}
      <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-start border-collapse">
            <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase tracking-wider sticky top-0 border-b border-slate-200 backdrop-blur-xs">
              <tr>
                <th className="px-4 py-3">{tr('رمز المنتج (SKU)', 'SKU')}</th>
                <th className="px-4 py-3">{t('product_name_ar')}</th>
                <th className="px-4 py-3">{tr('التصنيف', 'Category')}</th>
                <th className="px-4 py-3">{t('cost_price')}</th>
                <th className="px-4 py-3">{t('selling_price')}</th>
                <th className="px-4 py-3 text-center">{t('stock_qty')}</th>
                <th className="px-4 py-3 text-center">{t('active_status')}</th>
                <th className="px-4 py-3 text-end">{tr('إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    {tr('لا توجد منتجات مطابقة للبحث', 'No products match your search')}
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-xs text-slate-700">{p.sku}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      <div>{p.name_ar}</div>
                      {p.name_en && <div className="text-xs text-slate-400 font-normal">{p.name_en}</div>}
                      {Boolean(p.is_promo_active && p.promo_qty && p.promo_price !== null && p.promo_price !== undefined) && (
                        <div className="mt-1">
                          <span className="bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1">
                            <Zap className="w-2.5 h-2.5 text-amber-600 fill-amber-500" />
                            <span>
                              {tr('عرض باقة', 'Bundle offer')}: {p.promo_qty} {tr('بسعر', 'for')} {p.promo_price?.toFixed(2)}{' '}
                              {settings.currency_symbol}
                            </span>
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {(language === 'ar' ? p.category_name_ar : p.category_name_en || p.category_name_ar) || '-'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {p.cost_price.toFixed(2)} {settings.currency_symbol}
                    </td>
                    <td className="px-4 py-3 font-mono font-black text-sm text-blue-700">
                      <div>{p.selling_price.toFixed(2)} {settings.currency_symbol}</div>
                      {Boolean(p.is_promo_active && p.promo_qty && p.promo_price !== null && p.promo_price !== undefined) && (
                        <div className="text-[10px] text-amber-700 font-bold font-sans">
                          ({p.promo_qty} {tr('بـ', 'for')} {p.promo_price?.toFixed(2)})
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-bold">
                      {p.track_inventory === 1 ? (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                            p.stock_quantity <= p.low_stock_threshold
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {p.stock_quantity}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">{tr('غير متتبع', 'Not tracked')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${
                          p.active === 1
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {p.active === 1 ? (
                          <>
                            <Check className="w-3 h-3" />
                            {t('active')}
                          </>
                        ) : (
                          <>
                            <X className="w-3 h-3" />
                            {t('inactive')}
                          </>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title={tr('تعديل المنتج', 'Edit product')}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingProductId(p.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title={tr('تعطيل / حذف', 'Deactivate / delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <ProductModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        product={editingProduct}
        categories={categories}
        onSaved={fetchProducts}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletingProductId)}
        onClose={() => setDeletingProductId(null)}
        onConfirm={handleDeleteConfirm}
        title={tr('تأكيد تعطيل المنتج', 'Confirm Product Deactivation')}
        description={tr(
          'هل أنت متأكد من تعطيل هذا المنتج؟ لن يظهر في شاشة البيع، ولكن ستظل سجلات المبيعات السابقة محفوظة.',
          'Are you sure you want to deactivate this product? It will no longer appear on the sale screen, but past sales records are kept.'
        )}
        confirmText={tr('تعطيل المنتج', 'Deactivate')}
      />
    </div>
  );
};
