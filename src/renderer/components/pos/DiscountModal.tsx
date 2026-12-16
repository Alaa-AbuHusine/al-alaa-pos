import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../i18n';
import { usePosCartStore } from '../../stores/posCartStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { DiscountType } from '../../../shared/types/models.types';
import { Percent, DollarSign, Check } from 'lucide-react';

interface DiscountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DiscountModal: React.FC<DiscountModalProps> = ({ isOpen, onClose }) => {
  const { t, tr } = useTranslation();
  const { invoiceDiscountType, invoiceDiscountValue, setInvoiceDiscount } = usePosCartStore();

  const [type, setType] = useState<DiscountType>('PERCENTAGE');
  const [value, setValue] = useState<string>('0');

  useEffect(() => {
    if (isOpen) {
      setType(invoiceDiscountType);
      setValue(String(invoiceDiscountValue));
    }
  }, [isOpen, invoiceDiscountType, invoiceDiscountValue]);

  const handleApply = () => {
    const numericVal = parseFloat(value) || 0;
    setInvoiceDiscount(type, numericVal);
    onClose();
  };

  const handleClear = () => {
    setInvoiceDiscount('PERCENTAGE', 0);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('apply_discount')} maxWidth="md">
      <div className="flex flex-col gap-5">
        {/* Type Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            onClick={() => setType('PERCENTAGE')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
              type === 'PERCENTAGE' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Percent className="w-4 h-4" />
            <span>{tr('نسبة مئوية (%)', 'Percentage (%)')}</span>
          </button>

          <button
            onClick={() => setType('FIXED')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
              type === 'FIXED' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>{tr('مبلغ ثابت', 'Fixed amount')}</span>
          </button>
        </div>

        {/* Value Input */}
        <div className="flex flex-col gap-1 text-start">
          <label className="text-xs font-bold text-slate-700">{tr('قيمة الخصم', 'Discount value')}</label>
          <input
            type="number"
            min="0"
            max={type === 'PERCENTAGE' ? 100 : undefined}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full h-12 bg-slate-50 border-2 border-slate-200 rounded-xl px-4 text-xl font-bold font-mono text-slate-900 focus:outline-none focus:border-blue-500"
            autoFocus
          />
        </div>

        {/* Quick percentage buttons */}
        {type === 'PERCENTAGE' && (
          <div className="grid grid-cols-4 gap-2">
            {[5, 10, 15, 20].map((pct) => (
              <button
                key={pct}
                onClick={() => setValue(String(pct))}
                className="py-2 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 font-bold text-xs rounded-lg border border-slate-200 transition-colors"
              >
                {pct}%
              </button>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <Button variant="outline" onClick={handleClear} className="text-rose-600">
            {tr('إلغاء الخصم', 'Remove discount')}
          </Button>

          <Button
            variant="primary"
            onClick={handleApply}
            icon={<Check className="w-4 h-4" />}
            className="flex-1 font-bold"
          >
            {tr('تطبيق الخصم', 'Apply discount')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
