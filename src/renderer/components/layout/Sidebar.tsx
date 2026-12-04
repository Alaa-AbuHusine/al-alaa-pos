import React, { useState } from 'react';
import { ChevronsLeft, ChevronsRight, LogOut } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { useUiStore } from '../../stores/uiStore';
import { useTranslation } from '../../i18n';
import { NAV_ITEMS } from '../../navigation';

const COLLAPSED_KEY = 'pos_sidebar_collapsed';

const readCollapsed = (): boolean => {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Back-office navigation. Shown on every page except the POS screen, which stays
 * full width for the cashier. Only pages the user is allowed to open are listed.
 */
export const Sidebar: React.FC = () => {
  const { hasPermission, logout } = useAuthStore();
  const { currentRoute, setCurrentRoute } = useUiStore();
  const { t, isRtl } = useTranslation();
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const items = NAV_ITEMS.filter((item) => !item.permission || hasPermission(item.permission));
  const [posItem, ...managementItems] = items;

  // The arrow points towards the screen edge to collapse, and away from it to expand.
  const CollapseIcon = collapsed === isRtl ? ChevronsLeft : ChevronsRight;

  const renderItem = (item: (typeof items)[number], highlight = false) => {
    const Icon = item.icon;
    const isActive = currentRoute === item.route;
    const label = t(item.labelKey);
    return (
      <button
        key={item.route}
        type="button"
        onClick={() => setCurrentRoute(item.route)}
        title={collapsed ? label : undefined}
        aria-current={isActive ? 'page' : undefined}
        className={`group relative w-full flex items-center gap-3 rounded-lg text-[13px] font-bold transition-colors cursor-pointer ${
          collapsed ? 'justify-center px-0 py-2.5' : 'px-3 py-2.5'
        } ${
          isActive
            ? 'bg-blue-600 text-white shadow-sm'
            : highlight
              ? 'bg-emerald-600/15 text-emerald-300 hover:bg-emerald-600/25 hover:text-emerald-200'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
        }`}
      >
        <Icon className="w-[18px] h-[18px] shrink-0" />
        {!collapsed && <span className="truncate">{label}</span>}
      </button>
    );
  };

  return (
    <aside
      className={`shrink-0 h-full bg-[#0F172A] border-e border-slate-800/80 flex flex-col transition-[width] duration-200 ${
        collapsed ? 'w-16' : 'w-56'
      }`}
    >
      <nav className="flex-1 overflow-y-auto p-2 space-y-1">
        {posItem && renderItem(posItem, true)}

        {managementItems.length > 0 && (
          <>
            <div className="pt-3 pb-1">
              {collapsed ? (
                <div className="mx-3 h-px bg-slate-800" />
              ) : (
                <span className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {isRtl ? 'الإدارة' : 'Management'}
                </span>
              )}
            </div>
            {managementItems.map((item) => renderItem(item))}
          </>
        )}
      </nav>

      <div className="p-2 border-t border-slate-800 space-y-1">
        <button
          type="button"
          onClick={() => logout()}
          title={collapsed ? t('logout_btn') : undefined}
          className={`w-full flex items-center gap-3 rounded-lg text-[13px] font-bold text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-colors cursor-pointer ${
            collapsed ? 'justify-center py-2.5' : 'px-3 py-2.5'
          }`}
        >
          <LogOut className="w-[18px] h-[18px] shrink-0" />
          {!collapsed && <span>{t('logout_btn')}</span>}
        </button>
        <button
          type="button"
          onClick={toggleCollapsed}
          title={collapsed ? (isRtl ? 'توسيع القائمة' : 'Expand menu') : undefined}
          className={`w-full flex items-center gap-3 rounded-lg text-[12px] font-semibold text-slate-400 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer ${
            collapsed ? 'justify-center py-2' : 'px-3 py-2'
          }`}
        >
          <CollapseIcon className="w-4 h-4 shrink-0" />
          {!collapsed && <span>{isRtl ? 'طي القائمة' : 'Collapse menu'}</span>}
        </button>
      </div>
    </aside>
  );
};
