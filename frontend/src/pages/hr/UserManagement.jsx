import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { Search, UserPlus, Filter, Download, X, ChevronRight, Eye, EyeOff, Loader2, Trash2, Edit2, Copy, Check, CheckCircle2 } from 'lucide-react';
import { SkeletonTable } from '../../components/SkeletonLoader';
import { ButtonSpinner } from '../../components/SkeletonLoader';

const ROLES = ['All Roles', 'user', 'trainer', 'sme', 'hr'];
const ROLE_CHIP = {
  hr:      'badge-blue',
  sme:     'badge-purple',
  trainer: 'badge-green',
  user:    'badge-grey',
};

function exportToCSV(data, filename) {
  if (!data?.length) return;
  const headers = Object.keys(data[0]).join(',');
  const rows = data.map(row => Object.values(row).map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
  const csv  = [headers, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Add Employee Modal ────────────────────────────────────────────────────────
const AddEmployeeModal = ({ onClose, onAdded, users }) => {
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'user', department: '', designation: '', location: '' });
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null); // { id, deactivated_accounts } once creation succeeds
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const emailMatches = form.email
    ? (users || []).filter(u => u.email.toLowerCase() === form.email.toLowerCase())
    : [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/users', form);
      const { id, deactivated_accounts } = res.data;
      setCreated({ id, deactivated_accounts });
      onAdded();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to add employee' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(String(created.id));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fields = [
    { label: 'Full Name',    field: 'name',        type: 'text',     placeholder: 'John Doe' },
    { label: 'Email',        field: 'email',       type: 'email',    placeholder: 'john@company.com' },
    { label: 'Password',     field: 'password',    type: 'password', placeholder: 'Min 6 characters' },
    { label: 'Department',   field: 'department',  type: 'text',     placeholder: 'Engineering' },
    { label: 'Designation',  field: 'designation', type: 'text',     placeholder: 'Software Engineer' },
    { label: 'Location',     field: 'location',    type: 'text',     placeholder: 'Chennai' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
      <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-lg shadow-2xl modal-content max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700 sticky top-0 bg-white dark:bg-[#1A1D27] z-10">
          <h3 className="section-title">Add New Employee</h3>
          <button onClick={onClose}><X size={20} className="text-[#6B7280]" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {created && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 space-y-2">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={16} />
                <span className="text-sm font-semibold">Employee created — share this User ID with {form.name}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-wide text-[#6B7280]">User ID</div>
                  <div className="text-2xl font-bold">{created.id}</div>
                </div>
                <button type="button" onClick={handleCopyId} className="btn-secondary flex items-center gap-1.5">
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              {created.deactivated_accounts?.length > 0 && (
                <p className="text-xs pt-1 text-amber-700 dark:text-amber-400">
                  Previous account(s) on this email were deactivated as part of this handover:{' '}
                  {created.deactivated_accounts.map(u => `${u.name} (ID ${u.id})`).join(', ')}.
                </p>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fields.map(f => (
              <div key={f.field}>
                <label className="label-text mb-1.5 block">{f.label}</label>
                {f.field === 'password' ? (
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="input-field w-full pr-10"
                      placeholder={f.placeholder}
                      value={form.password}
                      onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                      required
                      disabled={!!created}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(s => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280]"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                ) : (
                  <input
                    type={f.type}
                    className="input-field"
                    placeholder={f.placeholder}
                    value={form[f.field]}
                    onChange={e => setForm(p => ({ ...p, [f.field]: e.target.value }))}
                    required={['name', 'email'].includes(f.field)}
                    disabled={!!created}
                  />
                )}
              </div>
            ))}
          </div>
          {!created && emailMatches.length > 0 && (
            <p className="text-xs px-3 py-2 rounded-lg bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
              This email is currently used by: {emailMatches.map(u => `${u.name} (ID ${u.id}, ${u.is_active ? 'Active' : 'Inactive'})`).join(', ')}.
              {' '}Creating this employee will hand the email over and deactivate the active account above.
            </p>
          )}
          <div>
            <label className="label-text mb-1.5 block">Role</label>
            <select className="input-field" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))} disabled={!!created}>
              {['user', 'hr', 'sme', 'trainer'].map(r => <option key={r} value={r}>{r.toUpperCase()}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-1">
            {created ? (
              <button type="button" onClick={onClose} className="btn-primary flex-1">Done</button>
            ) : (
              <>
                <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  {saving ? <ButtonSpinner /> : <UserPlus size={16} />}
                  {saving ? 'Adding…' : 'Add Employee'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Edit Employee Modal ───────────────────────────────────────────────────────
const EditEmployeeModal = ({ user, onClose, onUpdated }) => {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    name: user.name,
    email: user.email,
    role: user.role,
    department: user.department || '',
    designation: user.designation || '',
    location: user.location || '',
    is_active: user.is_active
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/users/${user.id}`, form);
      showToast({ type: 'success', message: `Employee ${form.name} updated successfully!` });
      onUpdated();
      onClose();
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to update employee' });
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { label: 'Full Name',    field: 'name',        type: 'text',     placeholder: 'John Doe' },
    { label: 'Email',        field: 'email',       type: 'email',    placeholder: 'john@company.com' },
    { label: 'Department',   field: 'department',  type: 'text',     placeholder: 'Engineering' },
    { label: 'Designation',  field: 'designation', type: 'text',     placeholder: 'Software Engineer' },
    { label: 'Location',     field: 'location',    type: 'text',     placeholder: 'Chennai' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm modal-backdrop">
      <div className="bg-white dark:bg-[#1A1D27] rounded-2xl w-full max-w-lg shadow-2xl modal-content max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700 sticky top-0 bg-white dark:bg-[#1A1D27] z-10">
          <h3 className="section-title">Edit Employee</h3>
          <button onClick={onClose}><X size={20} className="text-[#6B7280]" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fields.map(f => (
              <div key={f.field}>
                <label className="label-text mb-1.5 block">{f.label}</label>
                <input
                  type={f.type}
                  className="input-field"
                  placeholder={f.placeholder}
                  value={form[f.field]}
                  onChange={e => setForm(p => ({ ...p, [f.field]: e.target.value }))}
                  required={['name', 'email'].includes(f.field)}
                />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text mb-1.5 block">Role</label>
              <select className="input-field" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                {['user', 'hr', 'sme', 'trainer'].map(r => <option key={r} value={r}>{r.toUpperCase()}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text mb-1.5 block">Status</label>
              <select className="input-field" value={form.is_active ? 'true' : 'false'} onChange={e => setForm(p => ({ ...p, is_active: e.target.value === 'true' }))}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? <ButtonSpinner /> : <Edit2 size={16} />}
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── User Detail Side Panel ────────────────────────────────────────────────────
const UserPanel = ({ userData, onClose }) => (
  <div className="fixed inset-0 z-40">
    <div className="absolute inset-0 bg-black/30" onClick={onClose} />
    <div className="absolute right-0 top-0 bottom-0 w-96 bg-white dark:bg-[#1A1D27] shadow-2xl overflow-y-auto">
      <div className="flex items-center justify-between p-5 border-b border-[#E5E7EB] dark:border-slate-700 sticky top-0 bg-white dark:bg-[#1A1D27]">
        <h3 className="section-title">Learner Profile</h3>
        <button onClick={onClose}><X size={20} className="text-[#6B7280]" /></button>
      </div>
      <div className="p-5 space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#1877F2] flex items-center justify-center text-white text-2xl font-bold">
            {userData.name?.charAt(0)?.toUpperCase()}
          </div>
          <div>
            <h4 className="text-lg font-bold text-[#1A1A2E] dark:text-slate-100">{userData.name}</h4>
            <p className="text-xs text-[#6B7280]">{userData.email}</p>
            <div className="flex gap-2 mt-1.5">
              <span className={ROLE_CHIP[userData.role] || 'badge-grey'}>{userData.role}</span>
              <span className={userData.is_active ? 'badge-green' : 'badge-red'}>{userData.is_active ? 'Active' : 'Inactive'}</span>
            </div>
          </div>
        </div>

        {[
          { label: 'Department',  value: userData.department  || 'Not Set' },
          { label: 'Designation', value: userData.designation || 'Not Set' },
          { label: 'Location',    value: userData.location    ?? 'Not Set' },
          { label: 'Enrolled Batches', value: (userData.batch_count || 0) + ' batches' },
          { label: 'Last Login',  value: userData.last_login ? new Date(userData.last_login).toLocaleString() : 'Never' },
        ].map(item => (
          <div key={item.label} className="flex justify-between py-2 border-b border-[#E5E7EB] dark:border-slate-700 text-sm">
            <span className="text-[#6B7280]">{item.label}</span>
            <span className="font-medium text-[#1A1A2E] dark:text-slate-200">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

// ── Main Component ────────────────────────────────────────────────────────────
const UserManagement = () => {
  const { showToast } = useToast();
  const [users, setUsers]           = useState([]);
  const [filtered, setFiltered]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [deptFilter, setDeptFilter] = useState('All Departments');
  const [roleFilter, setRoleFilter] = useState('All Roles');
  const [addModal, setAddModal]     = useState(false);
  const [editUser, setEditUser]     = useState(null);
  const [panelUser, setPanelUser]   = useState(null);
  const [depts, setDepts]           = useState(['All Departments']);
  const [deletingId, setDeletingId] = useState(null);

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsers(res.data);
      
      // Calculate unique departments
      const rawDepts = [...new Set(res.data.map(u => u.department).filter(Boolean))].sort();
      setDepts(['All Departments', ...rawDepts]);
    } catch {
      showToast({ type: 'error', message: 'Failed to load users' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Are you sure you want to delete "${user.name}"? This will permanently remove all their enrollments, progress, and data.`)) {
      return;
    }
    setDeletingId(user.id);
    try {
      await api.delete(`/users/${user.id}`);
      showToast({ type: 'success', message: `${user.name} has been removed successfully` });
      setUsers(prev => prev.filter(u => u.id !== user.id));
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to delete user' });
    } finally {
      setDeletingId(null);
    }
  };

  // Listen to header search
  useEffect(() => {
    const handler = (e) => setSearch(e.detail || '');
    window.addEventListener('lms-search', handler);
    return () => window.removeEventListener('lms-search', handler);
  }, []);

  // Filter users
  useEffect(() => {
    let result = [...users];
    if (search)                          result = result.filter(u => [u.name, u.email, u.department].join(' ').toLowerCase().includes(search.toLowerCase()));
    if (deptFilter !== 'All Departments') result = result.filter(u => u.department === deptFilter);
    if (roleFilter !== 'All Roles')       result = result.filter(u => u.role === roleFilter);
    setFiltered(result);
  }, [users, search, deptFilter, roleFilter]);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {panelUser && <UserPanel userData={panelUser} onClose={() => setPanelUser(null)} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="text-[#6B7280] text-sm mt-0.5">{filtered.length} of {users.length} users</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => exportToCSV(filtered.map(u => ({
              Name: u.name, Email: u.email, Role: u.role,
              Department: u.department || 'Not Set', Location: u.location ?? 'Not Set',
              Status: u.is_active ? 'Active' : 'Inactive'
            })), 'users.csv')}
            className="btn-secondary text-sm"
          >
            <Download size={15} /> Export CSV
          </button>
          <button onClick={() => setAddModal(true)} className="btn-primary text-sm">
            <UserPlus size={15} /> Add Employee
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" size={15} />
          <input
            className="input-field pl-9"
            placeholder="Search users…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="input-field w-auto" value={deptFilter} onChange={e => setDeptFilter(e.target.value)}>
          {depts.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select className="input-field w-auto" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
          {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? <SkeletonTable rows={8} cols={6} /> : (
        <div className="card p-0 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-20 flex flex-col items-center gap-3 text-center">
              <Filter size={44} className="text-[#E5E7EB]" />
              <p className="text-base font-semibold text-[#1A1A2E] dark:text-slate-100">No users found</p>
              <p className="text-sm text-[#6B7280]">Try adjusting your search filters</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F5F7FA] dark:bg-slate-800 text-[10px] uppercase text-[#6B7280] font-bold tracking-widest">
                  <tr>
                    {['User', 'Department', 'Role', 'Status', 'Location', 'Actions'].map(h => (
                      <th key={h} className="px-4 py-3 text-left whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-slate-700">
                  {filtered.map(u => (
                    <tr key={u.id} className="hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#1877F2] flex items-center justify-center text-white font-bold text-xs shrink-0">
                            {u.name?.charAt(0)?.toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-[#1A1A2E] dark:text-slate-100">{u.name}</p>
                            <p className="text-[11px] text-[#6B7280]">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#6B7280]">{u.department || 'Not Set'}</td>
                      <td className="px-4 py-3"><span className={ROLE_CHIP[u.role] || 'badge-grey'}>{u.role}</span></td>
                      <td className="px-4 py-3">
                        <span className={u.is_active ? 'badge-green' : 'badge-red'}>
                          {u.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#6B7280]">{u.location ?? 'Not Set'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setPanelUser(u)}
                            className="flex items-center gap-1.5 text-[#1877F2] text-xs font-medium hover:underline"
                          >
                            <Eye size={13} /> View
                          </button>
                          <button
                            onClick={() => setEditUser(u)}
                            className="flex items-center gap-1.5 text-amber-600 text-xs font-medium hover:underline"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            disabled={deletingId === u.id}
                            className="flex items-center gap-1.5 text-red-500 text-xs font-medium hover:underline disabled:opacity-40"
                            title="Delete user"
                          >
                            {deletingId === u.id
                              ? <Loader2 size={13} className="animate-spin" />
                              : <Trash2 size={13} />}
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {addModal && <AddEmployeeModal onClose={() => setAddModal(false)} onAdded={fetchUsers} users={users} />}
      {editUser && <EditEmployeeModal user={editUser} onClose={() => setEditUser(null)} onUpdated={fetchUsers} />}
    </div>
  );
};

export default UserManagement;
