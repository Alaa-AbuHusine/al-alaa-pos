import {
  BarChart3,
  Boxes,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { PERMISSIONS } from '../shared/constants/permissions';
import type { TranslationKeys } from './i18n';
import type { PageRoute } from './stores/uiStore';

export interface NavItem {
  route: PageRoute;
  labelKey: TranslationKeys;
  icon: LucideIcon;
  /** Permission required to open the page; undefined = every logged-in user. */
  permission?: string;
}

/** Single source of truth for the app's pages: used by the sidebar and the route guard. */
export const NAV_ITEMS: NavItem[] = [
  { route: 'pos', labelKey: 'nav_pos', icon: ShoppingCart },
  { route: 'products', labelKey: 'nav_products', icon: Package, permission: PERMISSIONS.PRODUCTS_VIEW },
  { route: 'inventory', labelKey: 'nav_inventory', icon: Boxes, permission: PERMISSIONS.INVENTORY_VIEW },
  { route: 'sales', labelKey: 'nav_sales', icon: Receipt, permission: PERMISSIONS.SALES_VIEW },
  { route: 'customers', labelKey: 'nav_customers', icon: UserCheck, permission: PERMISSIONS.CUSTOMERS_VIEW },
  { route: 'reports', labelKey: 'nav_reports', icon: BarChart3, permission: PERMISSIONS.REPORTS_VIEW },
  { route: 'users', labelKey: 'nav_users', icon: Users, permission: PERMISSIONS.USERS_VIEW },
  { route: 'settings', labelKey: 'nav_settings', icon: Settings, permission: PERMISSIONS.SETTINGS_VIEW },
];

export const ROUTE_PERMISSIONS: Partial<Record<PageRoute, string>> = Object.fromEntries(
  NAV_ITEMS.filter((item) => item.permission).map((item) => [item.route, item.permission]),
);
