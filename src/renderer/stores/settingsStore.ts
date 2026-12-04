import { create } from 'zustand';
import { SystemSettings } from '../../shared/types/models.types';
import { DEFAULT_SETTINGS } from '../../shared/constants/defaults';

interface SettingsState {
  settings: SystemSettings;
  isLoading: boolean;
  fetchSettings: () => Promise<void>;
  updateSettings: (newSettings: Partial<SystemSettings>) => Promise<{ success: boolean; error?: string }>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  isLoading: false,

  fetchSettings: async () => {
    set({ isLoading: true });
    try {
      if (window.api?.settings) {
        const loaded = await window.api.settings.getAll();
        if (loaded) {
          set({ settings: loaded, isLoading: false });
          return;
        }
      }
    } catch (e) {
      console.error('Failed to fetch settings', e);
    }
    set({ isLoading: false });
  },

  updateSettings: async (newSettings) => {
    try {
      if (window.api?.settings) {
        const res = await window.api.settings.update(newSettings);
        if (res.success) {
          set((state) => ({ settings: { ...state.settings, ...newSettings } }));
          return { success: true };
        }
        return { success: false, error: res.error };
      }
      return { success: false, error: 'API not available' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update settings' };
    }
  },
}));
