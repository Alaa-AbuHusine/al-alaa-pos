import React, { useEffect } from 'react';
import { useAuthStore } from './stores/authStore';
import { useSettingsStore } from './stores/settingsStore';
import { useUiStore, PageRoute } from './stores/uiStore';
import { PERMISSIONS } from '../shared/constants/permissions';
import { LoginPage } from './pages/LoginPage';
import { MainLayout } from './layouts/MainLayout';
import { PosPage } from './pages/PosPage';
import { ProductsPage } from './pages/ProductsPage';
import { InventoryPage } from './pages/InventoryPage';
import { SalesHistoryPage } from './pages/SalesHistoryPage';
import { CustomersPage } from './pages/CustomersPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { ToastContainer } from './components/common/ToastContainer';

const ROUTE_PERMISSIONS: Partial<Record<PageRoute, string>> = {
  products: PERMISSIONS.PRODUCTS_VIEW,
  inventory: PERMISSIONS.INVENTORY_VIEW,
  sales: PERMISSIONS.SALES_VIEW,
  customers: PERMISSIONS.CUSTOMERS_VIEW,
  reports: PERMISSIONS.REPORTS_VIEW,
  users: PERMISSIONS.USERS_VIEW,
  settings: PERMISSIONS.SETTINGS_VIEW,
};

export const App: React.FC = () => {
  const { isAuthenticated, isLoading, checkSession, hasPermission } = useAuthStore();
  const { fetchSettings } = useSettingsStore();
  const { currentRoute, setCurrentRoute } = useUiStore();

  useEffect(() => {
    checkSession();
    fetchSettings();
  }, []);

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-900 text-white">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
        <span className="text-sm font-bold text-slate-300">جاري تحميل نظام نقاط البيع...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage />
        <ToastContainer />
      </>
    );
  }

  const renderRoute = () => {
    // 1. Strict Route Guard check
    const requiredPermission = ROUTE_PERMISSIONS[currentRoute];
    if (requiredPermission && !hasPermission(requiredPermission)) {
      return (
        <AccessDeniedPage
          requiredPermission={requiredPermission}
          onReturnToPos={() => setCurrentRoute('pos')}
        />
      );
    }

    // 2. Render permitted route page
    switch (currentRoute) {
      case 'pos':
        return <PosPage />;
      case 'products':
        return <ProductsPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'sales':
        return <SalesHistoryPage />;
      case 'customers':
        return <CustomersPage />;
      case 'reports':
        return <ReportsPage />;
      case 'users':
        return <UsersPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <PosPage />;
    }
  };

  return (
    <MainLayout>
      {renderRoute()}
      <ToastContainer />
    </MainLayout>
  );
};
