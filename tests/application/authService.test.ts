import { describe, it, expect, beforeEach } from 'vitest';
import { createDatabase, IDatabase } from '../../src/main/database/connection';
import { runMigrations } from '../../src/main/database/migrator';
import { seedDatabase } from '../../src/main/database/seed';
import { UserRepository } from '../../src/infrastructure/repositories/userRepository';
import { AuditLogRepository } from '../../src/infrastructure/repositories/auditLogRepository';
import { AuthService } from '../../src/application/services/authService';
import { UserService } from '../../src/application/services/userService';
import { PERMISSIONS } from '../../src/shared/constants/permissions';

describe('AuthService & Production RBAC (Admin 72102 / 2005)', () => {
  let db: IDatabase;
  let authService: AuthService;
  let userService: UserService;
  let userRepo: UserRepository;

  beforeEach(async () => {
    // In-memory isolated database
    db = await createDatabase(':memory:');
    runMigrations(db);
    seedDatabase(db);

    userRepo = new UserRepository(db);
    const auditLogRepo = new AuditLogRepository(db);
    authService = new AuthService(userRepo, auditLogRepo);
    userService = new UserService(userRepo, auditLogRepo);
  });

  it("allows valid login with default Administrator (72102 / 2005 / Ala'a Hakim)", () => {
    const res = authService.login({ username: '72102', password: '2005' });
    expect(res.success).toBe(true);
    expect(res.user?.username).toBe('72102');
    expect(res.user?.display_name).toBe("Ala'a Hakim");
    expect(res.user?.role_name).toBe('ADMIN');
    expect(res.permissions?.length).toBeGreaterThanOrEqual(15);
  });

  it('rejects invalid password for Administrator', () => {
    const res = authService.login({ username: '72102', password: 'wrongpassword' });
    expect(res.success).toBe(false);
    expect(res.user).toBeUndefined();
  });

  it('allows Administrator to create a new Cashier account and login with it', () => {
    const cashierRole = userRepo.getRoles().find((r) => r.name === 'CASHIER')!;

    const createRes = userService.create({
      username: '2001',
      display_name: 'أحمد كاشير',
      password: 'cashier123',
      role_id: cashierRole.id,
    });
    expect(createRes.success).toBe(true);
    expect(createRes.user?.username).toBe('2001');

    // Test cashier login
    const loginRes = authService.login({ username: '2001', password: 'cashier123' });
    expect(loginRes.success).toBe(true);
    expect(loginRes.user?.role_name).toBe('CASHIER');
    expect(loginRes.permissions).toContain(PERMISSIONS.SALES_CREATE);
  });

  it('allows admin to dynamically update cashier role permissions', () => {
    const cashierRole = userRepo.getRoles().find((r) => r.name === 'CASHIER')!;
    const newPerms = [PERMISSIONS.SALES_CREATE, PERMISSIONS.PRODUCTS_VIEW, PERMISSIONS.INVENTORY_VIEW];

    const updateRes = userService.updateRolePermissions(cashierRole.id, newPerms);
    expect(updateRes.success).toBe(true);

    const updatedRoles = userRepo.getRoles();
    const updatedCashier = updatedRoles.find((r) => r.name === 'CASHIER')!;
    expect(updatedCashier.permissions).toContain(PERMISSIONS.INVENTORY_VIEW);
  });

  it('keeps a changed admin password after the database is seeded again (app restart)', () => {
    const admin = userRepo.getByUsername('72102')!;
    const updateRes = userService.update({
      id: admin.id,
      display_name: admin.display_name,
      password: 'new-secret',
      role_id: admin.role_id,
      active: 1,
    });
    expect(updateRes.success).toBe(true);

    seedDatabase(db); // simulates the next app launch

    expect(authService.login({ username: '72102', password: 'new-secret' }).success).toBe(true);
    expect(authService.login({ username: '72102', password: '2005' }).success).toBe(false);
  });

  it('gives the cashier role its default customer permissions on a fresh database', () => {
    const cashier = userRepo.getRoles().find((r) => r.name === 'CASHIER')!;
    expect(cashier.permissions).toContain(PERMISSIONS.CUSTOMERS_VIEW);
    expect(cashier.permissions).toContain(PERMISSIONS.CUSTOMERS_MANAGE);
  });

  it('does not re-grant a permission the admin removed from a role when the app restarts', () => {
    const cashier = userRepo.getRoles().find((r) => r.name === 'CASHIER')!;
    userService.updateRolePermissions(cashier.id, [PERMISSIONS.SALES_CREATE]);

    seedDatabase(db); // simulates the next app launch

    const after = userRepo.getRoles().find((r) => r.name === 'CASHIER')!;
    expect(after.permissions).toEqual([PERMISSIONS.SALES_CREATE]);
  });

  it('authorize() denies everything when nobody is logged in', () => {
    const res = authService.authorize(PERMISSIONS.SALES_CREATE);
    expect(res.allowed).toBe(false);
    expect(authService.authorize().allowed).toBe(false);
  });

  it('authorize() enforces role permissions for a cashier and allows everything for an admin', () => {
    const cashierRole = userRepo.getRoles().find((r) => r.name === 'CASHIER')!;
    userService.create({ username: '2003', display_name: 'Cashier', password: 'pw', role_id: cashierRole.id });

    authService.login({ username: '2003', password: 'pw' });
    expect(authService.authorize(PERMISSIONS.SALES_CREATE).allowed).toBe(true);
    expect(authService.authorize(PERMISSIONS.SALES_VOID).allowed).toBe(false);
    expect(authService.authorize(PERMISSIONS.SETTINGS_EDIT).allowed).toBe(false);
    expect(authService.authorize(PERMISSIONS.USERS_CREATE).allowed).toBe(false);

    // Role changes made by an admin apply immediately, without logging in again.
    userService.updateRolePermissions(cashierRole.id, [PERMISSIONS.SALES_CREATE, PERMISSIONS.SALES_VOID]);
    expect(authService.authorize(PERMISSIONS.SALES_VOID).allowed).toBe(true);

    authService.logout();
    authService.login({ username: '72102', password: '2005' });
    expect(authService.authorize(PERMISSIONS.SETTINGS_EDIT).allowed).toBe(true);
    expect(authService.authorize(PERMISSIONS.BACKUP_MANAGE).allowed).toBe(true);
  });

  it('allows deleting a cashier account', () => {
    const cashierRole = userRepo.getRoles().find((r) => r.name === 'CASHIER')!;
    const createRes = userService.create({
      username: '2002',
      display_name: 'سارة كاشير',
      password: '123',
      role_id: cashierRole.id,
    });
    expect(createRes.success).toBe(true);

    const delRes = userService.delete(createRes.user!.id);
    expect(delRes.success).toBe(true);

    const deleted = userRepo.getByUsername('2002');
    expect(deleted).toBeNull();
  });
});
