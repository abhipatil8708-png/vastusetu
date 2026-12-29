import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Phone, Mail, MapPin } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { BrandEmblem } from '../common/BrandEmblem';
import { Modal } from '../common/Modal';

export const GovFooter: React.FC = () => {
  const { t, lang } = useLanguage();
  const [policyModal, setPolicyModal] = useState<'privacy' | 'terms' | null>(null);

  return (
    <footer className="bg-navy-900 text-slate-300 mt-14 border-t-4 border-saffron no-print">
      <div className="mx-auto max-w-7xl px-4 py-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
        {/* About VahanaSetu */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center gap-3">
            <BrandEmblem size={42} />
            <div>
              <p className="text-lg font-bold text-white leading-tight">{t.brandName}</p>
              <p className="text-xs text-saffron-200">
                Smart Auto Transport &amp; Passenger Protection System
              </p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            {lang === 'kn'
              ? 'ಪಾರದರ್ಶಕ ದರಗಳು, ಪರಿಶೀಲಿತ ಚಾಲಕ ಗುರುತು ಮತ್ತು ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಇಲ್ಲದ ಪ್ರಯಾಣಿಕರಿಗಾಗಿ ಫೇರ್ ಮಿತ್ರ ಸಹಾಯವನ್ನು ಒದಗಿಸುವ ಕರ್ನಾಟಕ ಕೇಂದ್ರಿತ ನಾಗರಿಕ ಸಾರಿಗೆ ಮಾದರಿ.'
              : 'An independent citizen-first mobility prototype designed for Karnataka — uniting transparent fares, verified auto identities, digital grievance tracking, and assisted Fare Mitra desks.'}
          </p>
        </div>

        {/* Public Services */}
        <div className="lg:col-span-2">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3 border-b border-navy-600 pb-1.5">
            Public Services
          </h3>
          <ul className="space-y-2 text-xs">
            <li><Link to="/" className="hover:text-saffron transition">{t.home}</Link></li>
            <li><Link to="/fare-hub" className="hover:text-saffron transition">{t.fareHub}</Link></li>
            <li><Link to="/verify" className="hover:text-saffron transition">{t.verifyAuto}</Link></li>
            <li><Link to="/elderly-assist" className="hover:text-saffron transition">Fare Mitra Assist</Link></li>
            <li><Link to="/help" className="hover:text-saffron transition">Help &amp; Directory</Link></li>
          </ul>
        </div>

        {/* Passenger & Driver Support */}
        <div className="lg:col-span-3">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3 border-b border-navy-600 pb-1.5">
            Support Portals
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <ul className="space-y-2">
              <li className="text-saffron-200 font-semibold">Passenger</li>
              <li><Link to="/login" className="hover:text-saffron transition">Passenger Login</Link></li>
              <li><Link to="/register" className="hover:text-saffron transition">Register Account</Link></li>
              <li><Link to="/fare-hub" className="hover:text-saffron transition">Tariff Guide</Link></li>
            </ul>
            <ul className="space-y-2">
              <li className="text-saffron-200 font-semibold">Driver / Authority</li>
              <li><Link to="/login" className="hover:text-saffron transition">Driver Portal</Link></li>
              <li><Link to="/login" className="hover:text-saffron transition">Admin Command</Link></li>
              <li><Link to="/verify" className="hover:text-saffron transition">Check QR Status</Link></li>
            </ul>
          </div>
        </div>

        {/* Contact Information */}
        <div className="lg:col-span-3">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3 border-b border-navy-600 pb-1.5">
            Contact &amp; Helplines
          </h3>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <MapPin className="h-3.5 w-3.5 text-saffron shrink-0 mt-0.5" />
              <span>Shivamogga Pilot Demo Desk, Karnataka</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-saffron shrink-0" />
              <span>Emergency: <strong className="text-white">112</strong> | Women: <strong className="text-white">181</strong> | Ambulance: <strong className="text-white">108</strong></span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-saffron shrink-0" />
              <span>support@vahanasetu.demo (placeholder)</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Prominent Honest Prototype Disclaimer */}
      <div className="mx-auto max-w-7xl px-4 pb-6">
        <div className="rounded-md border border-saffron/45 bg-navy-800/90 p-3.5 text-xs leading-relaxed text-slate-200 flex gap-2.5">
          <ShieldAlert className="h-4 w-4 text-saffron shrink-0 mt-0.5" />
          <div>
            <strong className="text-white">Disclaimer: </strong>
            Proposed independent hackathon platform — <strong>NOT</strong> an official Government of Karnataka,
            RTO, or Karnataka State Police service. Default fare values are clearly labelled SAMPLE/DEMO
            figures pending official notification verification.
          </div>
        </div>
      </div>

      {/* Bottom Legal & Policies Bar */}
      <div className="bg-black/30 border-t border-slate-700/60">
        <div className="mx-auto max-w-7xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>&copy; 2026 VahanaSetu Hackathon Prototype &bull; Original Civic-Service Concept</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setPolicyModal('privacy')}
              className="hover:text-saffron underline-offset-2 hover:underline"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setPolicyModal('terms')}
              className="hover:text-saffron underline-offset-2 hover:underline"
            >
              Terms of Use
            </button>
            <Link to="/help" className="hover:text-saffron underline-offset-2 hover:underline">
              Accessibility &amp; Help
            </Link>
          </div>
        </div>
      </div>

      <Modal
        open={policyModal === 'privacy'}
        title="Privacy Policy (Prototype Notice)"
        onClose={() => setPolicyModal(null)}
      >
        <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <p>
            In <strong>Demo Mode</strong>, all VahanaSetu data (trips, sample complaints, saved places,
            and profile settings) is stored locally in your browser&apos;s <code>localStorage</code> and
            never transmitted to third-party servers.
          </p>
          <p>
            When connected to a live <strong>Supabase</strong> backend, Row Level Security (RLS) isolates
            private passenger trips, confidential driver documents (accessible only to the owner and
            authorized administrators), and immutable audit logs.
          </p>
          <p className="text-xs text-slate-500">
            Please do not enter real Aadhaar numbers, passwords, or sensitive personal documents while
            testing this hackathon prototype.
          </p>
        </div>
      </Modal>

      <Modal
        open={policyModal === 'terms'}
        title="Terms of Use (Hackathon Prototype)"
        onClose={() => setPolicyModal(null)}
      >
        <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <p>
            VahanaSetu is an independent educational and hackathon demonstration. It does not issue
            legally binding permits, official government ID cards, or enforceable fines.
          </p>
          <p>
            Fare calculations shown use configurable SAMPLE/DEMO rates until replaced by verified
            official District Transport Authority orders. AI complaint classifications and OCR flags
            serve strictly as decision-support aids for human review — never automated punishment.
          </p>
        </div>
      </Modal>
    </footer>
  );
};
