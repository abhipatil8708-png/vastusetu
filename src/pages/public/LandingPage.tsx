import React from 'react';
import { Link } from 'react-router-dom';
import { Users, CarFront, ShieldCheck, ArrowRight, Globe, ShieldAlert } from 'lucide-react';
import { BrandEmblem } from '../../components/common/BrandEmblem';
import { OfficialGovtLogo } from '../../components/common/OfficialGovtLogo';
import { useLanguage } from '../../i18n/LanguageContext';

export const LandingPage: React.FC = () => {
  const { lang, setLang } = useLanguage();

  const roles = [
    {
      key: 'passenger',
      title: lang === 'kn' ? 'ಪ್ರಯಾಣಿಕ' : 'PASSENGER',
      subtitle:
        lang === 'kn'
          ? 'ಆಟೋ ಬುಕಿಂಗ್, ಲೈವ್ ಟ್ರ್ಯಾಕಿಂಗ್, ದರ ಮಾಹಿತಿ ಮತ್ತು ಸುರಕ್ಷತೆ'
          : 'Auto booking, live GPS tracking, fare info, safety & elderly assistance.',
      cta: lang === 'kn' ? 'ಪ್ರಯಾಣಿಕ ಲಾಗಿನ್' : 'Continue as Passenger',
      to: '/login/passenger',
      icon: Users,
      borderAccent: 'border-t-saffron',
      iconBg: 'bg-saffron-50 text-saffron-700',
      btnClass: 'vs-btn-saffron',
    },
    {
      key: 'driver',
      title: lang === 'kn' ? 'ಆಟೋ ಚಾಲಕ' : 'AUTO DRIVER',
      subtitle:
        lang === 'kn'
          ? 'ರೈಡ್ ವಿನಂತಿಗಳು, ಒಪ್ಪಿಗೆ/ನಿರಾಕರಣೆ ಮತ್ತು ಲೈವ್ ಪ್ರಯಾಣ ನಿರ್ವಹಣೆ'
          : 'Ride requests, accept/reject bookings, navigation & earnings.',
      cta: lang === 'kn' ? 'ಚಾಲಕ ಲಾಗಿನ್' : 'Continue as Auto Driver',
      to: '/login/driver',
      icon: CarFront,
      borderAccent: 'border-t-indiaGreen',
      iconBg: 'bg-indiaGreen-50 text-indiaGreen-700',
      btnClass: 'vs-btn-green',
    },
    {
      key: 'admin',
      title: lang === 'kn' ? 'ಆಡಳಿತ / ಸಂಚಾರ ಪೊಲೀಸ್' : 'ADMIN / TRAFFIC POLICE',
      subtitle:
        lang === 'kn'
          ? 'ಚಾಲಕರ ಪರಿಶೀಲನೆ, ದೂರುಗಳು, ದರ ವ್ಯತ್ಯಾಸ ಮತ್ತು ಮೇಲ್ವಿಚಾರಣೆ'
          : 'Driver verification, complaints, fare disputes & monitoring.',
      cta: lang === 'kn' ? 'ಅಧಿಕಾರಿ ಲಾಗಿನ್' : 'Authorized Admin Login',
      to: '/login/admin',
      icon: ShieldCheck,
      borderAccent: 'border-t-navy',
      iconBg: 'bg-navy-50 text-navy',
      btnClass: 'vs-btn-primary',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-portalBg text-portalText">
      {/* Clean Minimal Civic Header */}
      <header className="bg-white shadow-header no-print">
        <div className="bg-navy-900 text-slate-200 text-xs">
          <div className="mx-auto max-w-7xl px-4 py-1.5 flex items-center justify-between gap-2">
            <span className="font-medium truncate">
              {lang === 'kn'
                ? 'ಪ್ರಸ್ತಾವಿತ ಸ್ವತಂತ್ರ ಹ್ಯಾಕಥಾನ್ ವೇದಿಕೆ — ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಸೇವೆ ಅಲ್ಲ.'
                : 'Proposed independent hackathon platform, not an official government service.'}
            </span>
            <div className="inline-flex items-center border border-slate-600 rounded overflow-hidden shrink-0" role="group" aria-label="Language switch">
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
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-4 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <OfficialGovtLogo size={46} className="rounded-full bg-white p-0.5" />
              <span className="h-9 w-px bg-slate-300" aria-hidden="true" />
              <BrandEmblem size={46} />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-navy leading-tight truncate">
                {lang === 'kn' ? 'ವಾಹನಸೇತು' : 'VahanaSetu'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 truncate">
                {lang === 'kn'
                  ? 'ಸ್ಮಾರ್ಟ್ ಆಟೋ ಸಾರಿಗೆ ಮತ್ತು ಪ್ರಯಾಣಿಕರ ರಕ್ಷಣೆ'
                  : 'Smart Auto Transport & Passenger Protection'}
              </p>
            </div>
          </Link>
        </div>

        <div className="tricolor-bar" />
      </header>

      {/* Main Content: Large Mysore Palace Hero + ONLY THREE Role-Selection Cards */}
      <main id="main-content" className="flex-1 flex flex-col">
        <section className="relative min-h-[340px] sm:min-h-[400px] lg:min-h-[440px] flex items-center justify-center overflow-hidden bg-navy">
          <img
            src="/assets/passenger-hero.jpg"
            alt="Mysore Palace inspired heritage vista with classic auto-rickshaw"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-navy-900/75 via-navy-900/60 to-navy-900/85" />

          <div className="relative z-10 mx-auto max-w-4xl px-4 py-14 text-center text-white space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-saffron/70 px-4 py-1 text-xs font-bold uppercase tracking-wider text-saffron-200 backdrop-blur-[2px]">
              Karnataka-Inspired Public Service Portal
            </span>

            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight drop-shadow-sm">
              {lang === 'kn' ? 'ವಾಹನಸೇತುಗೆ ಸ್ವಾಗತ' : 'Welcome to VahanaSetu'}
            </h2>

            <p className="text-lg sm:text-2xl font-semibold text-saffron-200">
              {lang === 'kn'
                ? 'ಸ್ಮಾರ್ಟ್ ಆಟೋ ಸಾರಿಗೆ ಮತ್ತು ಪ್ರಯಾಣಿಕರ ರಕ್ಷಣೆ'
                : 'Smart Auto Transport & Passenger Protection'}
            </p>

            <p className="text-sm sm:text-base text-slate-100 max-w-2xl mx-auto">
              {lang === 'kn'
                ? 'ಪ್ರಯಾಣಿಕರನ್ನು ಸಂಪರ್ಕಿಸುವುದು. ಚಾಲಕರನ್ನು ಸಬಲೀಕರಿಸುವುದು. ಸುರಕ್ಷಿತ ಪ್ರಯಾಣ ನಿರ್ಮಿಸುವುದು.'
                : 'Connecting Passengers. Empowering Drivers. Building Safer Journeys.'}
            </p>
          </div>
        </section>

        {/* Centered THREE Prominent Role-Selection Cards */}
        <section
          aria-label="Choose your portal"
          className="mx-auto max-w-5xl w-full px-4 -mt-12 sm:-mt-16 relative z-20 pb-14"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {roles.map((role) => {
              const Icon = role.icon;
              return (
                <Link
                  key={role.key}
                  to={role.to}
                  className={`vs-card-interactive border-t-4 ${role.borderAccent} p-6 sm:p-7 flex flex-col items-center text-center shadow-card-hover bg-white`}
                >
                  <div className={`h-16 w-16 rounded-2xl flex items-center justify-center mb-4 ${role.iconBg}`}>
                    <Icon className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-extrabold text-navy tracking-wide">
                    {role.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 mb-6 flex-1 leading-relaxed">
                    {role.subtitle}
                  </p>
                  <span className={`${role.btnClass} w-full py-3 text-sm font-bold`}>
                    <span>{role.cta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      {/* Clean Minimal Disclaimer Footer */}
      <footer className="bg-navy-900 text-slate-300 border-t-4 border-saffron py-5 px-4 no-print">
        <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-center sm:text-left">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-saffron shrink-0" />
            <span>
              <strong>Disclaimer:</strong> Proposed independent hackathon platform, not an official government service.
            </span>
          </div>
          <span className="text-slate-400 shrink-0">&copy; 2026 VahanaSetu</span>
        </div>
      </footer>
    </div>
  );
};
