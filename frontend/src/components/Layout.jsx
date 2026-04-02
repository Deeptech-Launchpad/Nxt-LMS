import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useLocation, NavLink } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '../context/AuthContext';
import { Bell, User, Search, Menu, X, Sun, Moon, Check } from 'lucide-react';
import api from '../api/api';

// Breadcrumb label map
const ROUTE_LABELS = {
  '/hr/dashboard':        'HR Dashboard',
  '/hr/users':            'User Management',
  '/hr/reports':          'Training Reports',
  '/hr/support':          'Support Queue',
  '/sme/dashboard':       'SME Dashboard',
  '/sme/courses':         'Course',
  '/sme/batches':         'Batch Management',
  '/trainer/dashboard':   'Trainer Dashboard',
  '/trainer/assessments': 'Review Queue',
  '/user/dashboard':      'Learning Path',
  '/user/certificates':   'My Certificates',
  '/user/profile':        'My Profile',
};

// Time ago helper
const timeAgo = (dateStr) => {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60)   return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
};

// Dark mode hook — reads/writes localStorage + applies .dark to <html>
const useDarkMode = () => {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('lms_dark_mode');
    return saved !== null ? saved === 'true' : false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('lms_dark_mode', String(dark));
  }, [dark]);

  return [dark, () => setDark(d => !d)];
};

const Layout = () => {
  const { user }  = useAuth();
  const location  = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dark, toggleDark] = useDarkMode();

  // Notification state
  const [notifs, setNotifs]         = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen]   = useState(false);
  const notifRef = useRef(null);

  // Header search — propagated via window event so pages can listen
  const [searchValue, setSearchValue] = useState('');

  /* ---- Notifications ---- */
  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      const data = Array.isArray(res.data) ? res.data : [];
      setNotifs(data.slice(0, 5));
      setUnreadCount(data.filter(n => !n.is_read).length);
    } catch { /* endpoint may not exist yet — fail silently */ }
  };

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}`);
      setNotifs(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { /* fail silently */ }
  };

  const markAllRead = async () => {
    const unread = notifs.filter(n => !n.is_read);
    await Promise.allSettled(unread.map(n => api.put(`/notifications/${n.id}`)));
    setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  /* ---- Close notification dropdown on outside click ---- */
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* ---- Propagate search to pages via custom event ---- */
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('lms-search', { detail: searchValue }));
  }, [searchValue]);

  // Reset search when route changes
  useEffect(() => {
    setSearchValue('');
  }, [location.pathname]);

  const pageLabel = ROUTE_LABELS[location.pathname] || 'LMS Training';

  return (
    <div className="flex h-screen bg-[#F5F7FA] dark:bg-[#0F1117] overflow-hidden">

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex shrink-0">
        <Sidebar />
      </div>

      {/* Main Panel */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* ====== HEADER ====== */}
        <header className="h-[60px] bg-white dark:bg-[#1A1D27] border-b border-[#E5E7EB] dark:border-[#2D3748]
          flex items-center justify-between px-4 lg:px-6 shrink-0 z-30 gap-4">

          {/* Left: hamburger (mobile) + page title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={22} />
            </button>
            <h2 className="text-[15px] font-semibold text-[#1A1A2E] dark:text-slate-100 truncate">
              {pageLabel}
            </h2>
          </div>

          {/* Center: Search bar */}
          <div className="flex-1 max-w-md hidden md:block">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" size={16} />
              <input
                type="text"
                value={searchValue}
                onChange={e => setSearchValue(e.target.value)}
                placeholder="Search on this page..."
                className="w-full pl-9 pr-4 py-2 bg-[#F5F7FA] dark:bg-[#252a38] border border-[#E5E7EB]
                  dark:border-[#2D3748] rounded-full text-sm text-[#1A1A2E] dark:text-slate-200
                  placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#1877F2]/20
                  focus:border-[#1877F2] transition-all"
              />
            </div>
          </div>

          {/* Right: dark mode toggle + notification bell + user info */}
          <div className="flex items-center gap-2">

            {/* Dark mode toggle */}
            <button
              onClick={toggleDark}
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500
                dark:text-slate-400 transition-all"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen(o => !o)}
                className="relative p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700
                  text-slate-500 dark:text-slate-400 transition-all"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 bg-[#FF4444] text-white
                    text-[9px] font-bold rounded-full flex items-center justify-center px-1">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown */}
              {notifOpen && (
                <div className="absolute right-0 top-12 w-80 bg-white dark:bg-[#1A1D27] rounded-xl
                  shadow-2xl border border-[#E5E7EB] dark:border-[#2D3748] z-50 overflow-hidden
                  modal-content">
                  <div className="flex items-center justify-between px-4 py-3 border-b
                    border-[#E5E7EB] dark:border-[#2D3748]">
                    <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100">Notifications</p>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-xs text-[#1877F2] hover:underline font-medium flex items-center gap-1"
                      >
                        <Check size={12} /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto">
                    {notifs.length === 0 ? (
                      <div className="py-10 text-center text-sm text-[#6B7280]">
                        No notifications yet
                      </div>
                    ) : (
                      notifs.map(n => (
                        <button
                          key={n.id}
                          onClick={() => markAsRead(n.id)}
                          className="w-full text-left px-4 py-3 hover:bg-[#F5F7FA] dark:hover:bg-[#252a38]
                            transition-all flex gap-3 items-start"
                        >
                          <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.is_read ? 'bg-transparent' : 'bg-[#1877F2]'}`} />
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm leading-snug ${n.is_read ? 'text-[#6B7280]' : 'text-[#1A1A2E] dark:text-slate-200 font-medium'}`}>
                              {n.message}
                            </p>
                            <p className="text-xs text-[#6B7280] mt-0.5">{timeAgo(n.created_at)}</p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="border-t border-[#E5E7EB] dark:border-[#2D3748] px-4 py-2">
                    <button className="text-xs text-[#1877F2] hover:underline font-medium">
                      View all notifications
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* User avatar + info */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-[#E5E7EB] dark:border-[#2D3748]">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-semibold text-[#1A1A2E] dark:text-slate-100 leading-none">{user?.name}</p>
                <p className="text-[10px] text-[#6B7280] mt-0.5 uppercase tracking-wider">{user?.role}</p>
              </div>
              <div className="w-9 h-9 bg-[#1877F2] rounded-full flex items-center justify-center
                text-white font-bold text-sm shrink-0">
                {user?.name?.charAt(0)?.toUpperCase() || <User size={16} />}
              </div>
            </div>
          </div>
        </header>

        {/* ====== PAGE CONTENT ====== */}
        <main className="flex-1 overflow-auto p-4 lg:p-6 dark:bg-[#0F1117]">
          <Outlet />
        </main>
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm modal-backdrop"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="absolute left-0 top-0 bottom-0 flex flex-col bg-[#1A2332] w-64 shadow-2xl">
            <div className="flex justify-end p-3 border-b border-white/5">
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-lg"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-auto">
              <Sidebar />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Layout;
