import { UserRepository } from '../../infrastructure/repositories/userRepository';
import { AuditLogRepository } from '../../infrastructure/repositories/auditLogRepository';
import { UserSummary, Role, Permission } from '../../shared/types/models.types';
import { CreateUserInput, UpdateUserInput } from '../../shared/types/ipc.types';
import { UserFormSchema } from '../../shared/validation/schemas';

export class UserService {
  constructor(
    private userRepo: UserRepository,
    private auditLogRepo: AuditLogRepository
  ) {}

  getAll(): UserSummary[] {
    return this.userRepo.getAll();
  }

  getById(id: number): UserSummary | null {
    return this.userRepo.getById(id);
  }

  create(input: CreateUserInput, actorUserId?: number): { success: boolean; user?: UserSummary; error?: string } {
    try {
      const validation = UserFormSchema.safeParse(input);
      if (!validation.success) {
        return {
          success: false,
          error: validation.error.errors.map((e) => e.message).join('\n'),
        };
      }

      const user = this.userRepo.create(input);

      this.auditLogRepo.log({
        userId: actorUserId,
        action: 'USER_CREATED',
        entityType: 'USER',
        entityId: user.id,
        newValue: JSON.stringify({ username: user.username, role: user.role_name }),
      });

      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل إنشاء المستخدم / Failed to create the user' };
    }
  }

  update(input: UpdateUserInput, actorUserId?: number): { success: boolean; user?: UserSummary; error?: string } {
    try {
      const user = this.userRepo.update(input);

      this.auditLogRepo.log({
        userId: actorUserId,
        action: 'USER_UPDATED',
        entityType: 'USER',
        entityId: user.id,
        newValue: JSON.stringify({ displayName: user.display_name, active: user.active }),
      });

      return { success: true, user };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل تحديث بيانات المستخدم / Failed to update the user' };
    }
  }

  delete(id: number, actorUserId?: number): { success: boolean; error?: string } {
    try {
      const existing = this.userRepo.getById(id);
      if (!existing) {
        return { success: false, error: 'المستخدم غير موجود / User not found' };
      }

      this.userRepo.delete(id);

      this.auditLogRepo.log({
        userId: actorUserId,
        action: 'USER_DELETED',
        entityType: 'USER',
        entityId: id,
        oldValue: JSON.stringify({ username: existing.username, role: existing.role_name }),
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل حذف المستخدم / Failed to delete the user' };
    }
  }

  getRoles(): Role[] {
    return this.userRepo.getRoles();
  }

  getPermissions(): Permission[] {
    return this.userRepo.getPermissions();
  }

  updateRolePermissions(
    roleId: number,
    permissions: string[],
    actorUserId?: number
  ): { success: boolean; error?: string } {
    try {
      this.userRepo.updateRolePermissions(roleId, permissions);

      this.auditLogRepo.log({
        userId: actorUserId,
        action: 'ROLE_PERMISSIONS_UPDATED',
        entityType: 'ROLE',
        entityId: roleId,
        newValue: JSON.stringify({ permissionsCount: permissions.length }),
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل تحديث صلاحيات الدور / Failed to update role permissions' };
    }
  }
}
