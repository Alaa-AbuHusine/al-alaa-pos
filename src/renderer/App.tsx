import React, { useEffect } from 'react';
import { useAuthStore } from './stores/authStore';
import { useSettingsStore } from './stores/settingsStore';
import { useUiStore } from './stores/uiStore';
import { ROUTE_PERMISSIONS } from './navigation';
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
import { trNow } from './i18n';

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
        <span className="text-sm font-bold text-slate-300">{trNow('جاري تحميل نظام نقاط البيع...', 'Loading the POS system...')}</span>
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
