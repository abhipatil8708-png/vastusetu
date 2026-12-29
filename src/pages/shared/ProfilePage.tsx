import React, { useState } from 'react';
import { UserCog, RotateCcw, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Language } from '../../types';

export const ProfilePage: React.FC = () => {
  const { currentUser, updateProfile, resetDemoData } = useApp();
  const { setLang, t } = useLanguage();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [city, setCity] = useState(currentUser?.city || 'Shivamogga');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(
    currentUser?.preferredLanguage || 'en'
  );
  const [emName, setEmName] = useState(currentUser?.emergencyContactName || '');
  const [emPhone, setEmPhone] = useState(currentUser?.emergencyContactPhone || '');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      fullName,
      phone,
      city,
      preferredLanguage,
      emergencyContactName: emName,
      emergencyContactPhone: emPhone,
    });
    setLang(preferredLanguage);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Profile & Preferences"
        description="Manage your contact details, preferred language, and emergency contact. Account role cannot be modified from client settings."
        breadcrumbs={[{ label: 'Dashboard' }, { label: 'Profile' }]}
      />

      <form onSubmit={handleSave} className="vs-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <UserCog className="h-4 w-4 text-navy" />
            <span>Signed in as <strong>{currentUser?.email}</strong></span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 border border-navy/20 px-3 py-1 text-xs font-bold text-navy">
            <ShieldCheck className="h-3.5 w-3.5 text-indiaGreen" />
            Role: {currentUser ? t.roles[currentUser.role] : '—'} (locked)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="vs-label" htmlFor="pr-name">Full Name</label>
            <input id="pr-name" required className="vs-input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="pr-phone">Phone Number</label>
            <input id="pr-phone" required className="vs-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="vs-label" htmlFor="pr-city">City / District</label>
            <input id="pr-city" className="vs-input" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="pr-lang">Preferred Language</label>
            <select id="pr-lang" className="vs-input" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as Language)}>
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div>
            <label className="vs-label" htmlFor="pr-em-name">Emergency Contact Name</label>
            <input id="pr-em-name" className="vs-input" value={emName} onChange={(e) => setEmName(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="pr-em-phone">Emergency Contact Phone</label>
            <input id="pr-em-phone" className="vs-input" value={emPhone} onChange={(e) => setEmPhone(e.target.value)} />
          </div>
        </div>
        <button type="submit" className="vs-btn-primary">Save Changes</button>
      </form>

      <div className="vs-card p-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-saffron">
        <div>
          <p className="font-bold text-sm text-navy">Reset Hackathon Demo Data</p>
          <p className="text-xs text-slate-600">Restore sample drivers, tariffs, complaints, and logs to initial seed values.</p>
        </div>
        <button type="button" onClick={() => setConfirmReset(true)} className="vs-btn-outline text-xs">
          <RotateCcw className="h-4 w-4" /> Reset Demo Data
        </button>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset Demo Data?"
        message="This will clear any changes made locally in Demo Mode and restore the original Shivamogga sample dataset. Are you sure?"
        confirmLabel="Yes, Reset Data"
        variant="saffron"
        onConfirm={resetDemoData}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
