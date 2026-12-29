import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { LogIn, ShieldCheck, AlertCircle, Users, CarFront } from 'lucide-react';
import { GovHeader } from '../../components/layout/GovHeader';
import { GovFooter } from '../../components/layout/GovFooter';
import { BrandEmblem } from '../../components/common/BrandEmblem';
import { useApp } from '../../store/AppContext';
import { DEMO_ACCOUNTS } from '../../data/seedData';
import type { UserRole } from '../../types';

const ROLE_HOME: Record<UserRole, string> = {
  passenger: '/passenger',
  fare_mitra: '/passenger/fare-mitra',
  driver: '/driver',
  admin: '/admin',
};

const ROLE_CARDS: {
  role: 'passenger' | 'driver' | 'admin';
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
}[] = [
  {
    role: 'passenger',
    title: 'Passenger',
    subtitle: 'Booking, live GPS tracking, fare info & Fare Mitra assistance',
    icon: Users,
    accent: 'border-saffron text-saffron-700',
  },
  {
    role: 'driver',
    title: 'Auto Driver',
    subtitle: 'Ride requests, accept/reject, live trip management & earnings',
    icon: CarFront,
    accent: 'border-indiaGreen text-indiaGreen-700',
  },
  {
    role: 'admin',
    title: 'Admin / Traffic Police',
    subtitle: 'Driver verification, complaints, fare disputes & monitoring',
    icon: ShieldCheck,
    accent: 'border-navy text-navy',
  },
];

export const LoginPage: React.FC = () => {
  const { login, loginAsDemo, authLoading } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const from = (location.state as { from?: string } | null)?.from;

  const queryRole = searchParams.get('role');
  const initialRole: 'passenger' | 'driver' | 'admin' =
    queryRole === 'driver' || queryRole === 'admin' ? queryRole : 'passenger';

  const [selectedRole, setSelectedRole] = useState<'passenger' | 'driver' | 'admin'>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    const res = await login(email, password);
    if (!res.ok) {
      setError(res.error || 'Sign-in failed.');
      return;
    }
    // Always redirect strictly by the AUTHENTICATED account role!
    const targetRole = res.role || 'passenger';
    const allowFrom = from && from.startsWith(ROLE_HOME[targetRole]);
    navigate(allowFrom ? from : ROLE_HOME[targetRole], { replace: true });
  };

  const handleDemoLogin = async (demoEmail: string) => {
    setError('');
    const res = await loginAsDemo(demoEmail);
    if (res.ok && res.role) {
      navigate(ROLE_HOME[res.role], { replace: true });
    }
  };

  const roleDemos = DEMO_ACCOUNTS.filter((a) => a.role === selectedRole);

  return (
    <div className="min-h-screen flex flex-col bg-portalBg">
      <GovHeader />
      <main id="main-content" className="flex-1 mx-auto max-w-5xl w-full px-4 py-8 space-y-6">
        {/* Focused 3-Role Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {ROLE_CARDS.map((rc) => {
            const Icon = rc.icon;
            const active = selectedRole === rc.role;
            return (
              <button
                key={rc.role}
                type="button"
                onClick={() => setSelectedRole(rc.role)}
                className={`rounded-lg border-2 p-4 text-left transition ${
                  active
                    ? `bg-white shadow-card-hover ${rc.accent}`
                    : 'bg-white/75 border-slate-200 text-slate-600 hover:bg-white hover:border-slate-300'
                }`}
              >
                <Icon className="h-6 w-6 mb-1.5" />
                <p className="font-bold text-sm text-navy">{rc.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{rc.subtitle}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sign In Form */}
          <div className="lg:col-span-6 vs-card p-6 sm:p-8 border-t-4 border-t-navy">
            <div className="flex items-center gap-3 mb-5">
              <BrandEmblem size={46} />
              <div>
                <h2 className="text-xl font-bold text-navy">
                  {ROLE_CARDS.find((r) => r.role === selectedRole)?.title} Sign In
                </h2>
                <p className="text-xs text-slate-600">
                  Redirects strictly to your authenticated role&apos;s dashboard
                </p>
              </div>
            </div>

            {error && (
              <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="vs-label" htmlFor="login-email">Email Address</label>
                <input
                  id="login-email"
                  type="email"
                  required
                  className="vs-input"
                  placeholder="name@vahanasetu.demo"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="vs-label" htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  required
                  className="vs-input"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button type="submit" disabled={authLoading} className="vs-btn-primary w-full py-3">
                <LogIn className="h-4 w-4" />
                {authLoading ? 'Signing in...' : 'Sign In Securely'}
              </button>
            </form>

            {selectedRole !== 'admin' && (
              <p className="mt-5 text-sm text-slate-600 text-center">
                New {selectedRole === 'driver' ? 'auto driver' : 'passenger'}?{' '}
                <Link to="/register" className="font-semibold text-navy underline hover:text-saffron-700">
                  Create an account
                </Link>
              </p>
            )}
          </div>

          {/* Demo Access for Selected Role */}
          <div className="lg:col-span-6 vs-card p-6 sm:p-8 border-t-4 border-t-saffron space-y-4">
            <div>
              <h3 className="text-lg font-bold text-navy">Demo Account Access</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Use the seeded demo account for{' '}
                <strong>{ROLE_CARDS.find((r) => r.role === selectedRole)?.title}</strong> (also documented in <code>README.md</code>).
              </p>
            </div>

            <div className="space-y-2.5">
              {roleDemos.map((acc) => (
                <div
                  key={acc.id}
                  className="rounded-md border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-navy">{acc.label}</p>
                    <p className="text-xs text-slate-600 truncate mt-0.5">{acc.email}</p>
                    <p className="text-[11px] text-slate-500">Password: <code>{acc.password}</code></p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDemoLogin(acc.email)}
                    className="vs-btn-saffron text-xs py-2 px-3.5 shrink-0"
                  >
                    Enter Dashboard
                  </button>
                </div>
              ))}
            </div>

            <p className="text-xs text-slate-500 pt-2 border-t border-slate-200">
              Elderly assistance (Fare Mitra) is integrated directly inside the{' '}
              <strong>Passenger Dashboard</strong> so there are only three focused portals.
            </p>
          </div>
        </div>
      </main>
      <GovFooter />
    </div>
  );
};
