import React, { useState } from 'react';
import { useTranslation } from '../../i18n';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Product } from '../../../shared/types/models.types';
import { StockAdjustmentInput } from '../../../shared/types/ipc.types';
import { Check, Plus, Minus } from 'lucide-react';

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onAdjusted: () => void;
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  product,
  onAdjusted,
}) => {
  const { t, tr } = useTranslation();
  const { user } = useAuthStore();
  const { showToast } = useUiStore();

  const [type, setType] = useState<'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'PURCHASE'>('ADJUSTMENT_IN');
  const [quantity, setQuantity] = useState<string>('1');
  const [note, setNote] = useState<string>('');
  const [loading, setLoading] = useState(false);

  if (!product) return null;

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();

    const qty = parseInt(quantity, 10) || 0;
    if (qty <= 0) {
      showToast(tr('الكمية يجب أن تكون أكبر من 0', 'Quantity must be greater than 0'), 'error');
      return;
    }

    if (!user) {
      showToast(tr('يرجى تسجيل الدخول', 'Please log in'), 'error');
      return;
    }

    // Negative if OUT, positive if IN or PURCHASE
    const effectiveQty = type === 'ADJUSTMENT_OUT' ? -qty : qty;

    setLoading(true);
    try {
      if (window.api?.inventory) {
        const res = await window.api.inventory.adjustStock({
          productId: product.id,
          quantity: effectiveQty,
          type,
          note: note.trim() || undefined,
          userId: user.id,
        });

        if (res.success) {
          showToast(tr('تم تعديل كمية المخزون بنجاح', 'Stock quantity updated'), 'success');
          onAdjusted();
          onClose();
        } else {
          showToast(res.error || tr('فشل التعديل', 'Adjustment failed'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || tr('فشل التعديل', 'Adjustment failed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('adjust_stock_btn')} maxWidth="md">
      <form onSubmit={handleAdjust} className="flex flex-col gap-4">
        {/* Product summary */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
          <div>
            <h4 className="font-bold text-sm text-slate-900">{product.name_ar}</h4>
            <span className="text-xs text-slate-500 font-mono">SKU: {product.sku}</span>
          </div>
          <div className="text-start">
            <span className="text-xs text-slate-400 block">{tr('الكمية الحالية:', 'Current qty:')}</span>
            <span className="text-lg font-black text-blue-700">{product.stock_quantity}</span>
          </div>
        </div>

        {/* Transaction Type */}
        <div className="flex flex-col gap-1 text-start">
          <label className="text-xs font-bold text-slate-700">{tr('نوع حركة التعديل', 'Adjustment type')}</label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setType('ADJUSTMENT_IN')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                type === 'ADJUSTMENT_IN'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              + {tr('إضافة للمخزون', 'Stock in')}
            </button>
            <button
              type="button"
              onClick={() => setType('PURCHASE')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                type === 'PURCHASE'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              + {tr('شراء / توريد', 'Purchase')}
            </button>
            <button
              type="button"
              onClick={() => setType('ADJUSTMENT_OUT')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all border ${
                type === 'ADJUSTMENT_OUT'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              - {tr('خصم / تالف', 'Stock out / damaged')}
            </button>
          </div>
        </div>

        {/* Quantity */}
        <Input
          type="number"
          min="1"
          label={tr('الكمية المراد تعديلها *', 'Quantity to adjust *')}
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          required
        />

        {/* Note */}
        <div className="flex flex-col gap-1 text-start">
          <label className="text-xs font-bold text-slate-700">{tr('سبب التعديل / ملاحظات', 'Reason / notes')}</label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tr('مثال: جرد دوري، بضاعة تالفة، شحنة جديدة...', 'e.g. stock count, damaged goods, new shipment...')}
            className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            {t('cancel_btn')}
          </Button>
          <Button type="submit" variant="primary" loading={loading} icon={<Check className="w-4 h-4" />}>
            {tr('تأكيد التعديل', 'Confirm Adjustment')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
