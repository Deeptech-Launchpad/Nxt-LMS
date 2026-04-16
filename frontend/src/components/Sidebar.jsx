import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  ClipboardCheck,
  PieChart,
  Layers,
  Award,
  Bell,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Headphones,
  GraduationCap,
  Shield,
} from 'lucide-react';
import api from '../api/api';

// Role chip colors
const ROLE_CHIP = {
  hr:      'bg-blue-500/20 text-blue-300',
  sme:     'bg-purple-500/20 text-purple-300',
  trainer: 'bg-emerald-500/20 text-emerald-300',
  user:    'bg-slate-500/20 text-slate-300',
};

const ROLE_LABEL = {
  hr:      'HR Admin',
  sme:     'SME',
  trainer: 'Trainer',
  user:    'Learner',
};

const Sidebar = () => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar_collapsed') === 'true');
  const [badges, setBadges] = useState({ support: 0, review: 0 });

  useEffect(() => {
    fetchBadges();
  }, [user?.role]);

  const fetchBadges = async () => {
    try {
      if (user?.role === 'hr') {
        const res = await api.get('/users/reports');
        const failed = res.data.filter(u => u.last_score !== null && parseFloat(u.last_score) < 80);
        setBadges(prev => ({ ...prev, support: failed.length }));
      }
      if (user?.role === 'trainer') {
        const res = await api.get('/assessments/trainer/pending');
        const pendingCount = res.data.filter(s => s.status === 'pending').length;
        setBadges(prev => ({ ...prev, review: pendingCount }));
      }
      if (user?.role === 'sme') {
        const res = await api.get('/assessments/sme/queue');
        const smeReviewCount = res.data.filter(s => s.status === 'pending').length;
        setBadges(prev => ({ ...prev, smeReview: smeReviewCount }));
      }
    } catch { /* silently ignore badge errors */ }
  };

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem('sidebar_collapsed', String(next));
  };

  const getNavItems = () => {
    switch (user?.role) {
      case 'hr':
        return [
          { to: '/hr/dashboard',  label: 'Dashboard',     icon: LayoutDashboard },
          { to: '/hr/users',      label: 'Users',          icon: Users },
          { to: '/hr/reports',    label: 'Reports',        icon: PieChart },
          { to: '/hr/support',    label: 'Support Queue',  icon: Headphones, badge: badges.support },
        ];
      case 'sme':
        return [
          { to: '/sme/dashboard',    label: 'Dashboard',     icon: LayoutDashboard },
          { to: '/sme/courses',      label: 'Courses',        icon: BookOpen },
          { to: '/sme/batches',      label: 'Batches',        icon: Layers },
          { to: '/sme/review-queue', label: 'Review Queue',   icon: Shield, badge: badges.smeReview },
        ];
      case 'trainer':
        return [
          { to: '/trainer/dashboard',    label: 'Dashboard',    icon: LayoutDashboard },
          { to: '/trainer/assessments',  label: 'Review Queue', icon: ClipboardCheck, badge: badges.review },
        ];
      case 'user':
        return [
          { to: '/user/dashboard',     label: 'Learning Path', icon: BookOpen },
          { to: '/user/certificates',  label: 'Certificates',  icon: Award },
          { to: '/user/profile',       label: 'My Profile',    icon: GraduationCap },
        ];
      default:
        return [];
    }
  };

  const navItems = getNavItems();
  const initials = user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'U';

  return (
    <div
      className={`relative flex flex-col h-full bg-[#1A2332] text-slate-300 transition-all duration-300
        ${collapsed ? 'w-16' : 'w-64'}`}
    >
      {/* Logo Section */}
      <div className={`flex items-center gap-3 px-4 py-5 border-b border-white/5 ${collapsed ? 'justify-center' : ''}`}>
        <div className="w-9 h-9 flex items-center justify-center shrink-0">
          <img src="/logo.png" alt="NXT LMS Logo" className="w-full h-full object-contain" onError={(e) => { e.target.onerror = null; e.target.src = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M22 10v6M2 10l10-5 10 5-10 5z'/><path d='M6 12v5c3 3 9 3 12 0v-5'/></svg>"; }} />
        </div>
        {!collapsed && (
          <span className="text-white font-bold text-base tracking-tight whitespace-nowrap">NXT LMS</span>
        )}
      </div>

      {/* Collapse Toggle */}
      <button
        onClick={toggleCollapse}
        className="absolute -right-3 top-[68px] w-6 h-6 bg-[#1A2332] border border-slate-700 rounded-full
          flex items-center justify-center text-slate-400 hover:text-white hover:border-slate-500
          transition-all z-10 shadow-md"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-6 flex flex-col gap-1 custom-scrollbar px-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              `sidebar-item flex items-center gap-3 mx-2 px-3 py-2.5 rounded-lg mb-0.5 transition-all
              ${isActive
                ? 'sidebar-active font-medium'
                : 'hover:text-white'
              }
              ${collapsed ? 'justify-center' : ''}`
            }
          >
            <item.icon size={20} className="shrink-0" />
            {!collapsed && (
              <span className="text-sm whitespace-nowrap flex-1">{item.label}</span>
            )}
            {!collapsed && item.badge > 0 && (
              <span className="ml-auto bg-[#FF4444] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                {item.badge > 99 ? '99+' : item.badge}
              </span>
            )}
            {collapsed && item.badge > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-[#FF4444] rounded-full" />
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Footer */}
      <div className={`border-t border-white/5 p-3 ${collapsed ? 'flex flex-col items-center gap-2' : ''}`}>
        {!collapsed ? (
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 bg-[#1877F2] rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-semibold truncate">{user?.name}</p>
              <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${ROLE_CHIP[user?.role] || ROLE_CHIP.user}`}>
                {ROLE_LABEL[user?.role] || user?.role}
              </span>
            </div>
          </div>
        ) : (
          <div className="w-9 h-9 bg-[#1877F2] rounded-full flex items-center justify-center text-white font-bold text-sm">
            {initials}
          </div>
        )}
        <button
          onClick={logout}
          title="Logout"
          className={`flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-red-500/10 hover:text-red-400
            transition-all text-slate-400 text-sm w-full ${collapsed ? 'justify-center' : ''}`}
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
