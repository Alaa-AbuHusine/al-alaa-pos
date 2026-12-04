import { IDatabase } from '../../main/database/connection';
import { AuditLog } from '../../shared/types/models.types';

export class AuditLogRepository {
  constructor(private db: IDatabase) {}

  log(data: {
    userId?: number | null;
    action: string;
    entityType: string;
    entityId?: string | number | null;
    oldValue?: string | null;
    newValue?: string | null;
  }): void {
    const insert = this.db.prepare(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_value, new_value)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insert.run(
      data.userId || null,
      data.action,
      data.entityType,
      data.entityId ? String(data.entityId) : null,
      data.oldValue || null,
      data.newValue || null
    );
  }

  getLogs(limit = 100): AuditLog[] {
    const sql = `
      SELECT al.*, u.display_name as user_display_name
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      ORDER BY al.created_at DESC
      LIMIT ?
    `;
    return this.db.prepare(sql).all(limit) as AuditLog[];
  }
}
