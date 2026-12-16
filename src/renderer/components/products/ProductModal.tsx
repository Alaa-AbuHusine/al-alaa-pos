import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../i18n';
import { useUiStore } from '../../stores/uiStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Product, Category } from '../../../shared/types/models.types';
import { CreateProductInput, UpdateProductInput } from '../../../shared/types/ipc.types';
import { Plus, Trash2, Check, Barcode, Zap } from 'lucide-react';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product?: Product | null;
  categories: Category[];
  onSaved: () => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  product,
  categories,
  onSaved,
}) => {
  const { t, tr, language } = useTranslation();
  const { showToast } = useUiStore();
  const { settings } = useSettingsStore();
  const currency = settings.currency_symbol || 'د.أ';

  const isEditing = Boolean(product);

  const [sku, setSku] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [costPrice, setCostPrice] = useState<string>('0');
  const [sellingPrice, setSellingPrice] = useState<string>('0');
  const [taxRate, setTaxRate] = useState<string>('15');
  const [initialStock, setInitialStock] = useState<string>('0');
  const [lowStockThreshold, setLowStockThreshold] = useState<string>('5');
  const [active, setActive] = useState<number>(1);
  const [trackInventory, setTrackInventory] = useState<number>(1);
  const [isPromoActive, setIsPromoActive] = useState<number>(0);
  const [promoQty, setPromoQty] = useState<string>('');
  const [promoPrice, setPromoPrice] = useState<string>('');
  const [barcodes, setBarcodes] = useState<{ barcode: string; is_primary: number }[]>([]);
  const [newBarcode, setNewBarcode] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (product) {
        setSku(product.sku);
        setNameAr(product.name_ar);
        setNameEn(product.name_en || '');
        setCategoryId(product.category_id || '');
        setCostPrice(String(product.cost_price));
        setSellingPrice(String(product.selling_price));
        setTaxRate(String(product.tax_rate));
        setLowStockThreshold(String(product.low_stock_threshold));
        setActive(product.active);
        setTrackInventory(product.track_inventory);
        setIsPromoActive(product.is_promo_active ? 1 : 0);
        setPromoQty(product.promo_qty ? String(product.promo_qty) : '');
        setPromoPrice(
          product.promo_price !== null && product.promo_price !== undefined
            ? String(product.promo_price)
            : ''
        );
        setBarcodes(
          product.barcodes?.map((b) => ({ barcode: b.barcode, is_primary: b.is_primary })) ||
            (product.primary_barcode ? [{ barcode: product.primary_barcode, is_primary: 1 }] : [])
        );
      } else {
        // Reset for new product
        setSku(`PRD-${Math.floor(1000 + Math.random() * 9000)}`);
        setNameAr('');
        setNameEn('');
        setCategoryId(categories[0]?.id || '');
        setCostPrice('0');
        setSellingPrice('0');
        setTaxRate('15');
        setInitialStock('10');
        setLowStockThreshold('5');
        setActive(1);
        setTrackInventory(1);
        setIsPromoActive(0);
        setPromoQty('');
        setPromoPrice('');
        setBarcodes([]);
      }
      setNewBarcode('');
      setLoading(false);
    }
  }, [isOpen, product, categories]);

  const handleAddBarcode = () => {
    if (!newBarcode.trim()) return;
    if (barcodes.some((b) => b.barcode === newBarcode.trim())) {
      showToast(tr('الباركود مضاف مسبقاً', 'This barcode is already added'), 'warning');
      return;
    }
    setBarcodes([
      ...barcodes,
      { barcode: newBarcode.trim(), is_primary: barcodes.length === 0 ? 1 : 0 },
    ]);
    setNewBarcode('');
  };

  const handleRemoveBarcode = (code: string) => {
    setBarcodes(barcodes.filter((b) => b.barcode !== code));
  };

  const handleSetPrimaryBarcode = (code: string) => {
    setBarcodes(
      barcodes.map((b) => ({
        ...b,
        is_primary: b.barcode === code ? 1 : 0,
      }))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!sku.trim() || !nameAr.trim()) {
      showToast(t('fill_required_fields'), 'error');
      return;
    }

    const cost = parseFloat(costPrice) || 0;
    const price = parseFloat(sellingPrice) || 0;

    if (price <= 0) {
      showToast(tr('سعر البيع يجب أن يكون أكبر من 0', 'Selling price must be greater than 0'), 'error');
      return;
    }

    const parsedPromoQty = parseInt(promoQty, 10);
    const parsedPromoPrice = parseFloat(promoPrice);

    if (isPromoActive === 1) {
      if (!parsedPromoQty || parsedPromoQty < 2) {
        showToast(tr('يرجى تحديد كمية العرض (حبتين فأكثر)', 'Please set the offer quantity (2 or more)'), 'error');
        return;
      }
      if (isNaN(parsedPromoPrice) || parsedPromoPrice < 0) {
        showToast(tr('يرجى تحديد سعر العرض الإجمالي بشكل صحيح', 'Please enter a valid total offer price'), 'error');
        return;
      }
    }

    setLoading(true);
    try {
      if (isEditing && product) {
        const updateData: UpdateProductInput = {
          id: product.id,
          sku: sku.trim(),
          name_ar: nameAr.trim(),
          name_en: nameEn.trim() || undefined,
          category_id: categoryId ? Number(categoryId) : null,
          cost_price: cost,
          selling_price: price,
          tax_rate: parseFloat(taxRate) || 0,
          track_inventory: trackInventory,
          low_stock_threshold: parseInt(lowStockThreshold, 10) || 5,
          active,
          promo_qty: isPromoActive ? parsedPromoQty : null,
          promo_price: isPromoActive ? parsedPromoPrice : null,
          is_promo_active: isPromoActive,
          barcodes,
        };

        const res = await window.api.products.update(updateData);
        if (res.success) {
          showToast(t('saved_successfully'), 'success');
          onSaved();
          onClose();
        } else {
          showToast(res.error || t('error_occurred'), 'error');
        }
      } else {
        const createData: CreateProductInput = {
          sku: sku.trim(),
          name_ar: nameAr.trim(),
          name_en: nameEn.trim() || undefined,
          category_id: categoryId ? Number(categoryId) : null,
          cost_price: cost,
          selling_price: price,
          tax_rate: parseFloat(taxRate) || 0,
          track_inventory: trackInventory,
          initial_stock: parseInt(initialStock, 10) || 0,
          low_stock_threshold: parseInt(lowStockThreshold, 10) || 5,
          promo_qty: isPromoActive ? parsedPromoQty : null,
          promo_price: isPromoActive ? parsedPromoPrice : null,
          is_promo_active: isPromoActive,
          barcodes,
        };

        const res = await window.api.products.create(createData);
        if (res.success) {
          showToast(t('saved_successfully'), 'success');
          onSaved();
          onClose();
        } else {
          showToast(res.error || t('error_occurred'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || t('error_occurred'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? tr('تعديل بيانات المنتج', 'Edit Product') : t('create_product_btn')}
      maxWidth="2xl"
    >
      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Input
            label={tr('رمز المنتج (SKU) *', 'SKU *')}
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            required
          />

          <div className="flex flex-col gap-1 text-start">
            <label className="text-xs font-semibold text-slate-700">{tr('التصنيف', 'Category')}</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}
              className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">{tr('-- بدون تصنيف --', '-- No category --')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {language === 'ar' ? c.name_ar : c.name_en || c.name_ar}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label={tr('اسم المنتج (بالعربية) *', 'Product name (Arabic) *')}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            required
          />
          <Input
            label={tr('اسم المنتج (بالإنجليزية)', 'Product name (English)')}
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Input
            type="number"
            step="0.01"
            min="0"
            label={`${tr('سعر التكلفة', 'Cost price')} (${currency})`}
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
          />
          <Input
            type="number"
            step="0.01"
            min="0.01"
            label={`${tr('سعر البيع', 'Selling price')} (${currency}) *`}
            value={sellingPrice}
            onChange={(e) => setSellingPrice(e.target.value)}
            required
          />
          <Input
            type="number"
            step="0.1"
            min="0"
            label={tr('نسبة الضريبة (%)', 'Tax rate (%)')}
            value={taxRate}
            onChange={(e) => setTaxRate(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          {!isEditing && (
            <Input
              type="number"
              min="0"
              label={tr('الكمية الافتتاحية للمخزون', 'Opening stock quantity')}
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
            />
          )}
          <Input
            type="number"
            min="0"
            label={tr('حد تنبيه انخفاض المخزون', 'Low-stock alert level')}
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(e.target.value)}
          />
        </div>

        {/* Barcodes Section */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col gap-3">
          <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Barcode className="w-4 h-4 text-blue-600" />
            <span>{tr('إدارة الباركودات المرتبطة بالمنتج', 'Product barcodes')}</span>
          </label>

          <div className="flex gap-2">
            <input
              type="text"
              placeholder={tr('اكتب أو امسح الباركود الجديد...', 'Type or scan a new barcode...')}
              value={newBarcode}
              onChange={(e) => setNewBarcode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddBarcode();
                }
              }}
              className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Button type="button" size="sm" variant="secondary" onClick={handleAddBarcode}>
              <Plus className="w-4 h-4" />
              <span>{tr('إضافة باركود', 'Add barcode')}</span>
            </Button>
          </div>

          {barcodes.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-1">
              {barcodes.map((b) => (
                <div
                  key={b.barcode}
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-mono font-bold ${
                    b.is_primary
                      ? 'bg-blue-100 border-blue-300 text-blue-900'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <span>{b.barcode}</span>
                  {b.is_primary ? (
                    <span className="text-[10px] bg-blue-600 text-white px-1.5 rounded-sm">
                      {t('primary_barcode')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSetPrimaryBarcode(b.barcode)}
                      className="text-[10px] text-blue-600 hover:underline"
                    >
                      {tr('تعيين كرئيسي', 'Set as primary')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveBarcode(b.barcode)}
                    className="text-rose-500 hover:text-rose-700 p-0.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Multi-Buy / Quantity Bundle Promotion Section */}
        <div className="p-4 bg-amber-50/70 border border-amber-200/90 rounded-xl flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-950">
              <input
                type="checkbox"
                checked={isPromoActive === 1}
                onChange={(e) => setIsPromoActive(e.target.checked ? 1 : 0)}
                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
              />
              <span className="flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-600 fill-amber-500" />
                {tr('تفعيل عرض الكمية / باقة التوفير', 'Enable multi-buy offer')}
              </span>
            </label>

            {isPromoActive === 1 && (
              <span className="text-[11px] font-black text-amber-800 bg-amber-200/80 px-2.5 py-0.5 rounded-full border border-amber-300">
                {tr('العرض نشط', 'Offer active')}
              </span>
            )}
          </div>

          {isPromoActive === 1 && (
            <div className="flex flex-col gap-3 pt-2 border-t border-amber-200/60 animate-fade-in">
              <div className="grid grid-cols-2 gap-4">
                <Input
                  type="number"
                  min="2"
                  step="1"
                  label={tr('كمية الباقة في العرض (مثال: 3 قطع) *', 'Bundle quantity (e.g. 3 pcs) *')}
                  placeholder="3"
                  value={promoQty}
                  onChange={(e) => setPromoQty(e.target.value)}
                  required={isPromoActive === 1}
                />
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  label={tr(`السعر الإجمالي للباقة (مثال: 1.00 ${currency}) *`, `Total bundle price (e.g. 1.00 ${currency}) *`)}
                  placeholder="1.00"
                  value={promoPrice}
                  onChange={(e) => setPromoPrice(e.target.value)}
                  required={isPromoActive === 1}
                />
              </div>

              {Boolean(parseInt(promoQty, 10) > 1 && parseFloat(promoPrice) >= 0 && parseFloat(sellingPrice) > 0) && (
                <div className="p-2.5 bg-white/90 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between font-medium">
                  <span>
                    💡 {tr('عند شراء', 'Buying')} <strong className="font-bold">{promoQty}</strong>{' '}
                    {tr('قطع يكون السعر الإجمالي', 'pcs costs')}{' '}
                    <strong className="font-bold">{parseFloat(promoPrice).toFixed(2)}</strong> {currency}{' '}
                    {tr('بدلاً من', 'instead of')} {(parseInt(promoQty, 10) * parseFloat(sellingPrice)).toFixed(2)} {currency}
                  </span>
                  {(parseInt(promoQty, 10) * parseFloat(sellingPrice) - parseFloat(promoPrice)) > 0 && (
                    <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                      {tr('وفر', 'Save')} {(parseInt(promoQty, 10) * parseFloat(sellingPrice) - parseFloat(promoPrice)).toFixed(2)} {currency}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Status Toggle */}
        <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
            <input
              type="checkbox"
              checked={active === 1}
              onChange={(e) => setActive(e.target.checked ? 1 : 0)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
            />
            <span>{tr('منتج مفعل ومتاح للبيع', 'Active and available for sale')}</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
            <input
              type="checkbox"
              checked={trackInventory === 1}
              onChange={(e) => setTrackInventory(e.target.checked ? 1 : 0)}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
            />
            <span>{tr('تتبع كميات المخزون', 'Track stock quantity')}</span>
          </label>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            {t('cancel_btn')}
          </Button>
          <Button type="submit" variant="primary" loading={loading} icon={<Check className="w-4 h-4" />}>
            {tr('حفظ', 'Save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
