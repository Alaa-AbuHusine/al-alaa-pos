import React, { useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { PackageX, Check } from 'lucide-react';
import { useTranslation } from '../../i18n';

interface OutOfStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  productName?: string;
  availableStock?: number;
  requestedQty?: number;
}

export const OutOfStockModal: React.FC<OutOfStockModalProps> = ({
  isOpen,
  onClose,
  productName,
  availableStock = 0,
  requestedQty = 1,
}) => {
  const { tr } = useTranslation();
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={tr('تنبيه المخزون', 'Stock alert')}
      maxWidth="md"
    >
      <div className="flex flex-col items-center text-center p-2 gap-4 w-full overflow-x-hidden">
        {/* Center Warning Icon */}
        <div className="w-16 h-16 rounded-full bg-rose-100 border-2 border-rose-300 flex items-center justify-center text-rose-600 shadow-inner">
          <PackageX className="w-8 h-8" />
        </div>

        {/* Headline */}
        <div className="flex flex-col gap-1.5 w-full">
          <h3 className="text-xl font-black text-slate-900 tracking-tight">
            {tr('الكمية غير متوفرة في المخزون', 'Not enough stock')}
          </h3>
          {productName && (
            <p className="text-sm font-bold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200 mt-1 break-words">
              {productName}
            </p>
          )}
        </div>

        {/* Stock Info Cards */}
        <div className="w-full bg-rose-50/80 border border-rose-200 rounded-xl p-3 flex items-center justify-around text-xs">
          <div className="flex flex-col items-center">
            <span className="text-slate-500 font-bold">{tr('الكمية المطلوبة', 'Requested quantity')}</span>
            <span className="font-mono font-black text-sm text-slate-800">
              {requestedQty}
            </span>
          </div>
          <div className="h-8 w-px bg-rose-200" />
          <div className="flex flex-col items-center">
            <span className="text-rose-700 font-bold">{tr('المتوفر حالياً', 'Currently available')}</span>
            <span className="font-mono font-black text-sm text-rose-600">
              {availableStock} {tr('قطعة', 'pcs')}
            </span>
          </div>
        </div>

        {/* Dismiss Button */}
        <div className="w-full pt-2">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={onClose}
            icon={<Check className="w-5 h-5" />}
            className="w-full py-3 text-base font-black bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md cursor-pointer"
            autoFocus
          >
            {tr('موافق', 'OK')} (Enter / ESC)
          </Button>
        </div>
      </div>
    </Modal>
  );
};
