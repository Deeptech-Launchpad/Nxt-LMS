import React, { useState, useEffect } from 'react';
import api from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { User, Edit2, Lock, CheckCircle2, BookOpen, Award, Eye, EyeOff } from 'lucide-react';
import { ButtonSpinner, PageLoader } from '../../components/SkeletonLoader';

const UserProfile = () => {
  const { user, checkAuth } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('profile'); // 'profile' | 'password'

  // Profile form
  const [form, setForm] = useState({ name: '', department: '', designation: '' });
  const [saving, setSaving] = useState(false);

  // Password form
  const [pwForm, setPwForm] = useState({ old_password: '', new_password: '', confirm: '' });
  const [showPw, setShowPw] = useState({ old: false, new: false, confirm: false });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    api.get('/users/profile')
      .then(r => {
        setProfile(r.data);
        setForm({ name: r.data.name || '', department: r.data.department || '', designation: r.data.designation || '' });
      })
      .catch(() => {
        // Fallback to auth context user
        if (user) {
          setProfile(user);
          setForm({ name: user.name || '', department: user.department || '', designation: user.designation || '' });
        }
      })
      .finally(() => setLoading(false));
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/users/profile', form);
      await checkAuth();
      showToast({ type: 'success', message: 'Profile updated successfully!' });
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to update profile' });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.new_password !== pwForm.confirm) {
      showToast({ type: 'error', message: 'New passwords do not match' });
      return;
    }
    if (pwForm.new_password.length < 6) {
      showToast({ type: 'error', message: 'Password must be at least 6 characters' });
      return;
    }
    setSavingPw(true);
    try {
      await api.put('/users/change-password', {
        old_password: pwForm.old_password,
        new_password: pwForm.new_password
      });
      showToast({ type: 'success', message: 'Password changed successfully!' });
      setPwForm({ old_password: '', new_password: '', confirm: '' });
    } catch (err) {
      showToast({ type: 'error', message: err.response?.data?.message || 'Failed to change password' });
    } finally {
      setSavingPw(false);
    }
  };

  if (loading) return <PageLoader />;

  const initials = (profile?.name || user?.name || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const stats = [
    { label: 'Courses Completed', value: profile?.completed_courses ?? '-', icon: BookOpen, color: 'text-[#1877F2] bg-blue-50 dark:bg-blue-900/20' },
    { label: 'Certificates Earned', value: profile?.certificates_count ?? '-', icon: Award, color: 'text-[#00C896] bg-emerald-50 dark:bg-emerald-900/20' },
    { label: 'Assessments Passed', value: profile?.passed_assessments ?? '-', icon: CheckCircle2, color: 'text-[#FF6B35] bg-orange-50 dark:bg-orange-900/20' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="page-title">My Profile</h1>

      {/* Profile header card */}
      <div className="card flex flex-col sm:flex-row items-center gap-5">
        <div className="w-20 h-20 rounded-full bg-[#1877F2] flex items-center justify-center
          text-white text-2xl font-bold shadow-lg shadow-blue-200 dark:shadow-blue-900/30 shrink-0">
          {initials}
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h2 className="text-xl font-bold text-[#1A1A2E] dark:text-slate-100">{profile?.name || user?.name}</h2>
          <p className="text-[#6B7280] text-sm mt-0.5">{profile?.email || user?.email}</p>
          <div className="mt-2 flex flex-wrap gap-2 justify-center sm:justify-start">
            {profile?.department && (
              <span className="badge-blue">{profile.department}</span>
            )}
            {profile?.designation && (
              <span className="badge-grey">{profile.designation}</span>
            )}
          </div>
        </div>
        {/* Learning stats */}
        <div className="flex gap-3 sm:gap-4">
          {stats.map(s => (
            <div key={s.label} className="text-center">
              <div className={`w-10 h-10 rounded-xl ${s.color} flex items-center justify-center mx-auto mb-1`}>
                <s.icon size={18} className={s.color.split(' ')[0]} />
              </div>
              <p className="text-lg font-bold text-[#1A1A2E] dark:text-slate-100">{s.value}</p>
              <p className="text-[9px] text-[#6B7280] uppercase tracking-wide leading-snug max-w-[60px]">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-[#F5F7FA] dark:bg-slate-800 rounded-lg p-1 w-fit">
        {[{ id: 'profile', label: 'Edit Profile', icon: Edit2 }, { id: 'password', label: 'Change Password', icon: Lock }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all
              ${tab === t.id ? 'bg-white dark:bg-[#1A1D27] text-[#1877F2] shadow' : 'text-[#6B7280] hover:text-[#1A1A2E] dark:hover:text-slate-200'}`}>
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      {/* Profile Form */}
      {tab === 'profile' && (
        <div className="card">
          <h3 className="section-title mb-5">Personal Information</h3>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Full Name', field: 'name', placeholder: 'Your full name' },
                { label: 'Department', field: 'department', placeholder: 'e.g. Engineering' },
                { label: 'Designation', field: 'designation', placeholder: 'e.g. Software Engineer' },
              ].map(f => (
                <div key={f.field} className={f.field === 'name' ? 'sm:col-span-2' : ''}>
                  <label className="label-text mb-1.5 block">{f.label}</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder={f.placeholder}
                    value={form[f.field]}
                    onChange={e => setForm(p => ({ ...p, [f.field]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
            <div className="pt-2">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? <ButtonSpinner /> : <CheckCircle2 size={16} />}
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Password Form */}
      {tab === 'password' && (
        <div className="card">
          <h3 className="section-title mb-5">Change Password</h3>
          <form onSubmit={handleChangePassword} className="space-y-4 max-w-sm">
            {[
              { label: 'Current Password', field: 'old_password', key: 'old' },
              { label: 'New Password', field: 'new_password', key: 'new' },
              { label: 'Confirm New Password', field: 'confirm', key: 'confirm' },
            ].map(f => (
              <div key={f.field}>
                <label className="label-text mb-1.5 block">{f.label}</label>
                <div className="relative">
                  <input
                    type={showPw[f.key] ? 'text' : 'password'}
                    className="input-field pr-10"
                    placeholder="••••••••"
                    value={pwForm[f.field]}
                    onChange={e => setPwForm(p => ({ ...p, [f.field]: e.target.value }))}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(p => ({ ...p, [f.key]: !p[f.key] }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1A1A2E]"
                  >
                    {showPw[f.key] ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            ))}
            <button type="submit" disabled={savingPw} className="btn-primary">
              {savingPw ? <ButtonSpinner /> : <Lock size={16} />}
              {savingPw ? 'Changing...' : 'Change Password'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default UserProfile;
