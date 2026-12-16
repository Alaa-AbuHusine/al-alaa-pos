import fs from 'fs';
import path from 'path';
import initSqlJs from 'sql.js';
import { getDatabasePath } from '../database/connection';

export class BackupService {
  async createBackup(customBackupDir?: string): Promise<{ success: boolean; filePath?: string; error?: string }> {
    try {
      const sourceDbPath = getDatabasePath();
      if (!fs.existsSync(sourceDbPath)) {
        return { success: false, error: 'ملف قاعدة البيانات غير موجود / Database file not found' };
      }

      const backupDir = customBackupDir || path.join(path.dirname(sourceDbPath), 'backups');
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFileName = `pos_backup_${timestamp}.db`;
      const backupFilePath = path.join(backupDir, backupFileName);

      fs.copyFileSync(sourceDbPath, backupFilePath);

      return {
        success: true,
        filePath: backupFilePath,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'فشل إنشاء نسخة احتياطية / Backup failed',
      };
    }
  }

  async restoreBackup(backupFilePath: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      if (!fs.existsSync(backupFilePath)) {
        return { success: false, error: 'ملف النسخة الاحتياطية غير موجود / Backup file does not exist' };
      }

      // Verify file is a valid SQLite database
      const SQL = await initSqlJs();
      const fileBuffer = fs.readFileSync(backupFilePath);
      const testDb = new SQL.Database(fileBuffer);

      const tableCheck = testDb.exec("SELECT count(*) as count FROM sqlite_master WHERE type='table' AND name='sales'");
      const count = tableCheck.length > 0 && tableCheck[0].values.length > 0 ? Number(tableCheck[0].values[0][0]) : 0;
      testDb.close();

      if (count === 0) {
        return {
          success: false,
          error: 'الملف المحدد ليس نسخة احتياطية صالحة لنظام نقاط البيع / Invalid POS backup database file',
        };
      }

      const targetDbPath = getDatabasePath();

      // Create pre-restore safety backup
      const safetyBackup = `${targetDbPath}.pre_restore_${Date.now()}`;
      if (fs.existsSync(targetDbPath)) {
        fs.copyFileSync(targetDbPath, safetyBackup);
      }

      fs.copyFileSync(backupFilePath, targetDbPath);

      return {
        success: true,
        message: 'تمت استعادة قاعدة البيانات بنجاح، يرجى إعادة تشغيل التطبيق لتحديث الجلسة / Database restored successfully',
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'فشل استعادة النسخة الاحتياطية / Restore failed',
      };
    }
  }
}
