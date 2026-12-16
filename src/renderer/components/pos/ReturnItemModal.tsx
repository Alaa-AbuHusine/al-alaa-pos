import React, { useState, useEffect, useCallback } from 'react';
import { usePosCartStore } from '../../stores/posCartStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { RotateCcw, Minus, Trash2, X, Check } from 'lucide-react';
import { useTranslation } from '../../i18n';

interface ReturnItemModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReturnItemModal: React.FC<ReturnItemModalProps> = ({ isOpen, onClose }) => {
  const { items, decrementItemQuantity, removeItem } = usePosCartStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();
  const { tr } = useTranslation();

  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);

  // Auto-select first item when modal opens or when selected item changes
  useEffect(() => {
    if (isOpen && items.length > 0) {
      if (!selectedProductId || !items.some((i) => i.product_id === selectedProductId)) {
        setSelectedProductId(items[0].product_id);
      }
    }
  }, [isOpen, items, selectedProductId]);

  // If cart is empty while modal is open, auto-close
  useEffect(() => {
    if (isOpen && items.length === 0) {
      onClose();
    }
  }, [isOpen, items.length, onClose]);

  const selectedItem = items.find((i) => i.product_id === selectedProductId) || items[0] || null;

  // Option 1: Decrement selected item by 1
  const handleDecrement = useCallback(() => {
    if (!selectedItem) return;

    const absQty = Math.abs(selectedItem.quantity);
    const itemName = selectedItem.name_ar;

    decrementItemQuantity(selectedItem.product_id, selectedItem.is_return, settings.tax_rate, settings.tax_enabled);

    if (absQty > 1) {
      showToast(
        tr(
          `تم إنقاص كمية [${itemName}] قطعة واحدة (المتبقي: ${absQty - 1})`,
          `Reduced [${itemName}] by one (remaining: ${absQty - 1})`
        ),
        'info'
      );
    } else {
      showToast(tr(`تم حذف الصنف [${itemName}] بالكامل من السلة`, `Removed [${itemName}] from the cart`), 'info');
    }
  }, [selectedItem, decrementItemQuantity, settings, showToast, tr]);

  // Option 2: Remove entire line
  const handleRemoveAll = useCallback(() => {
    if (!selectedItem) return;

    const itemName = selectedItem.name_ar;
    removeItem(selectedItem.product_id);
    showToast(tr(`تم حذف [${itemName}] بالكامل من السلة`, `Removed [${itemName}] from the cart`), 'info');
  }, [selectedItem, removeItem, showToast, tr]);

  // Keyboard navigation within the modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const currentIndex = items.findIndex((i) => i.product_id === selectedProductId);
        if (currentIndex < items.length - 1) {
          setSelectedProductId(items[currentIndex + 1].product_id);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const currentIndex = items.findIndex((i) => i.product_id === selectedProductId);
        if (currentIndex > 0) {
          setSelectedProductId(items[currentIndex - 1].product_id);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleDecrement();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRemoveAll();
        } else {
          handleDecrement();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, items, selectedProductId, handleDecrement, handleRemoveAll, onClose]);

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={tr('إرجاع / حذف مادة من السلة (F3)', 'Return / Remove Item from Cart (F3)')} maxWidth="lg">
      <div className="flex flex-col gap-4">
        {/* Helper Banner */}
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 px-4 py-3 rounded-2xl text-blue-900 text-xs">
          <RotateCcw className="w-5 h-5 text-blue-600 shrink-0" />
          <div className="leading-relaxed">
            {tr('اختر المادة من القائمة ثم اضغط على', 'Pick an item from the list, then press')}{' '}
            <strong>{tr('حذف (خصم 1)', 'Remove (−1)')}</strong>{' '}
            {tr('لإنقاص كميتها، أو', 'to reduce its quantity, or')} <strong>{tr('حذف الكل', 'Remove All')}</strong>{' '}
            {tr('لحذف السطر كاملاً.', 'to delete the whole line.')}
          </div>
        </div>

        {/* Items List Table */}
        <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs max-h-72 overflow-y-auto">
          <table className="w-full text-start border-collapse">
            <thead className="bg-slate-50 text-xs font-bold text-slate-600 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-4 py-3 w-5/12">{tr('المنتج', 'Product')}</th>
                <th className="px-3 py-3 w-3/12 text-center">{tr('رمز المادة / الباركود', 'Item Code / Barcode')}</th>
                <th className="px-3 py-3 w-2/12 text-center">{tr('سعر الوحدة', 'Unit Price')}</th>
                <th className="px-3 py-3 w-1/12 text-center">{tr('الكمية', 'Qty')}</th>
                <th className="px-4 py-3 w-2/12 text-end">{tr('الإجمالي', 'Total')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const isSelected = selectedProductId === item.product_id;
                const displayCode = item.barcode || item.sku || '-';
                const isItemReturn = item.is_return || item.quantity < 0;

                return (
                  <tr
                    key={item.product_id}
                    onClick={() => setSelectedProductId(item.product_id)}
                    className={`cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-blue-50/90 font-bold border-s-4 border-s-blue-600 ring-1 ring-blue-500/20'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                        <span className="text-sm font-bold text-slate-900 leading-tight">
                          {item.name_ar}
                        </span>
                        {isItemReturn && (
                          <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0">
                            {tr('مرتجع', 'Return')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                        {displayCode}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center font-mono font-bold text-sm text-slate-800">
                      {item.unit_price.toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className="font-mono font-black text-sm text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-lg border border-blue-200">
                        {Math.abs(item.quantity)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-end font-mono font-black text-sm text-slate-900">
                      {item.line_total.toFixed(2)} {settings.currency_symbol}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Selected Item Summary Callout */}
        {selectedItem && (
          <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500">{tr('المادة المحددة:', 'Selected item:')}</span>
              <span className="font-bold text-slate-900">{selectedItem.name_ar}</span>
              <span className="font-mono font-bold text-blue-700">({Math.abs(selectedItem.quantity)} {tr('قطع', 'pcs')})</span>
            </div>
            <div className="text-slate-500 font-mono">
              {tr('الإجمالي', 'Total')}: <strong className="text-slate-900">{selectedItem.line_total.toFixed(2)} {settings.currency_symbol}</strong>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4 mt-1">
          <div className="flex items-center gap-2">
            {/* Button 1: Decrement 1 */}
            <Button
              variant="primary"
              size="lg"
              onClick={handleDecrement}
              disabled={!selectedItem}
              icon={<Minus className="w-5 h-5" />}
              className="font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-md px-5"
            >
              {tr('حذف (خصم 1)', 'Remove (−1)')}
            </Button>

            {/* Button 2: Delete All */}
            <Button
              variant="danger"
              size="lg"
              onClick={handleRemoveAll}
              disabled={!selectedItem}
              icon={<Trash2 className="w-5 h-5" />}
              className="font-bold shadow-md px-5 bg-[#EF4444] hover:bg-[#DC2626]"
            >
              {tr('حذف الكل', 'Remove All')}
            </Button>
          </div>

          {/* Close Button */}
          <Button
            variant="secondary"
            size="lg"
            onClick={onClose}
            icon={<X className="w-4 h-4" />}
            className="font-bold px-4"
          >
            {tr('إلغاء', 'Cancel')} (ESC)
          </Button>
        </div>
      </div>
    </Modal>
  );
};
