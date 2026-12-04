import { AuditLogRepository } from '../../infrastructure/repositories/auditLogRepository';
import { AuditLog } from '../../shared/types/models.types';

export class AuditLogService {
  constructor(private auditLogRepo: AuditLogRepository) {}

  getLogs(limit = 100): AuditLog[] {
    return this.auditLogRepo.getLogs(limit);
  }
}
