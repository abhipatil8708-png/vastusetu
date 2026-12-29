import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogIn, AlertCircle, Globe, ShieldAlert, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { BrandEmblem } from '../../components/common/BrandEmblem';
import { OfficialGovtLogo } from '../../components/common/OfficialGovtLogo';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

interface RoleLoginPageProps {
  role: 'passenger' | 'driver' | 'admin';
}

const ROLE_CONFIG = {
  passenger: {
    headingEn: 'Passenger Sign In',
    headingKn: 'ಪ್ರಯಾಣಿಕ ಲಾಗಿನ್',
    subtitle: 'Access auto booking, live GPS tracking, fare info, and safety assistance.',
    identifierLabel: 'Passenger Email or Phone Number',
    identifierPlaceholder: 'lakshmi.devi@vahanasetu.demo or 98450-11223',
    inputType: 'text' as const,
    accentBar: 'border-t-saffron',
    btnClass: 'vs-btn-saffron',
    dashboardHome: '/passenger',
    registerTo: '/register?role=passenger',
    registerLabel: 'New passenger? Register here',
    showForgot: true,
    demoHint: { label: 'Demo Passenger', email: 'lakshmi.devi@vahanasetu.demo', pass: 'Pass@1234' },
  },
  driver: {
    headingEn: 'Auto Driver Sign In',
    headingKn: 'ಆಟೋ ಚಾಲಕ ಲಾಗಿನ್',
    subtitle: 'Manage ride requests, live trip navigation, documents, and earnings.',
    identifierLabel: 'Driver Email or Phone Number',
    identifierPlaceholder: 'manjunath.driver@vahanasetu.demo or 99001-44556',
    inputType: 'text' as const,
    accentBar: 'border-t-indiaGreen',
    btnClass: 'vs-btn-green',
    dashboardHome: '/driver',
    registerTo: '/register?role=driver',
    registerLabel: 'New auto driver? Register here',
    showForgot: true,
    demoHint: { label: 'Demo Driver (Verified)', email: 'manjunath.driver@vahanasetu.demo', pass: 'Driver@1234' },
  },
  admin: {
    headingEn: 'Admin / Traffic Police Login',
    headingKn: 'ಆಡಳಿತ / ಸಂಚಾರ ಪೊಲೀಸ್ ಲಾಗಿನ್',
    subtitle: 'Authorized transport authority personnel only. All actions are audited.',
    identifierLabel: 'Authorized Admin Email',
    identifierPlaceholder: 'inspector.rao@vahanasetu.demo',
    inputType: 'email' as const,
    accentBar: 'border-t-navy',
    btnClass: 'vs-btn-primary',
    dashboardHome: '/admin',
    registerTo: null,
    registerLabel: null,
    showForgot: false,
    demoHint: { label: 'Demo Admin', email: 'inspector.rao@vahanasetu.demo', pass: 'Admin@1234' },
  },
};

export const RoleLoginPage: React.FC<RoleLoginPageProps> = ({ role }) => {
  const cfg = ROLE_CONFIG[role];
  const { login, loginAsDemo, authLoading } = useApp();
  const { lang, setLang } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter both your login credential and password.');
      return;
    }
    const res = await login(identifier, password, role);
    if (!res.ok) {
      setError(res.error || 'Sign-in failed.');
      return;
    }
    const allowFrom = from && from.startsWith(cfg.dashboardHome);
    navigate(allowFrom ? from : cfg.dashboardHome, { replace: true });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    if (isSupabaseConfigured && supabase) {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(resetEmail.trim());
      setResetStatus(
        resetErr
          ? `Could not send reset email: ${resetErr.message}`
          : 'Password reset instructions sent if the account exists.'
      );
    } else {
      setResetStatus(
        'Demo Mode: live email reset requires Supabase Auth. Use the documented demo credentials below to test.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-portalBg text-portalText">
      {/* Clean Isolated Header — ZERO links to other role login pages! */}
      <header className="bg-white shadow-header no-print">
        <div className="bg-navy-900 text-slate-200 text-xs">
          <div className="mx-auto max-w-5xl px-4 py-1.5 flex items-center justify-between gap-2">
            <span className="truncate">Proposed independent hackathon platform, not an official government service.</span>
            <div className="inline-flex items-center border border-slate-600 rounded overflow-hidden shrink-0">
              <Globe className="h-3 w-3 ml-1.5 mr-1 text-saffron" />
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 font-semibold ${lang === 'en' ? 'bg-white text-navy' : 'hover:bg-navy-700'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                className={`px-2 py-0.5 font-semibold ${lang === 'kn' ? 'bg-white text-navy' : 'hover:bg-navy-700'}`}
              >
                ಕನ್ನಡ
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-4 py-3.5 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3">
            <BrandEmblem size={44} />
            <div>
              <p className="text-lg font-extrabold text-navy leading-tight">
                {lang === 'kn' ? 'ವಾಹನಸೇತು' : 'VahanaSetu'}
              </p>
              <p className="text-xs text-slate-600">Smart Auto Transport &amp; Passenger Protection</p>
            </div>
          </Link>
          <Link to="/" className="vs-btn-outline text-xs py-2 px-3">
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>
        <div className="tricolor-bar" />
      </header>

      {/* Focused Single-Role Sign In Card */}
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-10">
        <div className={`vs-card w-full max-w-md border-t-4 ${cfg.accentBar} p-6 sm:p-8 space-y-5 shadow-card-hover`}>
          <div className="flex flex-col items-center text-center gap-2">
            {role === 'admin' ? (
              <div className="flex items-center justify-center gap-4">
                <OfficialGovtLogo size={58} className="rounded-full bg-white p-0.5 border border-slate-200" />
                <span className="h-11 w-px bg-slate-300" aria-hidden="true" />
                <BrandEmblem size={56} />
              </div>
            ) : (
              <BrandEmblem size={56} />
            )}
            <h1 className="text-2xl font-extrabold text-navy mt-1">
              {lang === 'kn' ? cfg.headingKn : cfg.headingEn}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">{cfg.subtitle}</p>
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="vs-label" htmlFor="role-identifier">{cfg.identifierLabel}</label>
              <input
                id="role-identifier"
                type={cfg.inputType}
                required
                className="vs-input"
                placeholder={cfg.identifierPlaceholder}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-semibold text-slate-700" htmlFor="role-password">
                  Password
                </label>
                {cfg.showForgot && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetStatus('');
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-navy hover:text-saffron-700 underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="role-password"
                type="password"
                required
                className="vs-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" disabled={authLoading} className={`${cfg.btnClass} w-full py-3 font-bold`}>
              <LogIn className="h-4 w-4" />
              {authLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Role-appropriate registration link (NEVER shown for Admin!) */}
          {cfg.registerTo && cfg.registerLabel && (
            <p className="text-sm text-center text-slate-600">
              <Link to={cfg.registerTo} className="font-semibold text-navy underline hover:text-saffron-700">
                {cfg.registerLabel}
              </Link>
            </p>
          )}

          {/* Demo helper strictly for THIS single role */}
          <div className="rounded-md bg-slate-50 border border-slate-200 p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-navy">{cfg.demoHint.label} (Demo Mode)</span>
              <button
                type="button"
                onClick={async () => {
                  const res = await loginAsDemo(cfg.demoHint.email);
                  if (res.ok) navigate(cfg.dashboardHome, { replace: true });
                }}
                className="text-[11px] font-bold text-saffron-700 underline hover:text-navy"
              >
                Use Demo Account
              </button>
            </div>
            <p className="text-slate-600 truncate">
              <code>{cfg.demoHint.email}</code> &bull; <code>{cfg.demoHint.pass}</code>
            </p>
          </div>
        </div>
      </main>

      <footer className="bg-navy-900 text-slate-300 border-t-4 border-saffron py-4 px-4 text-xs">
        <div className="mx-auto max-w-5xl flex items-center justify-center gap-2 text-center">
          <ShieldAlert className="h-4 w-4 text-saffron shrink-0" />
          <span>Proposed independent hackathon platform, not an official government service.</span>
        </div>
      </footer>

      <Modal open={forgotOpen} title="Reset Password" onClose={() => setForgotOpen(false)} maxWidthClass="max-w-sm">
        <form onSubmit={handleResetPassword} className="space-y-3 text-sm">
          <p className="text-xs text-slate-600">
            Enter your registered email address to receive password reset instructions.
          </p>
          <input
            type="email"
            required
            className="vs-input"
            placeholder="you@example.com"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
          />
          <button type="submit" className="vs-btn-primary w-full text-xs py-2.5">
            Send Reset Instructions
          </button>
          {resetStatus && (
            <p className="text-xs text-indiaGreen-800 bg-indiaGreen-50 border border-indiaGreen/25 rounded p-2.5 flex items-start gap-1.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /> {resetStatus}
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
};
