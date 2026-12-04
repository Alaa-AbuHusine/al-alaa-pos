import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../stores/authStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useUiStore } from '../stores/uiStore';
import { useTranslation } from '../i18n';
import { ArrowRight, ShoppingCart } from 'lucide-react';
import storeLogo from '../assets/logo.png';

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { user } = useAuthStore();
  const { settings } = useSettingsStore();
  const { currentRoute, setCurrentRoute } = useUiStore();
  const { t, language } = useTranslation();

  const [dateTimeStr, setDateTimeStr] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const daysAr = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

      const dayName = language === 'ar' ? daysAr[now.getDay()] : daysEn[now.getDay()];
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();

      let hours = now.getHours();
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      const isPm = hours >= 12;
      hours = hours % 12;
      if (hours === 0) hours = 12;
      const hoursStr = String(hours).padStart(2, '0');
      const period = language === 'ar' ? (isPm ? 'م' : 'ص') : isPm ? 'PM' : 'AM';

      setDateTimeStr(`${dayName}، ${dd}/${mm}/${yyyy} | ${hoursStr}:${minutes}:${seconds} ${period}`);
    };

    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, [language]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#F1F5F9] text-[#0F172A] select-none">
      {/* Streamlined Header Bar - Deep Navy Slate (#0F172A) */}
      <header className="h-11 sm:h-12 bg-[#0F172A] text-white px-3 sm:px-4 py-1 flex items-center justify-between shadow-xs shrink-0 z-30 border-b border-slate-800/80">
        {/* Left: Store Branding & Live Database Status */}
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <img
              src={storeLogo}
              alt="متجر العلاء"
              className="h-7.5 w-auto max-w-[34px] object-contain shrink-0 drop-shadow-xs"
            />
            <div>
              <h1 className="font-bold text-[12px] leading-tight text-white">{settings.store_name}</h1>
              <div className="flex items-center gap-1 text-[9px] text-slate-400">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{t('database_status_online')}</span>
              </div>
            </div>
          </div>

          {/* If navigated outside of POS, provide quick back to POS button */}
          {currentRoute !== 'pos' && (
            <button
              onClick={() => setCurrentRoute('pos')}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition-all cursor-pointer mr-4"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>العودة لشاشة المبيعات (POS)</span>
            </button>
          )}
        </div>

        {/* Right: Cashier Profile & Live Clock */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Live Date & Time */}
          <div className="hidden sm:flex items-center font-mono text-[10.5px] text-slate-300 bg-slate-800/60 px-2.5 py-1 rounded-md border border-slate-700/50 leading-none whitespace-nowrap">
            <span className="text-slate-300 font-medium tracking-tight">{dateTimeStr}</span>
          </div>

          <div className="h-4 w-px bg-slate-800 hidden sm:block" />

          {/* Current Cashier / User Badge */}
          <div className="flex items-center gap-2 bg-slate-800/40 px-2.5 py-1 rounded-md border border-slate-700/40">
            <div className="w-6 h-6 rounded-full bg-blue-600/80 border border-blue-400/40 flex items-center justify-center font-bold text-[10px] text-white">
              {user?.display_name.charAt(0) || 'U'}
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold text-white leading-tight">{user?.display_name}</div>
              <div className="text-[9px] text-slate-400 font-normal leading-none">
                {user?.role_name === 'ADMIN' ? t('role_admin') : t('role_cashier')}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Screen Content */}
      <main className="flex-1 overflow-hidden relative">{children}</main>
    </div>
  );
};
