import { SettingsRepository } from '../../infrastructure/repositories/settingsRepository';
import { AuditLogRepository } from '../../infrastructure/repositories/auditLogRepository';
import { SystemSettings } from '../../shared/types/models.types';
import { SettingsSchema } from '../../shared/validation/schemas';

export class SettingsService {
  constructor(
    private settingsRepo: SettingsRepository,
    private auditLogRepo: AuditLogRepository
  ) {}

  getAll(): SystemSettings {
    return this.settingsRepo.getAll();
  }

  update(settings: Partial<SystemSettings>, userId?: number): { success: boolean; error?: string } {
    try {
      this.settingsRepo.update(settings);

      this.auditLogRepo.log({
        userId,
        action: 'SETTINGS_UPDATED',
        entityType: 'SETTINGS',
        newValue: JSON.stringify(settings),
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل تحديث الإعدادات / Failed to update settings' };
    }
  }
}
