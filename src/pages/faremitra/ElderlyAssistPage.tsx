import React, { useMemo, useState } from 'react';
import {
  HandHelping,
  Home,
  Hospital,
  Bus,
  Train,
  ShoppingBag,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Globe,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { GovHeader } from '../../components/layout/GovHeader';
import { GovFooter } from '../../components/layout/GovFooter';
import { VoiceInputButton, ReadAloudButton } from '../../components/common/VoiceControls';
import { useLanguage } from '../../i18n/LanguageContext';
import { useApp } from '../../store/AppContext';
import { SHIVAMOGGA_LANDMARKS, haversineDistanceKm } from '../../data/locations';
import { calculateFare, compareFareDiscrepancy } from '../../lib/fareEngine';
import { matchLandmarkFromQuery } from '../../lib/voiceSaathi';
import { formatCurrency } from '../../lib/exportUtils';
import type { FareMitraAssistanceRecord } from '../../types';

/**
 * Signature Innovation: Fare Mitra Elderly-Friendly Assisted Screen.
 * Designed for grandmothers & rural passengers with NO smartphone and NO account required.
 * Can be rendered standalone (public route `/elderly-assist`) OR inside AppShell (`/fare-mitra/assist`).
 */
export const ElderlyAssistPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { lang, setLang, t } = useLanguage();
  const { activeTariff, fareMitraLocations, submitFareMitraAssistance } = useApp();

  const [pickupId, setPickupId] = useState('lm-ksrtc');
  const [destId, setDestId] = useState('lm-mcgann');
  const [locationId, setLocationId] = useState(fareMitraLocations[0]?.id || 'fm-loc-1');
  const [voiceFeedback, setVoiceFeedback] = useState('');
  const [showIncidentForm, setShowIncidentForm] = useState(false);

  // Incident / helper recording fields
  const [passengerLabel, setPassengerLabel] = useState('Elderly Walk-in Passenger');
  const [vehicleReg, setVehicleReg] = useState('');
  const [driverQuoted, setDriverQuoted] = useState('');
  const [finalPaid, setFinalPaid] = useState('');
  const [incidentType, setIncidentType] =
    useState<FareMitraAssistanceRecord['incidentType']>('overcharge_dispute');
  const [notes, setNotes] = useState('');
  const [escalate, setEscalate] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [createdSlip, setCreatedSlip] = useState<FareMitraAssistanceRecord | null>(null);

  const pickup = SHIVAMOGGA_LANDMARKS.find((l) => l.id === pickupId) || SHIVAMOGGA_LANDMARKS[0];
  const dest = SHIVAMOGGA_LANDMARKS.find((l) => l.id === destId) || SHIVAMOGGA_LANDMARKS[2];

  const estimate = useMemo(() => {
    const dist = pickup.id === dest.id ? 1.0 : haversineDistanceKm(pickup.lat, pickup.lng, dest.lat, dest.lng);
    return calculateFare({
      pickupName: lang === 'kn' ? pickup.nameKn : pickup.nameEn,
      destinationName: lang === 'kn' ? dest.nameKn : dest.nameEn,
      distanceKm: dist,
      tariff: activeTariff,
    });
  }, [pickup, dest, lang, activeTariff]);

  const discrepancy = useMemo(
    () => compareFareDiscrepancy(estimate.estimatedFare, Number(driverQuoted) || undefined),
    [estimate.estimatedFare, driverQuoted]
  );

  const readOutText =
    lang === 'kn'
      ? `${pickup.nameKn} ನಿಂದ ${dest.nameKn} ವರೆಗೆ ದೂರ ${estimate.distanceKm} ಕಿಲೋಮೀಟರ್. ಅಂದಾಜು ಆಟೋ ದರ ${estimate.estimatedFare} ರೂಪಾಯಿ. ಇದು ಮಾದರಿ ದರವಾಗಿದೆ. ಹೆಚ್ಚು ಹಣ ಕೇಳಿದರೆ ಸಹಾಯಕರಿಗೆ ತಿಳಿಸಿ.`
      : `From ${pickup.nameEn} to ${dest.nameEn}, the distance is about ${estimate.distanceKm} kilometers. The estimated applicable auto fare is ${estimate.estimatedFare} rupees under the sample tariff.`;

  const quickDestButtons = [
    { id: 'lm-mcgann', label: t.elderly.hospitalBtn, icon: Hospital },
    { id: 'lm-vidyanagar', label: t.elderly.homeBtn, icon: Home },
    { id: 'lm-ksrtc', label: t.elderly.busStandBtn, icon: Bus },
    { id: 'lm-railway', label: t.elderly.railwayBtn, icon: Train },
    { id: 'lm-gandhi', label: t.elderly.marketBtn, icon: ShoppingBag },
    { id: 'lm-dc-office', label: t.elderly.dcOfficeBtn, icon: Building2 },
  ];

  const handleVoiceTranscript = (text: string) => {
    const matched = matchLandmarkFromQuery(text);
    if (matched) {
      setDestId(matched.id);
      setVoiceFeedback(
        lang === 'kn'
          ? `ಗುರುತಿಸಿದ ಸ್ಥಳ: ${matched.nameKn}`
          : `Matched destination: ${matched.nameEn}`
      );
    } else {
      setVoiceFeedback(
        lang === 'kn'
          ? `"${text}" ಕೇಳಿಸಿದೆ. ದಯವಿಟ್ಟು ಕೆಳಗಿನ ದೊಡ್ಡ ಬಟನ್ ಒತ್ತಿ.`
          : `Heard "${text}". Please tap one of the large destination buttons below.`
      );
    }
  };

  const handleRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const slip = await submitFareMitraAssistance({
        locationId,
        passengerLabel,
        languageUsed: lang,
        pickupName: pickup.nameEn,
        destinationName: dest.nameEn,
        distanceKm: estimate.distanceKm,
        estimatedFare: estimate.estimatedFare,
        vehicleRegistration: vehicleReg || undefined,
        driverQuotedFare: Number(driverQuoted) || undefined,
        finalFarePaid: Number(finalPaid) || undefined,
        incidentType,
        notes,
        escalateToComplaint: escalate && Boolean(vehicleReg.trim()),
      });
      setCreatedSlip(slip);
      setShowIncidentForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className="space-y-6">
      {/* Header Banner — Large High-Contrast */}
      <div className="rounded-xl bg-navy text-white p-6 sm:p-8 border-b-4 border-saffron flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-saffron text-white px-3 py-1 text-xs font-bold uppercase mb-2">
            <HandHelping className="h-4 w-4" />
            <span>Fare Mitra — Community Assisted Desk</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold">{t.elderly.title}</h2>
          <p className="text-base sm:text-lg text-slate-200 mt-1">{t.elderly.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={() => setLang('kn')}
            className={`px-5 py-3 rounded-lg text-base font-bold border-2 transition ${
              lang === 'kn'
                ? 'bg-white text-navy border-white'
                : 'bg-navy-700 text-white border-slate-400 hover:bg-navy-600'
            }`}
          >
            ಕನ್ನಡ
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-5 py-3 rounded-lg text-base font-bold border-2 transition ${
              lang === 'en'
                ? 'bg-white text-navy border-white'
                : 'bg-navy-700 text-white border-slate-400 hover:bg-navy-600'
            }`}
          >
            <Globe className="inline h-4 w-4 mr-1" /> English
          </button>
        </div>
      </div>

      {/* Created Slip Confirmation */}
      {createdSlip && (
        <div className="vs-card border-2 border-indiaGreen bg-indiaGreen-50 p-6 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-8 w-8 text-indiaGreen shrink-0" />
              <div>
                <h3 className="text-xl font-bold text-indiaGreen-700">
                  {lang === 'kn' ? 'ಸಹಾಯ ದಾಖಲೆ ಸಿದ್ಧವಾಗಿದೆ' : 'Assistance Slip Generated'}
                </h3>
                <p className="text-sm text-slate-700 mt-0.5">
                  Reference Number:{' '}
                  <strong className="text-lg text-navy font-mono bg-white px-2 py-0.5 rounded border">
                    {createdSlip.referenceNumber}
                  </strong>
                </p>
              </div>
            </div>
            <button type="button" onClick={() => window.print()} className="vs-btn-outline no-print">
              <Printer className="h-4 w-4" /> Print Slip
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm bg-white p-4 rounded-lg border border-indiaGreen/20">
            <div><span className="text-slate-500">Route:</span> <strong>{createdSlip.pickupName} → {createdSlip.destinationName}</strong></div>
            <div><span className="text-slate-500">Estimated Fare:</span> <strong>{formatCurrency(createdSlip.estimatedFare)}</strong></div>
            <div><span className="text-slate-500">Driver Quoted:</span> <strong>{createdSlip.driverQuotedFare ? formatCurrency(createdSlip.driverQuotedFare) : '—'}</strong></div>
          </div>
          {createdSlip.discrepancyFlagged && (
            <p className="text-sm font-semibold text-amber-900">
              Potential fare discrepancy flagged for human authority review (not an automatic finding of guilt).
            </p>
          )}
        </div>
      )}

      {/* Main Two-Step Giant Selection + Giant Readout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1: Pickup */}
          <div className="vs-card p-5 sm:p-6">
            <label htmlFor="em-pickup" className="block text-lg font-bold text-navy mb-2">
              1. {t.elderly.whereFrom}
            </label>
            <select
              id="em-pickup"
              value={pickupId}
              onChange={(e) => setPickupId(e.target.value)}
              className="w-full rounded-lg border-2 border-navy/30 bg-white px-4 py-3.5 text-lg font-semibold text-navy focus:border-saffron"
            >
              {SHIVAMOGGA_LANDMARKS.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === 'kn' ? `${l.nameKn} (${l.nameEn})` : `${l.nameEn} — ${l.area}`}
                </option>
              ))}
            </select>
          </div>

          {/* Step 2: Large Destination Buttons + Voice */}
          <div className="vs-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-navy">2. {t.elderly.whereTo}</h3>
              <VoiceInputButton
                large
                onTranscript={handleVoiceTranscript}
                onError={(msg) => setVoiceFeedback(msg)}
              />
            </div>

            {voiceFeedback && (
              <div className="rounded-md bg-saffron-50 border border-saffron/40 px-4 py-2.5 text-sm font-semibold text-navy">
                {voiceFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quickDestButtons.map((btn) => {
                const Icon = btn.icon;
                const active = destId === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => setDestId(btn.id)}
                    className={`flex items-center gap-3.5 rounded-xl border-2 p-4 text-left text-lg font-bold transition ${
                      active
                        ? 'bg-navy text-white border-navy shadow-md'
                        : 'bg-white text-navy border-slate-300 hover:border-saffron hover:bg-saffron-50'
                    }`}
                  >
                    <Icon className={`h-7 w-7 shrink-0 ${active ? 'text-saffron' : 'text-navy'}`} />
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2">
              <label htmlFor="em-other-dest" className="text-sm font-semibold text-slate-600 block mb-1">
                {lang === 'kn' ? 'ಇತರೆ ಸ್ಥಳ ಆಯ್ಕೆಮಾಡಿ:' : 'Or choose any other Shivamogga landmark:'}
              </label>
              <select
                id="em-other-dest"
                value={destId}
                onChange={(e) => setDestId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base font-medium text-navy"
              >
                {SHIVAMOGGA_LANDMARKS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {lang === 'kn' ? `${l.nameKn} (${l.nameEn})` : `${l.nameEn} — ${l.area}`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Giant Fare Display Card */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="vs-card border-2 border-navy overflow-hidden">
            <div className="bg-indiaGreen text-white px-5 py-3 text-center">
              <p className="text-base font-bold uppercase tracking-wide">{t.elderly.fairEstimate}</p>
            </div>
            <div className="p-6 text-center space-y-4">
              <p className="text-base font-semibold text-slate-700">
                {lang === 'kn' ? pickup.nameKn : pickup.nameEn}
                <span className="block text-saffron-600 text-2xl my-1">↓</span>
                {lang === 'kn' ? dest.nameKn : dest.nameEn}
              </p>

              <div className="rounded-xl bg-navy-50 border-2 border-navy/20 py-6 px-4">
                <p className="text-6xl font-extrabold text-navy tabular-nums">
                  {formatCurrency(estimate.estimatedFare)}
                </p>
                <p className="text-lg font-semibold text-slate-600 mt-2">
                  {estimate.distanceKm} km &bull; {activeTariff.versionCode}
                </p>
              </div>

              <ReadAloudButton
                text={readOutText}
                large
                label={t.elderly.readAloudBtn}
                className="w-full py-4 text-xl"
              />

              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-300 rounded-md p-2.5">
                {t.elderly.sampleRateNote}
              </p>
            </div>
          </div>

          {/* Dispute / Honest Escalation Box */}
          <div className="vs-card border-2 border-saffron p-5 space-y-3">
            <h3 className="text-lg font-bold text-navy flex items-start gap-2">
              <AlertTriangle className="h-6 w-6 text-saffron-600 shrink-0 mt-0.5" />
              <span>{t.elderly.driverAskingMore}</span>
            </h3>
            <p className="text-sm text-slate-700">{t.elderly.driverAskingMoreDesc}</p>

            <button
              type="button"
              onClick={() => setShowIncidentForm((v) => !v)}
              className="vs-btn-saffron w-full py-3.5 text-base font-bold no-print"
            >
              {showIncidentForm ? t.cancel : t.elderly.recordIncident}
            </button>

            <div className="rounded-md bg-slate-100 border border-slate-300 p-3 text-xs text-slate-700 flex gap-2">
              <ShieldAlert className="h-4 w-4 text-navy shrink-0 mt-0.5" />
              <span>{t.elderly.honestLimit}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Assisted Incident / Overcharge Logging Form */}
      {showIncidentForm && (
        <form onSubmit={handleRecordSubmit} className="vs-card p-6 border-t-4 border-t-red-600 space-y-4">
          <h3 className="text-xl font-bold text-navy">
            Helper Incident &amp; Fare Comparison Form
          </h3>
          <p className="text-xs text-slate-600">
            Recording an incident generates a reference slip and flags discrepancies for human
            review. A driver is never declared guilty automatically from an unverified complaint.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="vs-label" htmlFor="fm-desk">Assistance Desk Location</label>
              <select
                id="fm-desk"
                className="vs-input"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
              >
                {fareMitraLocations.map((l) => (
                  <option key={l.id} value={l.id}>{l.nameEn}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="fm-passenger">Passenger Description</label>
              <input
                id="fm-passenger"
                className="vs-input"
                value={passengerLabel}
                onChange={(e) => setPassengerLabel(e.target.value)}
              />
            </div>
            <div>
              <label className="vs-label" htmlFor="fm-type">Incident Type</label>
              <select
                id="fm-type"
                className="vs-input"
                value={incidentType}
                onChange={(e) =>
                  setIncidentType(e.target.value as FareMitraAssistanceRecord['incidentType'])
                }
              >
                <option value="overcharge_dispute">Overcharge Dispute</option>
                <option value="service_refusal">Refusal of Service</option>
                <option value="elderly_guidance">Routine Elderly Fare Check</option>
                <option value="fare_check">General Fare Check</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="vs-label" htmlFor="fm-plate">Vehicle Registration Number</label>
              <input
                id="fm-plate"
                className="vs-input uppercase"
                placeholder="e.g. KA-14-UNREG-91"
                value={vehicleReg}
                onChange={(e) => setVehicleReg(e.target.value)}
              />
            </div>
            <div>
              <label className="vs-label" htmlFor="fm-quoted">Driver-Quoted Fare (₹)</label>
              <input
                id="fm-quoted"
                type="number"
                min={0}
                className="vs-input"
                placeholder="e.g. 150"
                value={driverQuoted}
                onChange={(e) => setDriverQuoted(e.target.value)}
              />
            </div>
            <div>
              <label className="vs-label" htmlFor="fm-paid">Final Fare Paid (₹, optional)</label>
              <input
                id="fm-paid"
                type="number"
                min={0}
                className="vs-input"
                placeholder="If passenger already paid"
                value={finalPaid}
                onChange={(e) => setFinalPaid(e.target.value)}
              />
            </div>
          </div>

          {driverQuoted && (
            <div
              className={`rounded-md border p-3 text-sm font-medium ${
                discrepancy.flagged
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-indiaGreen/30 bg-indiaGreen-50 text-indiaGreen-700'
              }`}
            >
              {lang === 'kn' ? discrepancy.summaryKn : discrepancy.summaryEn}
            </div>
          )}

          <div>
            <label className="vs-label" htmlFor="fm-notes">Notes for Review</label>
            <textarea
              id="fm-notes"
              rows={2}
              className="vs-input"
              placeholder="Briefly describe what happened (e.g., driver refused meter, quoted ₹150 for McGann Hospital)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={escalate}
              onChange={(e) => setEscalate(e.target.checked)}
              className="rounded border-slate-300"
            />
            Also escalate to Traffic Police / Transport Authority complaint queue (requires vehicle number)
          </label>

          <div className="flex gap-3">
            <button type="submit" disabled={submitting} className="vs-btn-primary">
              {submitting ? 'Saving...' : 'Generate Reference Slip & Submit'}
            </button>
            <button type="button" onClick={() => setShowIncidentForm(false)} className="vs-btn-outline">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen flex flex-col bg-portalBg">
      <GovHeader />
      <main id="main-content" className="flex-1 mx-auto max-w-6xl w-full px-4 py-8">
        {content}
      </main>
      <GovFooter />
    </div>
  );
};
