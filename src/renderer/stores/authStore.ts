import { create } from 'zustand';
import { UserSummary } from '../../shared/types/models.types';
import { PERMISSIONS } from '../../shared/constants/permissions';

interface AuthState {
  user: UserSummary | null;
  permissions: string[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: { username: string; password: string }) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
  refreshPermissions: () => Promise<void>;
  hasPermission: (permissionCode: string) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  permissions: [],
  isAuthenticated: false,
  isLoading: true,

  checkSession: async () => {
    try {
      if (window.api?.auth) {
        const session = await window.api.auth.getCurrentSession();
        if (session && session.user) {
          set({
            user: session.user,
            permissions: session.permissions || [],
            isAuthenticated: true,
            isLoading: false,
          });
          return;
        }
      }
    } catch (e) {
      console.error('Session check failed', e);
    }
    set({ user: null, permissions: [], isAuthenticated: false, isLoading: false });
  },

  refreshPermissions: async () => {
    const { user } = get();
    if (!user) return;
    if (user.role_name === 'ADMIN') {
      set({ permissions: Object.values(PERMISSIONS) });
      return;
    }

    try {
      if (window.api?.users?.getRoles) {
        const roles = await window.api.users.getRoles();
        const userRole = roles.find((r) => r.name === user.role_name || r.id === (user as any).role_id);
        if (userRole && userRole.permissions) {
          set({ permissions: userRole.permissions });
          return;
        }
      }

      if (window.api?.auth?.getCurrentSession) {
        const session = await window.api.auth.getCurrentSession();
        if (session?.permissions) {
          set({ permissions: session.permissions });
        }
      }
    } catch (e) {
      console.error('Failed to refresh permissions', e);
    }
  },

  login: async (credentials) => {
    try {
      if (!window.api?.auth) {
        return { success: false, error: 'API unavailable' };
      }
      const res = await window.api.auth.login(credentials);
      if (res.success && res.user) {
        set({
          user: res.user,
          permissions: res.permissions || [],
          isAuthenticated: true,
        });
        return { success: true };
      }
      return { success: false, error: res.error || 'Invalid credentials' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Login failed' };
    }
  },

  logout: async () => {
    try {
      if (window.api?.auth) {
        await window.api.auth.logout();
      }
    } catch (e) {
      console.error('Logout error', e);
    }
    set({ user: null, permissions: [], isAuthenticated: false });
  },

  hasPermission: (permissionCode: string) => {
    const { user, permissions } = get();
    if (!user) return false;
    if (user.role_name === 'ADMIN') return true;
    return permissions.includes(permissionCode);
  },
}));
