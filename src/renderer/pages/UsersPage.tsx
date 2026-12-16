import React, { useState, useEffect } from 'react';
import { useTranslation, localizeMessage } from '../i18n';

/** Arabic labels for the permission categories stored in the database (in English). */
const PERMISSION_CATEGORY_AR: Record<string, string> = {
  Products: 'المنتجات',
  Inventory: 'المخزون',
  Sales: 'المبيعات',
  Discounts: 'الخصومات',
  Users: 'المستخدمين',
  Reports: 'التقارير',
  Customers: 'العملاء والديون',
  Settings: 'الإعدادات',
};
import { useUiStore } from '../stores/uiStore';
import { useAuthStore } from '../stores/authStore';
import { UserSummary, Role, Permission } from '../../shared/types/models.types';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { Input } from '../components/common/Input';
import {
  Users,
  Plus,
  Shield,
  Check,
  X,
  Lock,
  Trash2,
  Edit2,
  Save,
  AlertTriangle,
  BadgeCheck,
} from 'lucide-react';

export const UsersPage: React.FC = () => {
  const { t, tr, language } = useTranslation();
  const roleLabel = (name?: string) => (name === 'ADMIN' ? tr('مدير النظام', 'Administrator') : tr('الكاشير', 'Cashier'));
  const { showToast } = useUiStore();
  const { user: currentUser } = useAuthStore();

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);

  // Active role permissions state for interactive editing
  const [rolePermissionsMap, setRolePermissionsMap] = useState<Record<number, string[]>>({});
  const [savingPermissions, setSavingPermissions] = useState(false);

  // User form modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<number>(2); // default cashier
  const [active, setActive] = useState<number>(1);
  const [loading, setLoading] = useState(false);

  // User delete modal
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    try {
      if (window.api?.users) {
        const [uList, rList, pList] = await Promise.all([
          window.api.users.getAll(),
          window.api.users.getRoles(),
          window.api.users.getPermissions(),
        ]);

        // Filter out any legacy MANAGER role
        const filteredRoles = rList.filter((r) => r.name === 'ADMIN' || r.name === 'CASHIER');
        const filteredUsers = uList.filter((u) => u.role_name === 'ADMIN' || u.role_name === 'CASHIER');

        setUsers(filteredUsers);
        setRoles(filteredRoles);
        setPermissions(pList);

        // Build permissions mapping per role
        const map: Record<number, string[]> = {};
        for (const r of filteredRoles) {
          map[r.id] = r.permissions || [];
        }
        setRolePermissionsMap(map);

        if (filteredRoles.length > 0 && !selectedRoleId) {
          const defaultRole = filteredRoles.find((r) => r.name === 'CASHIER') || filteredRoles[0];
          setSelectedRoleId(defaultRole.id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || null;
  const currentRolePerms = selectedRoleId ? rolePermissionsMap[selectedRoleId] || [] : [];

  const handleTogglePermission = (code: string) => {
    if (!selectedRoleId) return;
    const current = [...(rolePermissionsMap[selectedRoleId] || [])];
    const index = current.indexOf(code);
    if (index >= 0) {
      current.splice(index, 1);
    } else {
      current.push(code);
    }
    setRolePermissionsMap((prev) => ({
      ...prev,
      [selectedRoleId]: current,
    }));
  };

  const handleSavePermissions = async () => {
    if (!selectedRoleId || !selectedRole) return;
    setSavingPermissions(true);
    try {
      if (window.api?.users?.updateRolePermissions) {
        const permsToSave = rolePermissionsMap[selectedRoleId] || [];
        const res = await window.api.users.updateRolePermissions({
          roleId: selectedRoleId,
          permissions: permsToSave,
        });
        if (res.success) {
          showToast(
            tr(
              `تم حفظ صلاحيات دور (${roleLabel(selectedRole.name)}) بنجاح`,
              `Permissions saved for the ${roleLabel(selectedRole.name)} role`
            ),
            'success'
          );
          await loadData();
          await useAuthStore.getState().refreshPermissions();
        } else {
          showToast(res.error || tr('فشل حفظ الصلاحيات', 'Failed to save permissions'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || tr('حدث خطأ أثناء حفظ الصلاحيات', 'An error occurred while saving permissions'), 'error');
    } finally {
      setSavingPermissions(false);
    }
  };

  const handleOpenCreate = () => {
    setEditingUser(null);
    setUsername('');
    setDisplayName('');
    setPassword('');
    const cashierRole = roles.find((r) => r.name === 'CASHIER');
    setRoleId(cashierRole ? cashierRole.id : 2);
    setActive(1);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: UserSummary) => {
    setEditingUser(user);
    setUsername(user.username);
    setDisplayName(user.display_name);
    setPassword('');
    setRoleId(user.role_id);
    setActive(user.active);
    setIsModalOpen(true);
  };

  const handleOpenDelete = (user: UserSummary) => {
    if (currentUser && (currentUser.id === user.id || currentUser.username === user.username)) {
      showToast(
        tr(
          'لا يمكن حذف الحساب المسجل به حالياً لتجنب الإغلاق الذاتي للنظام',
          'You cannot delete the account you are logged in with'
        ),
        'warning'
      );
      return;
    }
    setUserToDelete(user);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      if (window.api?.users?.delete) {
        const res = await window.api.users.delete(userToDelete.id);
        if (res.success) {
          showToast(tr(`تم حذف المستخدم (${userToDelete.display_name}) بنجاح`, `User (${userToDelete.display_name}) deleted`), 'success');
          setIsDeleteModalOpen(false);
          setUserToDelete(null);
          loadData();
        } else {
          showToast(res.error || tr('فشل حذف المستخدم', 'Failed to delete the user'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || tr('حدث خطأ أثناء الحذف', 'An error occurred while deleting'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      showToast(tr('الاسم الظاهر مطلوب', 'Display name is required'), 'error');
      return;
    }

    setLoading(true);
    try {
      if (editingUser) {
        const res = await window.api.users.update({
          id: editingUser.id,
          display_name: displayName.trim(),
          password: password.trim() || undefined,
          role_id: roleId,
          active,
        });
        if (res.success) {
          showToast(tr('تم تحديث بيانات المستخدم بنجاح', 'User updated'), 'success');
          loadData();
          setIsModalOpen(false);
        } else {
          showToast(res.error || tr('فشل التحديث', 'Update failed'), 'error');
        }
      } else {
        if (!username.trim() || !password.trim()) {
          showToast(tr('الرقم الوظيفي وكلمة المرور مطلوبة', 'Employee ID and password are required'), 'error');
          return;
        }
        const res = await window.api.users.create({
          username: username.trim(),
          display_name: displayName.trim(),
          password: password.trim(),
          role_id: roleId,
        });
        if (res.success) {
          showToast(tr('تم إنشاء حساب المستخدم بنجاح', 'User account created'), 'success');
          loadData();
          setIsModalOpen(false);
        } else {
          showToast(res.error || tr('فشل إنشاء المستخدم', 'Failed to create the user'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err.message || tr('حدث خطأ', 'An error occurred'), 'error');
    } finally {
      setLoading(false);
    }
  };

  // Group permissions by category
  const permissionCategories = Array.from(new Set(permissions.map((p) => p.category)));

  return (
    <div className="h-full w-full p-6 flex flex-col gap-5 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">{t('users_title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {tr(
              'إدارة حسابات الكاشير ومدير النظام وتخصيص مصفوفة الصلاحيات',
              'Manage cashier and admin accounts and customise the permission matrix'
            )}
          </p>
        </div>

        <Button variant="primary" onClick={handleOpenCreate} icon={<Plus className="w-4 h-4" />}>
          {t('create_user_btn')}
        </Button>
      </div>

      {/* Main Grid: Users list on Left + RBAC matrix on Right */}
      <div className="flex-1 grid grid-cols-12 gap-5 overflow-hidden">
        {/* Users Table */}
        <div className="col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>{tr('قائمة المستخدمين والموظفين', 'Users & Staff')}</span>
            </h3>
            <span className="text-xs text-slate-500 font-bold bg-white px-2.5 py-1 rounded-full border border-slate-200">
              {users.length} {tr('مستخدمين', 'users')}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto">
            <table className="w-full text-start border-collapse">
              <thead className="bg-slate-50/70 text-xs font-bold text-slate-500 uppercase sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">{tr('الاسم الظاهر', 'Display Name')}</th>
                  <th className="px-4 py-3">{tr('الرقم الوظيفي', 'Employee ID')}</th>
                  <th className="px-4 py-3">{tr('الدور', 'Role')}</th>
                  <th className="px-4 py-3 text-center">{t('active_status')}</th>
                  <th className="px-4 py-3 text-center">{tr('إجراءات', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => {
                  const isCurrent = currentUser && (currentUser.id === u.id || currentUser.username === u.username);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{u.display_name}</div>
                        {isCurrent && (
                          <span className="text-[10px] text-blue-600 font-bold flex items-center gap-0.5 mt-0.5">
                            <BadgeCheck className="w-3 h-3" />
                            {tr('حسابك الحالي', 'You')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-blue-700 bg-blue-50/50 rounded-md">
                        {u.username}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                            u.role_name === 'ADMIN'
                              ? 'bg-purple-100 text-purple-800 border border-purple-200'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {roleLabel(u.role_name)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            u.active === 1
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {u.active === 1 ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                          {u.active === 1 ? t('active') : t('inactive')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEdit(u)}
                            className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-200"
                            title={tr('تعديل المستخدم', 'Edit user')}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenDelete(u)}
                            disabled={Boolean(isCurrent)}
                            className={`p-1.5 rounded-lg transition-colors border ${
                              isCurrent
                                ? 'text-slate-300 border-transparent cursor-not-allowed'
                                : 'text-slate-500 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200'
                            }`}
                            title={
                              isCurrent
                                ? tr('لا يمكن حذف الحساب المسجل به حالياً', 'You cannot delete the account you are logged in with')
                                : tr('حذف المستخدم', 'Delete user')
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Interactive Roles & Permissions Matrix */}
        <div className="col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col gap-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600" />
              <span>{tr('مصفوفة الصلاحيات التفاعلية', 'Permission Matrix')}</span>
            </h3>

            {/* Role filter buttons */}
            <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl">
              {roles.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedRoleId(r.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    selectedRoleId === r.id
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {roleLabel(r.name)}
                </button>
              ))}
            </div>
          </div>

          {/* Subheader info & Save Action */}
          <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs">
            <span className="text-slate-600 font-medium">
              {tr('صلاحيات', 'Permissions')}: <span className="font-bold text-slate-900">{roleLabel(selectedRole?.name)}</span> (
              {currentRolePerms.length} {tr('صلاحية مفعلة', 'enabled')})
            </span>

            <Button
              variant="primary"
              size="sm"
              onClick={handleSavePermissions}
              loading={savingPermissions}
              icon={<Save className="w-3.5 h-3.5" />}
              className="text-xs py-1.5 px-3"
            >
              {tr('حفظ التغييرات', 'Save Changes')}
            </Button>
          </div>

          {/* Interactive Checkbox List */}
          <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-1">
            {permissionCategories.map((category) => {
              const catPerms = permissions.filter((p) => p.category === category);
              return (
                <div key={category} className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
                    {language === 'ar' ? PERMISSION_CATEGORY_AR[category] || category : category}
                  </span>
                  <div className="flex flex-col gap-1">
                    {catPerms.map((p) => {
                      const isChecked = currentRolePerms.includes(p.code);
                      return (
                        <label
                          key={p.code}
                          className={`p-2.5 rounded-xl border flex items-center justify-between text-xs cursor-pointer transition-all ${
                            isChecked
                              ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950 font-medium'
                              : 'bg-slate-50/60 border-slate-200 text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="font-bold">{language === 'ar' ? p.name_ar : p.name_en || p.name_ar}</span>
                            <span className="text-[10px] font-mono text-slate-500">{p.code}</span>
                          </div>

                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleTogglePermission(p.code)}
                            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* User Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingUser ? tr('تعديل بيانات المستخدم', 'Edit User') : tr('إضافة موظف / كاشير جديد', 'Add New Employee / Cashier')}
        maxWidth="md"
      >
        <form onSubmit={handleSaveUser} className="flex flex-col gap-4">
          {!editingUser && (
            <Input
              label={tr('الرقم الوظيفي *', 'Employee ID *')}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={tr('مثال: 72105', 'e.g. 72105')}
              inputMode="numeric"
              pattern="[0-9]*"
              required
            />
          )}

          <Input
            label={tr('الاسم الظاهر *', 'Display Name *')}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={tr('مثال: محمد عبدالله', 'e.g. Mohammad Abdullah')}
            required
          />

          <Input
            type="password"
            label={
              editingUser
                ? tr('كلمة المرور (اتركها فارغة إذا لم ترغب في التغيير)', 'Password (leave empty to keep the current one)')
                : tr('كلمة المرور *', 'Password *')
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required={!editingUser}
          />

          <div className="flex flex-col gap-1 text-start">
            <label className="text-xs font-semibold text-slate-700">{tr('الدور الوظيفي', 'Role')}</label>
            <select
              value={roleId}
              onChange={(e) => setRoleId(Number(e.target.value))}
              className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {roleLabel(r.name)} - {localizeMessage(r.description)}
                </option>
              ))}
            </select>
          </div>

          {editingUser && (
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={active === 1}
                onChange={(e) => setActive(e.target.checked ? 1 : 0)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span>{tr('حساب نشط ومفعل', 'Account active')}</span>
            </label>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-2">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={loading}>
              {t('cancel_btn')}
            </Button>
            <Button type="submit" variant="primary" loading={loading} icon={<Check className="w-4 h-4" />}>
              {tr('حفظ', 'Save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete User Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title={tr('تأكيد حذف المستخدم', 'Confirm User Deletion')}
        maxWidth="sm"
      >
        <div className="flex flex-col gap-4 text-center items-center py-2">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div>
            <h4 className="font-bold text-base text-slate-900">{tr('هل أنت متأكد من حذف هذا المستخدم؟', 'Are you sure you want to delete this user?')}</h4>
            <p className="text-xs text-slate-500 mt-1">
              {tr('سيتم حذف الحساب', 'The account')} <span className="font-bold text-slate-800">({userToDelete?.display_name} - {userToDelete?.username})</span>{' '}
              {tr('نهائياً من قاعدة البيانات.', 'will be permanently deleted from the database.')}
            </p>
          </div>

          <div className="flex justify-center gap-3 w-full border-t border-slate-100 pt-4 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={deleting}
              className="flex-1"
            >
              {t('cancel_btn')}
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
              loading={deleting}
              icon={<Trash2 className="w-4 h-4" />}
              className="flex-1"
            >
              {tr('تأكيد الحذف', 'Confirm Delete')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
