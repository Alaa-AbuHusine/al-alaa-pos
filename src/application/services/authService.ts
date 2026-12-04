import { UserRepository } from '../../infrastructure/repositories/userRepository';
import { AuditLogRepository } from '../../infrastructure/repositories/auditLogRepository';
import { verifyPassword } from '../../infrastructure/security/passwordHasher';
import { UserSummary } from '../../shared/types/models.types';

export class AuthService {
  private currentSession: {
    user: UserSummary | null;
    permissions: string[];
  } = { user: null, permissions: [] };

  constructor(
    private userRepo: UserRepository,
    private auditLogRepo: AuditLogRepository
  ) {}

  login(credentials: { username?: string; employeeId?: string; password: string }): {
    success: boolean;
    user?: UserSummary;
    permissions?: string[];
    error?: string;
  } {
    const rawIdentifier = credentials.username || credentials.employeeId || '';
    const cleanIdentifier = String(rawIdentifier).trim();

    if (!cleanIdentifier || !credentials.password) {
      return {
        success: false,
        error: 'يرجى إدخال الرقم الوظيفي وكلمة المرور / Please enter employee ID and password',
      };
    }

    const user = this.userRepo.getByUsername(cleanIdentifier);

    if (!user) {
      return {
        success: false,
        error: 'اسم المستخدم أو الرقم الوظيفي غير موجود / Invalid Employee ID or username',
      };
    }

    if (user.active !== 1) {
      return {
        success: false,
        error: 'هذا الحساب معطل، يرجى مراجعة المسؤول / Account is deactivated',
      };
    }

    const isValid = verifyPassword(credentials.password, user.password_hash);
    if (!isValid) {
      return {
        success: false,
        error: 'كلمة المرور غير صحيحة / Invalid password',
      };
    }

    this.userRepo.updateLastLogin(user.id);
    const permissions = this.userRepo.getUserPermissions(user.id);

    const userSummary: UserSummary = {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      role_id: user.role_id,
      role_name: user.role_name!,
      active: user.active,
      last_login_at: user.last_login_at,
      created_at: user.created_at,
    };

    this.currentSession = {
      user: userSummary,
      permissions,
    };

    this.auditLogRepo.log({
      userId: user.id,
      action: 'USER_LOGIN',
      entityType: 'USER',
      entityId: user.id,
    });

    return {
      success: true,
      user: userSummary,
      permissions,
    };
  }

  logout(): boolean {
    if (this.currentSession.user) {
      this.auditLogRepo.log({
        userId: this.currentSession.user.id,
        action: 'USER_LOGOUT',
        entityType: 'USER',
        entityId: this.currentSession.user.id,
      });
    }

    this.currentSession = {
      user: null,
      permissions: [],
    };
    return true;
  }

  getCurrentSession(): {
    user: UserSummary | null;
    permissions: string[];
  } {
    return this.currentSession;
  }

  /**
   * Server-side authorization check used by the IPC layer.
   * Permissions are re-read from the database so role changes apply immediately.
   * Administrators are always allowed (same rule as the renderer).
   */
  authorize(permission?: string): { allowed: true; user: UserSummary } | { allowed: false; error: string } {
    const user = this.currentSession.user;
    if (!user) {
      return { allowed: false, error: 'يجب تسجيل الدخول أولاً / You must be logged in' };
    }

    const dbUser = this.userRepo.getByUsername(user.username);
    if (!dbUser || dbUser.active !== 1) {
      return { allowed: false, error: 'هذا الحساب معطل / Account is deactivated' };
    }

    if (!permission || dbUser.role_name === 'ADMIN') {
      return { allowed: true, user };
    }

    const permissions = this.userRepo.getUserPermissions(user.id);
    this.currentSession = { user, permissions };
    if (!permissions.includes(permission)) {
      return {
        allowed: false,
        error: 'ليس لديك صلاحية لتنفيذ هذه العملية / You do not have permission to perform this action',
      };
    }
    return { allowed: true, user };
  }
}
