import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback(({ type = 'info', message, duration = 3000 }) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, type, message, exiting: false }]);
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 300);
    }, duration);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 300);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
};

const TOAST_CONFIG = {
  success: { icon: CheckCircle2, bg: 'bg-emerald-500', border: 'border-emerald-600' },
  error:   { icon: XCircle,      bg: 'bg-[#FF4444]',  border: 'border-red-600' },
  info:    { icon: Info,          bg: 'bg-[#1877F2]',  border: 'border-blue-600' },
  warning: { icon: Info,          bg: 'bg-[#FF6B35]',  border: 'border-orange-600' },
};

const ToastContainer = ({ toasts, onRemove }) => (
  <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 pointer-events-none">
    {toasts.map((toast) => {
      const cfg = TOAST_CONFIG[toast.type] || TOAST_CONFIG.info;
      const Icon = cfg.icon;
      return (
        <div
          key={toast.id}
          className={`
            flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl text-white
            max-w-sm w-full pointer-events-auto border ${cfg.bg} ${cfg.border}
            ${toast.exiting ? 'toast-exit' : 'toast-enter'}
          `}
        >
          <Icon size={18} className="shrink-0" />
          <p className="flex-1 text-sm font-medium leading-snug">{toast.message}</p>
          <button
            onClick={() => onRemove(toast.id)}
            className="shrink-0 hover:opacity-70 transition-opacity"
          >
            <X size={14} />
          </button>
        </div>
      );
    })}
  </div>
);

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};

export default ToastContext;
