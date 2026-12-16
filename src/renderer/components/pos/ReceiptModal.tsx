import React, { useState } from 'react';
import { useTranslation } from '../../i18n';
import { useUiStore } from '../../stores/uiStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { ThermalReceiptPreview } from '../receipt/ThermalReceiptPreview';
import { ReceiptData } from '../../../shared/types/printer.types';
import { printThermalReceipt } from '../../utils/printReceipt';
import { Printer, CheckCircle } from 'lucide-react';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: ReceiptData | null;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  receiptData,
}) => {
  const { t, tr } = useTranslation();
  const { showToast } = useUiStore();
  const [isPrinting, setIsPrinting] = useState(false);

  if (!receiptData) return null;

  const handlePrint = async () => {
    setIsPrinting(true);
    try {
      // 1. Send to hardware ESC/POS printer if available
      if (window.api?.printer) {
        try {
          await window.api.printer.printReceipt(receiptData);
        } catch (e) {
          console.warn('[Printer] Hardware print attempt:', e);
        }
      }

      // 2. Trigger dedicated 58mm printable layout for virtual print & Save as PDF
      printThermalReceipt(receiptData);
      showToast(tr('تم فتح نافذة الطباعة أو الحفظ كـ PDF (58mm)', 'Print / save as PDF window opened (58mm)'), 'success');
    } catch (err: any) {
      showToast(err.message || tr('فشلت الطباعة', 'Printing failed'), 'warning');
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('receipt_title')} maxWidth="md">
      <div className="flex flex-col gap-4">
        {/* Receipt Scroll Container */}
        <div className="max-h-[62vh] overflow-y-auto p-4 bg-slate-100 rounded-2xl flex justify-center border border-slate-200 shadow-inner">
          <ThermalReceiptPreview receipt={receiptData} />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <Button
            variant="outline"
            size="lg"
            onClick={handlePrint}
            loading={isPrinting}
            icon={<Printer className="w-5 h-5 text-blue-600" />}
            className="font-bold border-blue-200 hover:bg-blue-50 text-blue-900"
          >
            {tr('طباعة / حفظ PDF', 'Print / Save PDF')}
          </Button>

          <Button
            variant="success"
            size="lg"
            onClick={onClose}
            icon={<CheckCircle className="w-5 h-5" />}
            className="flex-1 font-bold"
          >
            {t('close_receipt')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
