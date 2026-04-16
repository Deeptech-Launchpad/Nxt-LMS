import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Lock, Mail, ChevronRight, GraduationCap } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('EMAIL'); // 'EMAIL' or 'OTP'
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const googleInitialized = useRef(false);
  const handleGoogleResponseRef = useRef(null);
  
  const { googleLogin, requestOtp, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const initializeGoogleSignIn = useCallback(() => {
    /* global google */
    if (!window.google || googleInitialized.current) return;
    googleInitialized.current = true;

    google.accounts.id.initialize({
      client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
      callback: (response) => {
        // Use ref so we always call the latest version of the handler
        if (handleGoogleResponseRef.current) {
          handleGoogleResponseRef.current(response);
        }
      }
    });

    const btnEl = document.getElementById('googleSignInButton');
    if (btnEl) {
      google.accounts.id.renderButton(btnEl, {
        theme: 'outline',
        size: 'large',
        width: '360',
        text: 'continue_with',
        shape: 'pill'
      });
    }
  }, []);

  useEffect(() => {
    // If GSI script already loaded, initialize immediately
    if (window.google) {
      initializeGoogleSignIn();
    } else {
      // Script is still loading (async defer) — wait for it
      const scriptEl = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
      if (scriptEl) {
        scriptEl.addEventListener('load', initializeGoogleSignIn);
        return () => scriptEl.removeEventListener('load', initializeGoogleSignIn);
      }
    }
  }, [initializeGoogleSignIn]);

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

  // Keep ref in sync so the GSI callback always calls the latest handler
  useEffect(() => {
    handleGoogleResponseRef.current = handleGoogleResponse;
  });

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setIsLoading(true);

    try {
      await requestOtp(email);
      setMessage('Verification code sent to your email.');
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
      setError(err.response?.data?.message || 'Invalid or expired code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-24 h-24 mb-4">
            <img src="/logo.png" alt="NXT LMS Logo" className="w-full h-full object-contain animate-bounce" onError={(e) => { e.target.onerror = null; e.target.src = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M22 10v6M2 10l10-5 10 5-10 5z'/><path d='M6 12v5c3 3 9 3 12 0v-5'/></svg>"; }} />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">NXT LMS</h1>
          <p className="text-slate-400 mt-2">Employee Learning & Development Platform</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8 border border-white/10">
          <h2 className="text-xl font-semibold text-slate-800 mb-6 font-primary">Sign In</h2>
          
          <form onSubmit={step === 'EMAIL' ? handleRequestOtp : handleVerifyOtp} className="space-y-5">
            {step === 'EMAIL' ? (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Email Address</label>
                <div className="relative group">
                  <Mail className="absolute left-3 top-3 text-slate-400 group-focus-within:text-primary-600 transition-colors" size={20} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium"
                    placeholder="name@company.com"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Verification Code</label>
                <div className="relative group">
                  <Lock className="absolute left-3 top-3 text-slate-400 group-focus-within:text-primary-600 transition-colors" size={20} />
                  <input
                    type="text"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium tracking-widest"
                    placeholder="123456"
                    maxLength={6}
                  />
                </div>
                <div className="mt-2 text-right">
                   <button 
                     type="button" 
                     onClick={() => { setStep('EMAIL'); setOtp(''); setError(''); setMessage(''); }}
                     className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                   >
                     Change Email
                   </button>
                </div>
              </div>
            )}

            {message && (
              <div className="p-3 rounded-lg bg-green-50 border border-green-100 text-green-700 text-sm font-medium">
                {message}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-100 text-red-600 text-sm font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-semibold shadow-lg shadow-primary-500/20 transition-all flex items-center justify-center gap-2 group disabled:opacity-70"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  {step === 'EMAIL' ? 'Send Code' : 'Verify & Login'}
                  <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 flex flex-col gap-4">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-slate-500">Or continue with</span>
              </div>
            </div>

            {/* Google Login Button */}
            <div className="flex justify-center flex-col items-center">
               <div id="googleSignInButton" className="w-full"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
