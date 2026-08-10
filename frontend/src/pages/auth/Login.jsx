import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Check, ArrowLeft, Eye, EyeOff } from 'lucide-react';

const SUITE = [
  { name: 'HR',         url: 'https://nxtpeople.altiusnxt.tech' },
  { name: 'LMS',        url: 'https://lms.altiusnxt.tech/login', active: true },
  { name: 'Billing',    url: 'https://nxtbilling.altiusnxt.tech/login' },
  { name: 'Helpdesk',   url: 'https://tickets.altiusnxt.tech/login' },
  { name: 'Assessment', url: 'https://assess.altiusnxt.tech' },
  { name: 'Reports',    url: 'https://ur.altiusnxt.tech' },
];

const FEATURES = [
  'Course Library & Enrolment',
  'Progress Tracking',
  'Certifications',
];

const Login = () => {
  const [userId, setUserId]       = useState('');
  const [password, setPassword]   = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail]         = useState('');
  const [otp, setOtp]             = useState('');
  const [step, setStep]           = useState('ID'); // 'ID', 'EMAIL' or 'OTP'
  const [error, setError]         = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage]     = useState('');
  const googleInitialized         = useRef(false);
  const handleGoogleResponseRef   = useRef(null);

  const { login, googleLogin, requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // ── Google Identity Services init ──────────────────────────────────────
  // Initializes the SDK once (safe to call repeatedly, guarded by the ref).
  const initializeGoogleSignIn = useCallback(() => {
    /* global google */
    if (!window.google || googleInitialized.current) return;
    googleInitialized.current = true;

    google.accounts.id.initialize({
      client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
      callback: (response) => {
        if (handleGoogleResponseRef.current) handleGoogleResponseRef.current(response);
      },
    });
  }, []);

  useEffect(() => {
    if (window.google) {
      initializeGoogleSignIn();
    } else {
      const scriptEl = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (scriptEl) {
        scriptEl.addEventListener('load', initializeGoogleSignIn);
        return () => scriptEl.removeEventListener('load', initializeGoogleSignIn);
      }
    }
  }, [initializeGoogleSignIn]);

  // Renders the button into its container whenever that container is actually
  // in the DOM — i.e. whenever the user is on the 'EMAIL' step. The container
  // doesn't exist on the default 'ID' step, so this can't run at mount time.
  useEffect(() => {
    if (step !== 'EMAIL') return;

    const renderButton = () => {
      initializeGoogleSignIn();
      const btnEl = document.getElementById('googleSignInButton');
      if (window.google && btnEl) {
        google.accounts.id.renderButton(btnEl, {
          theme: 'outline',
          size: 'large',
          width: 360,
          text: 'continue_with',
          shape: 'rectangular',
        });
      }
    };

    if (window.google) {
      renderButton();
    } else {
      const scriptEl = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (scriptEl) {
        scriptEl.addEventListener('load', renderButton);
        return () => scriptEl.removeEventListener('load', renderButton);
      }
    }
  }, [step, initializeGoogleSignIn]);

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleGoogleResponse = async (response) => {
    setIsLoading(true);
    setError('');
    try {
      const user = await googleLogin(response.credential);
      const from = location.state?.from?.pathname || `/${user.role}/dashboard`;
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Google authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    handleGoogleResponseRef.current = handleGoogleResponse;
  });

  const handleIdLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const user = await login(userId, password);
      const from = location.state?.from?.pathname || `/${user.role}/dashboard`;
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid User ID or password');
    } finally {
      setIsLoading(false);
    }
  };

  const goToEmailStep = () => {
    setStep('EMAIL');
    setError('');
    setMessage('');
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setIsLoading(true);
    try {
      await requestOtp(email);
      setMessage(`OTP sent to ${email}`);
      setStep('OTP');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const user = await verifyOtp(email, otp);
      const from = location.state?.from?.pathname || `/${user.role}/dashboard`;
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetToEmail = () => {
    setStep('EMAIL');
    setOtp('');
    setError('');
    setMessage('');
  };

  const resetToId = () => {
    setStep('ID');
    setOtp('');
    setError('');
    setMessage('');
  };

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-screen" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>

      {/* ──── LEFT PANEL ──── */}
      <aside className="hidden md:flex flex-col w-[380px] flex-shrink-0 px-9 py-10 relative overflow-hidden"
             style={{ background: 'linear-gradient(160deg,#1c1c2e 0%,#141420 100%)' }}>

        {/* Decorative shapes */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-20 -right-20 w-[280px] h-[280px] rounded-full"
               style={{ background: 'radial-gradient(circle, rgba(230,51,41,0.12) 0%, transparent 65%)' }} />
          <div className="absolute -left-14 bottom-32 w-[200px] h-[200px] rounded-[40px] rotate-[30deg]"
               style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.08), transparent)' }} />
          <div className="absolute -right-10 bottom-16 w-[160px] h-[160px] rounded-3xl rotate-[15deg] border border-white/5" />
        </div>

        {/* Logo */}
        <div className="relative z-10 inline-flex items-center bg-white/95 rounded-xl px-4 py-2.5 w-fit mb-10">
          <img src="/logo.png" alt="AltiusNxt" className="h-7 w-auto" />
        </div>

        {/* Body */}
        <div className="relative z-10 flex-1">
          <div className="w-10 h-0.5 rounded mb-3.5"
               style={{ background: 'linear-gradient(90deg,#e63329,rgba(230,51,41,0.3))' }} />
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45 mb-2.5">
            Secure Workspace Access
          </p>
          <h2 className="text-[26px] font-bold text-white leading-tight tracking-tight mb-4">
            AltiusNxt LMS
          </h2>
          <div className="w-8 h-[3px] rounded mb-6" style={{ background: '#e63329' }} />

          <ul className="flex flex-col gap-3">
            {FEATURES.map(f => (
              <li key={f} className="flex items-start gap-2.5 text-[13.5px] text-white/75 leading-snug">
                <span style={{ color: '#e63329' }} className="flex-shrink-0 mt-0.5">
                  <Check size={13} strokeWidth={3} />
                </span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Bottom: suite chips + copyright */}
        <div className="relative z-10">
          <div className="h-px bg-white/10 mb-4" />
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-white/35 mb-2.5">
            Part of AltiusNxt Suite
          </p>
          <div className="flex flex-wrap gap-1.5 mb-5">
            {SUITE.map(s => (
              s.active ? (
                <span key={s.name}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-md border"
                  style={{ color: '#e63329', background: 'rgba(230,51,41,0.12)', borderColor: 'rgba(230,51,41,0.3)' }}>
                  {s.name}
                </span>
              ) : (
                <a key={s.name} href={s.url}
                   className="text-[11px] font-medium px-2.5 py-1 rounded-md text-white/45 bg-white/[0.06] border border-white/10 hover:text-white/85 hover:bg-white/10 hover:border-white/20 transition-colors no-underline">
                  {s.name}
                </a>
              )
            ))}
          </div>
          <p className="text-[11px] text-white/20">© 2026 AltiusNxt Technologies Pvt. Ltd.</p>
        </div>
      </aside>

      {/* ──── RIGHT PANEL ──── */}
      <main className="flex-1 flex items-center justify-center px-6 py-10 overflow-y-auto"
            style={{ background: '#f8fafc' }}>
        <div className="w-full max-w-[440px] bg-white rounded-[20px] px-11 py-10"
             style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)' }}>

          {step === 'ID' ? (
            <>
              {/* App badge */}
              <div className="w-12 h-12 rounded-[13px] flex items-center justify-center mb-3"
                   style={{ background: '#0284c7' }}>
                <span className="text-white text-xs font-bold tracking-wide">LMS</span>
              </div>

              <h1 className="text-[26px] font-bold tracking-tight mb-1" style={{ color: '#0f172a' }}>
                Sign In
              </h1>
              <p className="text-sm mb-7" style={{ color: '#64748b' }}>
                Access AltiusNxt LMS
              </p>

              {/* ── User ID + Password login ── */}
              <form onSubmit={handleIdLogin} className="flex flex-col gap-4" noValidate>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="userId" className="text-[13px] font-semibold" style={{ color: '#334155' }}>
                    User ID
                  </label>
                  <input
                    id="userId"
                    type="text"
                    inputMode="numeric"
                    required
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="e.g. 345"
                    autoComplete="username"
                    className="w-full px-3.5 py-2.5 rounded-[10px] text-sm bg-white outline-none transition-all"
                    style={{ border: '1.5px solid #e2e8f0', color: '#0f172a' }}
                    onFocus={(e) => { e.target.style.borderColor = '#e63329'; e.target.style.boxShadow = '0 0 0 3px rgba(230,51,41,0.10)'; }}
                    onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="password" className="text-[13px] font-semibold" style={{ color: '#334155' }}>
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-[10px] text-sm bg-white outline-none transition-all"
                      style={{ border: '1.5px solid #e2e8f0', color: '#0f172a' }}
                      onFocus={(e) => { e.target.style.borderColor = '#e63329'; e.target.style.boxShadow = '0 0 0 3px rgba(230,51,41,0.10)'; }}
                      onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(s => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2"
                      style={{ color: '#94a3b8' }}
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p className="text-[13px] px-3 py-2 rounded-lg"
                     style={{ color: '#e63329', background: 'rgba(230,51,41,0.06)' }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-[10px] text-white text-[15px] font-semibold flex items-center justify-center gap-2 min-h-[46px] disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                  style={{ background: isLoading ? '#e63329' : '#e63329' }}
                  onMouseEnter={(e) => { if (!isLoading) { e.currentTarget.style.background = '#c0271e'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(230,51,41,0.35)'; } }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = '#e63329'; e.currentTarget.style.boxShadow = 'none'; }}
                >
                  {isLoading ? (
                    <span className="w-[18px] h-[18px] border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : 'Sign In'}
                </button>
              </form>

              <button
                type="button"
                onClick={goToEmailStep}
                className="text-[13px] font-medium bg-transparent border-0 cursor-pointer w-full text-center mt-5 transition-colors"
                style={{ color: '#64748b' }}
              >
                Sign in with email instead →
              </button>
            </>
          ) : step === 'EMAIL' ? (
            <>
              {/* Back to User ID login */}
              <button
                type="button"
                onClick={resetToId}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium mb-5 bg-transparent border-0 cursor-pointer transition-colors"
                style={{ color: '#64748b' }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#1c1c2e'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = '#64748b'; }}
              >
                <ArrowLeft size={14} strokeWidth={2.5} />
                <span className="font-semibold" style={{ color: '#334155' }}>Back to User ID login</span>
              </button>

              {/* App badge */}
              <div className="w-12 h-12 rounded-[13px] flex items-center justify-center mb-3"
                   style={{ background: '#0284c7' }}>
                <span className="text-white text-xs font-bold tracking-wide">LMS</span>
              </div>

              <h1 className="text-[26px] font-bold tracking-tight mb-1" style={{ color: '#0f172a' }}>
                Sign In with Email
              </h1>
              <p className="text-sm mb-7" style={{ color: '#64748b' }}>
                Access AltiusNxt LMS
              </p>

              {/* ── OTP request form ── */}
              <form onSubmit={handleRequestOtp} className="flex flex-col gap-4" noValidate>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email" className="text-[13px] font-semibold" style={{ color: '#334155' }}>
                    Work Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@altiusnxt.com"
                    autoComplete="email"
                    className="w-full px-3.5 py-2.5 rounded-[10px] text-sm bg-white outline-none transition-all"
                    style={{ border: '1.5px solid #e2e8f0', color: '#0f172a' }}
                    onFocus={(e) => { e.target.style.borderColor = '#e63329'; e.target.style.boxShadow = '0 0 0 3px rgba(230,51,41,0.10)'; }}
                    onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>

                {error && (
                  <p className="text-[13px] px-3 py-2 rounded-lg"
                     style={{ color: '#e63329', background: 'rgba(230,51,41,0.06)' }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-[10px] text-white text-[15px] font-semibold flex items-center justify-center gap-2 min-h-[46px] disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                  style={{ background: isLoading ? '#e63329' : '#e63329' }}
                  onMouseEnter={(e) => { if (!isLoading) { e.currentTarget.style.background = '#c0271e'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(230,51,41,0.35)'; } }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = '#e63329'; e.currentTarget.style.boxShadow = 'none'; }}
                >
                  {isLoading ? (
                    <span className="w-[18px] h-[18px] border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : 'Send OTP'}
                </button>
              </form>

              {/* Divider */}
              <div className="flex items-center gap-3 my-5">
                <div className="flex-1 h-px" style={{ background: '#e2e8f0' }} />
                <span className="text-xs" style={{ color: '#94a3b8' }}>OR</span>
                <div className="flex-1 h-px" style={{ background: '#e2e8f0' }} />
              </div>

              {/* Google button (rendered by GSI inside this container) */}
              <div id="googleSignInButton" className="w-full flex justify-center" />
            </>
          ) : (
            <>
              {/* Back to email */}
              <button
                type="button"
                onClick={resetToEmail}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium mb-5 bg-transparent border-0 cursor-pointer transition-colors"
                style={{ color: '#64748b' }}
                onMouseEnter={(e) => { e.currentTarget.style.color = '#1c1c2e'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = '#64748b'; }}
              >
                <ArrowLeft size={14} strokeWidth={2.5} />
                <span className="font-semibold" style={{ color: '#334155' }}>{email}</span>
              </button>

              <h1 className="text-[26px] font-bold tracking-tight mb-1" style={{ color: '#0f172a' }}>
                Enter OTP
              </h1>
              <p className="text-sm mb-7" style={{ color: '#64748b' }}>
                We sent a 6-digit code to your email.
              </p>

              <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4" noValidate>
                {message && (
                  <p className="text-[13px] px-3 py-2 rounded-lg"
                     style={{ color: '#059669', background: 'rgba(5,150,105,0.07)' }}>
                    {message}
                  </p>
                )}

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="otp" className="text-[13px] font-semibold" style={{ color: '#334155' }}>
                    OTP Code
                  </label>
                  <input
                    id="otp"
                    type="text"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="------"
                    maxLength={6}
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-white outline-none transition-all text-center"
                    style={{
                      border: '1.5px solid #e2e8f0',
                      color: '#0f172a',
                      fontSize: '22px',
                      fontWeight: 700,
                      letterSpacing: '8px',
                    }}
                    onFocus={(e) => { e.target.style.borderColor = '#e63329'; e.target.style.boxShadow = '0 0 0 3px rgba(230,51,41,0.10)'; }}
                    onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                  />
                </div>

                {error && (
                  <p className="text-[13px] px-3 py-2 rounded-lg"
                     style={{ color: '#e63329', background: 'rgba(230,51,41,0.06)' }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-[10px] text-white text-[15px] font-semibold flex items-center justify-center gap-2 min-h-[46px] disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                  style={{ background: '#e63329' }}
                  onMouseEnter={(e) => { if (!isLoading) { e.currentTarget.style.background = '#c0271e'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(230,51,41,0.35)'; } }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = '#e63329'; e.currentTarget.style.boxShadow = 'none'; }}
                >
                  {isLoading ? (
                    <span className="w-[18px] h-[18px] border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : 'Verify & Sign In'}
                </button>

                <button
                  type="button"
                  onClick={resetToEmail}
                  className="text-[13px] font-medium bg-transparent border-0 cursor-pointer w-full text-center mt-1 transition-colors"
                  style={{ color: '#64748b' }}
                >
                  ← Change email / Resend OTP
                </button>
              </form>
            </>
          )}

          <p className="text-xs text-center mt-8" style={{ color: '#94a3b8' }}>
            Need help?{' '}
            <a href="mailto:it@altiusnxt.com" className="font-medium no-underline" style={{ color: '#e63329' }}>
              Contact IT Support
            </a>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Login;
