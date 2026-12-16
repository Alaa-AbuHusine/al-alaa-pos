import React from 'react';
import { useTranslation } from '../../i18n';
import { usePosCartStore } from '../../stores/posCartStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Play, Trash2, Clock, ShoppingBag } from 'lucide-react';

interface HeldSalesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HeldSalesModal: React.FC<HeldSalesModalProps> = ({ isOpen, onClose }) => {
  const { t, tr } = useTranslation();
  const { heldSales, recallHeldSale, removeHeldSale } = usePosCartStore();
  const { settings } = useSettingsStore();

  const handleRecall = (id: string) => {
    recallHeldSale(id);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('recall_sale')} maxWidth="lg">
      <div className="flex flex-col gap-4">
        {heldSales.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-sm">
            {tr('لا توجد فواتير معلقة حالياً', 'No held sales')}
          </div>
        ) : (
          <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto">
            {heldSales.map((held) => {
              const totalItems = held.items.reduce((sum, i) => sum + i.quantity, 0);
              const subtotal = held.items.reduce((sum, i) => sum + i.line_total, 0);

              return (
                <div
                  key={held.id}
                  className="p-4 bg-slate-50 hover:bg-blue-50/50 border border-slate-200 rounded-2xl flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{held.customerNote}</span>
                      <span className="bg-slate-200 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {held.heldAt}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>
                        {totalItems} {tr('قطع', 'pcs')}
                      </span>
                      <span>•</span>
                      <span className="font-bold text-blue-700">
                        {subtotal.toFixed(2)} {settings.currency_symbol}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeHeldSale(held.id)}
                      className="text-rose-600 hover:bg-rose-50 border-rose-200"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>

                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleRecall(held.id)}
                      icon={<Play className="w-3.5 h-3.5" />}
                    >
                      {tr('استرجاع الفاتورة', 'Recall invoice')}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};
