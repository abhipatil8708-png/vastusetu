import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { UserPlus, AlertCircle } from 'lucide-react';
import { GovHeader } from '../../components/layout/GovHeader';
import { GovFooter } from '../../components/layout/GovFooter';
import { useApp } from '../../store/AppContext';
import type { Language, UserRole } from '../../types';

export const RegisterPage: React.FC = () => {
  const { registerUser, authLoading } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryRole = searchParams.get('role');
  const initialRole: UserRole = queryRole === 'driver' ? 'driver' : 'passenger';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(initialRole);
  const [city, setCity] = useState('Shivamogga');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>('en');
  const [error, setError] = useState('');
  const [confirmationMsg, setConfirmationMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setConfirmationMsg('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    const res = await registerUser({
      fullName,
      email,
      phone,
      password,
      role,
      city,
      preferredLanguage,
    });
    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }
    if (res.emailConfirmationRequired) {
      setConfirmationMsg(
        `Registration successful! A verification email has been sent to ${email}. Please confirm your email before signing in.`
      );
      return;
    }
    navigate(role === 'driver' ? '/driver/registration' : role === 'fare_mitra' ? '/fare-mitra' : '/passenger');
  };

  return (
    <div className="min-h-screen flex flex-col bg-portalBg">
      <GovHeader />
      <main id="main-content" className="flex-1 mx-auto max-w-2xl w-full px-4 py-10">
        <div className="vs-card p-6 sm:p-8 border-t-4 border-t-navy">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="rounded-md bg-navy-50 p-2 text-navy">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-navy">Create VahanaSetu Account</h2>
              <p className="text-xs text-slate-600">
                Admin / Traffic Police accounts are provisioned only by authorized personnel.
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {confirmationMsg && (
            <div className="mb-4 rounded-md border border-indiaGreen/40 bg-indiaGreen-50 p-3 text-sm text-indiaGreen-800">
              {confirmationMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="vs-label" htmlFor="reg-name">Full Name</label>
                <input id="reg-name" required className="vs-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <label className="vs-label" htmlFor="reg-phone">Phone Number</label>
                <input id="reg-phone" required className="vs-input" placeholder="98450-XXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="vs-label" htmlFor="reg-email">Email Address</label>
                <input id="reg-email" type="email" required className="vs-input" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="vs-label" htmlFor="reg-password">Password (min 6 chars)</label>
                <input id="reg-password" type="password" required minLength={6} className="vs-input" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="vs-label" htmlFor="reg-role">Account Role</label>
                <select id="reg-role" className="vs-input" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  <option value="passenger">Passenger</option>
                  <option value="driver">Auto Driver</option>
                </select>
              </div>
              <div>
                <label className="vs-label" htmlFor="reg-city">City / District</label>
                <input id="reg-city" className="vs-input" value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <label className="vs-label" htmlFor="reg-lang">Preferred Language</label>
                <select
                  id="reg-lang"
                  className="vs-input"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as Language)}
                >
                  <option value="en">English</option>
                  <option value="kn">ಕನ್ನಡ (Kannada)</option>
                </select>
              </div>
            </div>

            <button type="submit" disabled={authLoading} className="vs-btn-primary w-full py-3">
              <UserPlus className="h-4 w-4" />
              {authLoading ? 'Creating account...' : 'Register Account'}
            </button>
          </form>

          <p className="mt-5 text-sm text-slate-600 text-center">
            Already registered?{' '}
            <Link to={role === 'driver' ? '/login/driver' : '/login/passenger'} className="font-semibold text-navy underline hover:text-saffron-700">
              Sign in here
            </Link>
          </p>
        </div>
      </main>
      <GovFooter />
    </div>
  );
};
