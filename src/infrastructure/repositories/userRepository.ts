import { IDatabase } from '../../main/database/connection';
import { User, UserSummary, Role, Permission, RoleName } from '../../shared/types/models.types';
import { CreateUserInput, UpdateUserInput } from '../../shared/types/ipc.types';
import { hashPassword } from '../security/passwordHasher';

export class UserRepository {
  constructor(private db: IDatabase) {}

  getAll(): UserSummary[] {
    const sql = `
      SELECT u.id, u.username, u.display_name, u.role_id, r.name as role_name,
             u.active, u.last_login_at, u.created_at
      FROM users u
      JOIN roles r ON u.role_id = r.id
      ORDER BY u.id ASC
    `;
    return this.db.prepare(sql).all() as UserSummary[];
  }

  getById(id: number): UserSummary | null {
    const sql = `
      SELECT u.id, u.username, u.display_name, u.role_id, r.name as role_name,
             u.active, u.last_login_at, u.created_at
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.id = ?
    `;
    const row = this.db.prepare(sql).get(id) as UserSummary | undefined;
    return row || null;
  }

  getByUsername(username: string | number): User | null {
    if (username === undefined || username === null) return null;
    const clean = String(username).trim();
    if (!clean) return null;

    const sql = `
      SELECT u.*, r.name as role_name
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE LOWER(TRIM(u.username)) = LOWER(TRIM(?))
         OR CAST(u.username AS TEXT) = ?
         OR u.username = ?
    `;
    const row = this.db.prepare(sql).get(clean, clean, clean) as any;
    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      display_name: row.display_name,
      password_hash: row.password_hash,
      role_id: row.role_id,
      role_name: row.role_name as RoleName,
      active: Number(row.active),
      last_login_at: row.last_login_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  create(input: CreateUserInput): UserSummary {
    const existing = this.getByUsername(input.username);
    if (existing) {
      throw new Error('الرقم الوظيفي / اسم المستخدم موجود مسبقاً / Username already exists');
    }

    const hashed = hashPassword(input.password);
    const insert = this.db.prepare(`
      INSERT INTO users (username, display_name, password_hash, role_id, active)
      VALUES (?, ?, ?, ?, 1)
    `);

    const info = insert.run(
      String(input.username).trim().toLowerCase(),
      input.display_name.trim(),
      hashed,
      input.role_id
    );

    return this.getById(Number(info.lastInsertRowid))!;
  }

  update(input: UpdateUserInput): UserSummary {
    if (input.password && input.password.trim().length > 0) {
      const hashed = hashPassword(input.password);
      this.db
        .prepare(`
          UPDATE users SET
            display_name = ?, password_hash = ?, role_id = ?, active = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(input.display_name.trim(), hashed, input.role_id, input.active, input.id);
    } else {
      this.db
        .prepare(`
          UPDATE users SET
            display_name = ?, role_id = ?, active = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(input.display_name.trim(), input.role_id, input.active, input.id);
    }

    return this.getById(input.id)!;
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM users WHERE id = ?').run(id);
  }

  updateLastLogin(userId: number): void {
    this.db
      .prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(userId);
  }

  getRoles(): Role[] {
    const roles = this.db.prepare('SELECT * FROM roles ORDER BY id ASC').all() as Role[];
    const permQuery = this.db.prepare(`
      SELECT p.code
      FROM permissions p
      JOIN role_permissions rp ON rp.permission_id = p.id
      WHERE rp.role_id = ?
    `);

    return roles.map((role) => {
      const perms = permQuery.all(role.id) as { code: string }[];
      return {
        ...role,
        permissions: perms.map((p) => p.code),
      };
    });
  }

  getPermissions(): Permission[] {
    return this.db.prepare('SELECT * FROM permissions ORDER BY category, id ASC').all() as Permission[];
  }

  updateRolePermissions(roleId: number, permissionCodes: string[]): void {
    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM role_permissions WHERE role_id = ?').run(roleId);

      const allPerms = this.db.prepare('SELECT id, code FROM permissions').all() as { id: number; code: string }[];
      const permMap = new Map(allPerms.map((p) => [p.code, p.id]));
      const insert = this.db.prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)');

      for (const code of permissionCodes) {
        const permId = permMap.get(code);
        if (permId) {
          insert.run(roleId, permId);
        }
      }
    });
    tx();
  }

  getUserPermissions(userId: number): string[] {
    const sql = `
      SELECT DISTINCT p.code
      FROM permissions p
      JOIN role_permissions rp ON rp.permission_id = p.id
      JOIN users u ON u.role_id = rp.role_id
      WHERE u.id = ? AND u.active = 1
    `;
    const rows = this.db.prepare(sql).all(userId) as { code: string }[];
    return rows.map((r) => r.code);
  }
}
