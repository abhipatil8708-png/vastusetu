import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Globe,
  Menu,
  X,
  Phone,
  LogOut,
  Contrast,
  LayoutDashboard,
  HandHelping,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { BrandEmblem } from '../common/BrandEmblem';
import { OfficialGovtLogo } from '../common/OfficialGovtLogo';
import { DemoBanner } from '../common/DemoBanner';
import { useLanguage } from '../../i18n/LanguageContext';
import { useApp } from '../../store/AppContext';
import type { UserRole } from '../../types';

const DASHBOARD_HOME: Record<UserRole, string> = {
  passenger: '/passenger',
  fare_mitra: '/fare-mitra',
  driver: '/driver',
  admin: '/admin',
};

export const GovHeader: React.FC = () => {
  const { lang, setLang, t, fontScale, setFontScale, highContrast, setHighContrast } = useLanguage();
  const { currentUser, logout } = useApp();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/', label: t.home, end: true },
    { to: '/login/passenger', label: lang === 'kn' ? 'ಪ್ರಯಾಣಿಕ' : 'Passenger' },
    { to: '/login/driver', label: lang === 'kn' ? 'ಆಟೋ ಚಾಲಕ' : 'Auto Driver' },
    { to: '/login/admin', label: lang === 'kn' ? 'ಆಡಳಿತ / ಪೊಲೀಸ್' : 'Admin / Traffic Police' },
    { to: '/help', label: t.helpContacts },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="w-full bg-white shadow-header no-print">
      <a href="#main-content" className="skip-link">
        {t.skipToContent}
      </a>

      {/* Formal Civic Top Utility Strip */}
      <div className="bg-navy-900 text-slate-200 text-xs">
        <div className="mx-auto max-w-7xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-saffron" aria-hidden="true" />
              <span>Karnataka Public-Interest Mobility Concept</span>
            </span>
            <span className="hidden md:inline text-slate-500">|</span>
            <Link to="/help" className="inline-flex items-center gap-1 hover:text-saffron transition">
              <Phone className="h-3 w-3 text-saffron" aria-hidden="true" />
              <span>Helpline: <strong>112</strong> &bull; Women: <strong>181</strong></span>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Accessibility: Font size */}
            <div
              className="flex items-center border border-slate-600 rounded overflow-hidden"
              role="group"
              aria-label="Text size controls"
            >
              {(['sm', 'md', 'lg'] as const).map((s, idx) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFontScale(s)}
                  className={`px-1.5 py-0.5 font-semibold transition ${
                    fontScale === s ? 'bg-saffron text-white' : 'hover:bg-navy-700 text-slate-200'
                  }`}
                  aria-label={`Set text size ${s}`}
                >
                  {idx === 0 ? 'A-' : idx === 1 ? 'A' : 'A+'}
                </button>
              ))}
            </div>

            {/* High Contrast */}
            <button
              type="button"
              onClick={() => setHighContrast(!highContrast)}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 border border-slate-600 transition ${
                highContrast ? 'bg-saffron text-white border-saffron' : 'hover:bg-navy-700'
              }`}
              title="Toggle high contrast"
            >
              <Contrast className="h-3 w-3" aria-hidden="true" />
              <span className="hidden lg:inline">High Contrast</span>
            </button>

            {/* Kannada / English Switch */}
            <div className="inline-flex items-center border border-slate-600 rounded overflow-hidden" role="group" aria-label="Language switch">
              <Globe className="h-3 w-3 ml-1.5 mr-1 text-saffron" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 font-semibold transition ${lang === 'en' ? 'bg-white text-navy' : 'hover:bg-navy-700'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                className={`px-2 py-0.5 font-semibold transition ${lang === 'kn' ? 'bg-white text-navy' : 'hover:bg-navy-700'}`}
              >
                ಕನ್ನಡ
              </button>
            </div>

            {/* Quick Login/Logout */}
            {currentUser ? (
              <button
                type="button"
                onClick={handleLogout}
                className="hidden sm:inline-flex items-center gap-1 hover:text-saffron font-semibold transition"
              >
                <LogOut className="h-3 w-3" /> {t.logout}
              </button>
            ) : (
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1 hover:text-saffron font-semibold transition"
              >
                <LogIn className="h-3 w-3" /> {t.login}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Identity Header */}
      <div className="mx-auto max-w-7xl px-4 py-4 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 group">
          <div className="flex items-center gap-2.5 shrink-0">
            <OfficialGovtLogo size={46} className="rounded-full bg-white p-0.5" />
            <span className="h-9 w-px bg-slate-300" aria-hidden="true" />
            <BrandEmblem size={48} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-navy tracking-tight leading-tight group-hover:text-navy-700">
                {t.brandName}
              </h1>
              <span className="hidden sm:inline-flex items-center rounded border border-saffron/40 bg-saffron-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-saffron-700">
                Proposed Prototype
              </span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 truncate mt-0.5">
              {lang === 'kn'
                ? 'ಸ್ಮಾರ್ಟ್ ಆಟೋ ಸಾರಿಗೆ ಮತ್ತು ಪ್ರಯಾಣಿಕರ ರಕ್ಷಣಾ ವ್ಯವಸ್ಥೆ'
                : 'Smart Auto Transport & Passenger Protection System'}
            </p>
          </div>
        </Link>

        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <Link to="/elderly-assist" className="vs-btn-saffron text-xs py-2.5 px-3.5">
            <HandHelping className="h-4 w-4" />
            <span>{lang === 'kn' ? 'ಹಿರಿಯರ ಸಹಾಯ' : 'Fare Mitra Help'}</span>
          </Link>
          {currentUser ? (
            <>
              <Link to={DASHBOARD_HOME[currentUser.role]} className="vs-btn-primary text-xs py-2.5 px-3.5">
                <LayoutDashboard className="h-4 w-4" />
                <span>{t.dashboard}</span>
              </Link>
              <button type="button" onClick={handleLogout} className="vs-btn-outline text-xs py-2.5 px-3">
                <LogOut className="h-4 w-4" />
                <span>{t.logout}</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="vs-btn-primary text-xs py-2.5 px-4">
                {t.login}
              </Link>
              <Link to="/register" className="vs-btn-outline text-xs py-2.5 px-4">
                {t.register}
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="md:hidden rounded-md border border-slate-300 p-2 text-navy hover:bg-slate-50"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Cultural Tricolor Accent Bar */}
      <div className="tricolor-bar" />

      {/* Primary Horizontal Navigation */}
      <nav className="vs-nav bg-navy text-white" aria-label="Primary navigation">
        <div className="mx-auto max-w-7xl px-4">
          <ul className="hidden md:flex items-center gap-0.5">
            {navLinks.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `block px-4 py-3 text-sm font-semibold border-b-4 transition-colors ${
                      isActive
                        ? 'border-saffron bg-navy-700 text-white'
                        : 'border-transparent text-slate-100 hover:bg-navy-700/80 hover:text-white'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Mobile Menu */}
          {mobileOpen && (
            <div className="md:hidden py-2.5 space-y-1 animate-fade-in">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `block rounded px-3 py-2.5 text-sm font-semibold ${
                      isActive ? 'bg-saffron text-white' : 'text-slate-100 hover:bg-navy-700'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="border-t border-navy-600 pt-2.5 mt-2 flex flex-wrap gap-2 pb-1">
                {currentUser ? (
                  <>
                    <Link
                      to={DASHBOARD_HOME[currentUser.role]}
                      onClick={() => setMobileOpen(false)}
                      className="vs-btn-saffron flex-1 text-xs py-2.5"
                    >
                      {t.dashboard}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        handleLogout();
                      }}
                      className="vs-btn-outline flex-1 text-xs py-2.5"
                    >
                      {t.logout}
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setMobileOpen(false)} className="vs-btn-saffron flex-1 text-xs py-2.5">
                      {t.login}
                    </Link>
                    <Link to="/register" onClick={() => setMobileOpen(false)} className="vs-btn-outline flex-1 text-xs py-2.5">
                      {t.register}
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      <DemoBanner />
    </header>
  );
};
