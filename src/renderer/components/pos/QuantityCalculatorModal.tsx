import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../i18n';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { CartItem } from '../../../shared/types/models.types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Delete, Check, X } from 'lucide-react';

interface QuantityCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: CartItem | null;
  onConfirm: (newQuantity: number) => void;
}

export const QuantityCalculatorModal: React.FC<QuantityCalculatorModalProps> = ({
  isOpen,
  onClose,
  item,
  onConfirm,
}) => {
  const { tr } = useTranslation();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();
  const [qtyString, setQtyString] = useState<string>('1');
  const currency = settings.currency_symbol || 'د.أ';

  useEffect(() => {
    if (isOpen && item) {
      setQtyString(String(Math.abs(item.quantity) || 1));
    }
  }, [isOpen, item]);

  const handleDigit = (digit: string) => {
    setQtyString((prev) => {
      if (prev === '0' || prev === '') {
        return digit;
      }
      if (prev.length >= 6) return prev;
      return prev + digit;
    });
  };

  const handleDot = () => {
    setQtyString((prev) => {
      if (prev.includes('.')) return prev;
      if (prev === '' || prev === '0') return '0.';
      return prev + '.';
    });
  };

  const handleBackspace = () => {
    setQtyString((prev) => {
      if (prev.length <= 1) return '0';
      return prev.slice(0, -1);
    });
  };

  const handleClear = () => {
    setQtyString('0');
  };

  const handleApply = () => {
    const parsed = parseFloat(qtyString);
    if (isNaN(parsed) || parsed <= 0) {
      showToast(tr('يرجى إدخال كمية صحيحة أكبر من 0', 'Please enter a valid quantity greater than 0'), 'warning');
      return;
    }

    if (item && item.track_inventory === 1 && !item.is_return) {
      if (parsed > item.stock_quantity && !settings.allow_negative_stock) {
        showToast(
          tr(
            `المتوفر في المخزون فقط ${item.stock_quantity} قطعة`,
            `Only ${item.stock_quantity} pcs in stock`
          ),
          'error'
        );
        return;
      }
    }

    const finalQty = item?.is_return ? -parsed : parsed;
    onConfirm(finalQty);
    onClose();
  };

  // Physical keyboard support when modal is active
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        e.stopPropagation();
        handleDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        e.stopPropagation();
        handleDot();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        handleApply();
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'Delete') {
        e.preventDefault();
        e.stopPropagation();
        handleClear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, qtyString, item]);

  if (!item) return null;

  const currentParsedQty = parseFloat(qtyString) || 0;
  const isReturn = Boolean(item.is_return);

  // Calculate promotional discount preview if applicable
  let promoSavings = 0;
  if (
    item.is_promo_active &&
    item.promo_qty &&
    item.promo_price !== null &&
    item.promo_price !== undefined &&
    currentParsedQty >= item.promo_qty &&
    !isReturn
  ) {
    const bundles = Math.floor(currentParsedQty / item.promo_qty);
    const remainder = currentParsedQty % item.promo_qty;
    const promoTotal = bundles * item.promo_price + remainder * item.unit_price;
    promoSavings = Math.max(0, currentParsedQty * item.unit_price - promoTotal);
  }

  const estimatedSubtotal = currentParsedQty * item.unit_price - promoSavings;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tr('تعديل الكمية', 'Edit Quantity')}
      maxWidth="sm"
    >
      <div className="flex flex-col gap-4">
        {/* Product Details Header */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between">
          <div>
            <h4 className="font-bold text-sm text-slate-900 leading-tight">
              {item.name_ar}
            </h4>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
              <span>
                {tr('سعر الوحدة', 'Unit price')}:{' '}
                <strong className="text-slate-800 font-mono">
                  {item.unit_price.toFixed(2)} {currency}
                </strong>
              </span>
              {item.track_inventory === 1 && !isReturn && (
                <span>
                  • {tr('المتوفر', 'In stock')}:{' '}
                  <strong className="text-slate-800 font-mono">{item.stock_quantity}</strong>
                </span>
              )}
            </div>
          </div>
          {isReturn && (
            <span className="bg-rose-500 text-white text-xs font-black px-2 py-0.5 rounded-md">
              {tr('مرتجع', 'Return')}
            </span>
          )}
        </div>

        {/* Large Quantity & Subtotal Display Screen */}
        <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-col gap-1.5 shadow-inner">
          <div className="flex items-center justify-between text-xs text-slate-400 font-bold">
            <span>{tr('الكمية المطلوبة', 'Quantity')}</span>
            <span>{tr('الإجمالي المقدر', 'Estimated total')}</span>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="text-4xl font-black font-mono tracking-wider text-blue-400">
              {qtyString || '0'}
              <span className="text-base text-slate-400 ms-2 font-sans font-normal">{tr('قطعة', 'pcs')}</span>
            </div>
            <div className="text-2xl font-black font-mono text-emerald-400">
              {estimatedSubtotal.toFixed(2)} <span className="text-xs font-sans">{currency}</span>
            </div>
          </div>
        </div>

        {/* Pure Standard Numeric Keypad (Digits 0-9, C, ., ⌫) */}
        <div dir="ltr" className="grid grid-cols-3 gap-2">
          {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-14 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 rounded-xl text-2xl font-black font-mono text-slate-900 shadow-2xs transition-all active:scale-95 flex items-center justify-center cursor-pointer"
            >
              {digit}
            </button>
          ))}

          {/* Clear Button (C) */}
          <button
            type="button"
            onClick={handleClear}
            className="h-14 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 border border-rose-200 rounded-xl text-lg font-black text-rose-700 shadow-2xs transition-all active:scale-95 flex items-center justify-center cursor-pointer"
            title={tr('مسح (C)', 'Clear (C)')}
          >
            C
          </button>

          {/* Zero (0) */}
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 rounded-xl text-2xl font-black font-mono text-slate-900 shadow-2xs transition-all active:scale-95 flex items-center justify-center cursor-pointer"
          >
            0
          </button>

          {/* Decimal Point (.) */}
          <button
            type="button"
            onClick={handleDot}
            className="h-14 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-300 rounded-xl text-2xl font-black font-mono text-slate-900 shadow-2xs transition-all active:scale-95 flex items-center justify-center cursor-pointer"
          >
            .
          </button>
        </div>

        {/* Backspace Button */}
        <div dir="ltr" className="grid grid-cols-1">
          <button
            type="button"
            onClick={handleBackspace}
            className="h-11 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 border border-slate-300 rounded-xl text-slate-700 font-bold text-xs shadow-2xs transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
            title={tr('تراجع (Backspace)', 'Backspace')}
          >
            <Delete className="w-4 h-4" />
            <span>{tr('تراجع (Backspace)', 'Backspace')}</span>
          </button>
        </div>

        {/* Action Buttons: Confirm & Cancel */}
        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="flex-1 py-3 font-bold flex items-center justify-center gap-2"
          >
            <X className="w-4 h-4" />
            <span>{tr('إلغاء', 'Cancel')} (ESC)</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleApply}
            icon={<Check className="w-4 h-4" />}
            className="flex-1 py-3 font-black bg-[#1D4ED8] hover:bg-[#1E40AF] shadow-md flex items-center justify-center gap-2 text-white"
          >
            {tr('تأكيد', 'Confirm')} (Enter)
          </Button>
        </div>
      </div>
    </Modal>
  );
};
