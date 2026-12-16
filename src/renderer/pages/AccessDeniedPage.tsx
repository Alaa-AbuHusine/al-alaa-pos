import React from 'react';
import { useTranslation } from '../i18n';
import { useUiStore } from '../stores/uiStore';
import { ShieldAlert, ShoppingCart, ArrowRight } from 'lucide-react';

interface AccessDeniedPageProps {
  requiredPermission?: string;
  onReturnToPos?: () => void;
}

export const AccessDeniedPage: React.FC<AccessDeniedPageProps> = ({
  requiredPermission,
  onReturnToPos,
}) => {
  const { t, tr } = useTranslation();
  const { setCurrentRoute } = useUiStore();

  const handleReturn = () => {
    if (onReturnToPos) {
      onReturnToPos();
    } else {
      setCurrentRoute('pos');
    }
  };

  return (
    <div className="h-full w-full flex items-center justify-center p-6 bg-slate-100 select-none">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 shadow-xl text-center flex flex-col items-center gap-4 animate-in fade-in zoom-in-95 duration-200">
        <div className="w-20 h-20 bg-rose-50 text-rose-600 rounded-3xl flex items-center justify-center shadow-inner border border-rose-100">
          <ShieldAlert className="w-10 h-10" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h2 className="text-xl font-black text-slate-900">{tr('غير مصرح بالدخول', 'Access Denied')}</h2>
          <p className="text-xs font-semibold text-slate-500 leading-relaxed">
            {tr(
              'ليس لديك الصلاحيات الكافية للوصول إلى هذه الشاشة. يرجى التواصل مع مسؤول النظام لمنحك الصلاحيات اللازمة.',
              'You do not have permission to open this screen. Please contact your system administrator to grant you access.'
            )}
          </p>
        </div>

        {requiredPermission && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-[11px] font-mono font-bold text-slate-600">
            {tr('الصلاحية المطلوبة', 'Required permission')}: <span className="text-rose-600">{requiredPermission}</span>
          </div>
        )}

        <div className="w-full pt-2">
          <button
            onClick={handleReturn}
            className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 active:scale-98"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>{tr('العودة إلى شاشة نقطة البيع (POS)', 'Back to the POS screen')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
