import { IDatabase } from '../../main/database/connection';
import { SystemSettings } from '../../shared/types/models.types';
import { DEFAULT_SETTINGS } from '../../shared/constants/defaults';

export class SettingsRepository {
  constructor(private db: IDatabase) {}

  getAll(): SystemSettings {
    const rows = this.db.prepare('SELECT key, value, type FROM settings').all() as {
      key: string;
      value: string;
      type: string;
    }[];

    const settingsObj: any = { ...DEFAULT_SETTINGS };

    for (const row of rows) {
      if (row.type === 'boolean') {
        settingsObj[row.key] = row.value === 'true';
      } else if (row.type === 'number') {
        settingsObj[row.key] = parseFloat(row.value);
      } else if (row.type === 'json') {
        try {
          settingsObj[row.key] = JSON.parse(row.value);
        } catch {
          settingsObj[row.key] = row.value;
        }
      } else {
        settingsObj[row.key] = row.value;
      }
    }

    return settingsObj as SystemSettings;
  }

  update(settings: Partial<SystemSettings>): void {
    const updateTx = this.db.transaction(() => {
      const upsert = this.db.prepare(`
        INSERT INTO settings (key, value, type, updated_at)
        VALUES (?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          type = excluded.type,
          updated_at = CURRENT_TIMESTAMP
      `);

      for (const [key, val] of Object.entries(settings)) {
        if (val !== undefined) {
          const type = typeof val;
          const stringVal = type === 'object' ? JSON.stringify(val) : String(val);
          upsert.run(key, stringVal, type);
        }
      }
    });

    updateTx();
  }
}
