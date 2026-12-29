import React, { useMemo, useState } from 'react';
import { Mic, Volume2, Globe, Sparkles, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { VoiceInputButton, ReadAloudButton } from '../../components/common/VoiceControls';
import { useLanguage } from '../../i18n/LanguageContext';
import { useApp } from '../../store/AppContext';
import { SHIVAMOGGA_LANDMARKS, haversineDistanceKm } from '../../data/locations';
import { calculateFare } from '../../lib/fareEngine';
import { matchLandmarkFromQuery, isSpeechRecognitionSupported, isSpeechSynthesisSupported } from '../../lib/voiceSaathi';
import { formatCurrency } from '../../lib/exportUtils';

export const VoiceSaathiPage: React.FC = () => {
  const { lang, setLang } = useLanguage();
  const { activeTariff } = useApp();

  const [pickupId, setPickupId] = useState('lm-ksrtc');
  const [destId, setDestId] = useState('lm-mcgann');
  const [transcript, setTranscript] = useState('');
  const [feedback, setFeedback] = useState('');

  const pickup = SHIVAMOGGA_LANDMARKS.find((l) => l.id === pickupId) || SHIVAMOGGA_LANDMARKS[0];
  const dest = SHIVAMOGGA_LANDMARKS.find((l) => l.id === destId) || SHIVAMOGGA_LANDMARKS[2];

  const estimate = useMemo(() => {
    const dist = pickup.id === dest.id ? 1 : haversineDistanceKm(pickup.lat, pickup.lng, dest.lat, dest.lng);
    return calculateFare({
      pickupName: lang === 'kn' ? pickup.nameKn : pickup.nameEn,
      destinationName: lang === 'kn' ? dest.nameKn : dest.nameEn,
      distanceKm: dist,
      tariff: activeTariff,
    });
  }, [pickup, dest, lang, activeTariff]);

  const spokenSummary =
    lang === 'kn'
      ? `${pickup.nameKn} ನಿಂದ ${dest.nameKn} ವರೆಗೆ ದೂರ ${estimate.distanceKm} ಕಿಲೋಮೀಟರ್. ಅಂದಾಜು ಆಟೋ ದರ ${estimate.estimatedFare} ರೂಪಾಯಿ.`
      : `From ${pickup.nameEn} to ${dest.nameEn}, the distance is about ${estimate.distanceKm} kilometers. The estimated sample tariff fare is ${estimate.estimatedFare} rupees.`;

  const handleTranscript = (text: string) => {
    setTranscript(text);
    const match = matchLandmarkFromQuery(text);
    if (match) {
      setDestId(match.id);
      setFeedback(
        lang === 'kn'
          ? `ಸ್ಥಳ ಗುರುತಿಸಲಾಗಿದೆ: ${match.nameKn}`
          : `Matched landmark: ${match.nameEn}`
      );
    } else {
      setFeedback(
        lang === 'kn'
          ? `"${text}" ಕೇಳಿಸಿದೆ. ಕೆಳಗಿನ ತ್ವರಿತ ಬಟನ್‌ಗಳನ್ನು ಪ್ರಯತ್ನಿಸಿ.`
          : `Heard "${text}". Try tapping one of the quick voice phrase chips below.`
      );
    }
  };

  const phrases = [
    { label: lang === 'kn' ? 'ಮೆಗ್ಗಾನ್ ಆಸ್ಪತ್ರೆ' : 'McGann Hospital', text: 'McGann Hospital' },
    { label: lang === 'kn' ? 'ರೈಲು ನಿಲ್ದಾಣ' : 'Railway Station', text: 'Railway Station' },
    { label: lang === 'kn' ? 'ವಿದ್ಯಾನಗರ' : 'Vidyanagar', text: 'Vidyanagar' },
    { label: lang === 'kn' ? 'ಗಾಂಧಿ ಬಜಾರ್' : 'Gandhi Bazaar', text: 'Gandhi Bazaar' },
    { label: lang === 'kn' ? 'ಡಿಸಿ ಆಫೀಸ್' : 'DC Office', text: 'DC Office' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Voice Saathi — Bilingual Voice Assistant"
        description="Speak your destination in Kannada or English and hear the applicable estimated fare read aloud."
        badge="Web Speech API"
        breadcrumbs={[{ label: 'Passenger', to: '/passenger' }, { label: 'Voice Saathi' }]}
        actions={
          <div className="inline-flex border border-slate-300 rounded-md overflow-hidden text-xs font-semibold">
            <button
              type="button"
              onClick={() => setLang('kn')}
              className={`px-3 py-2 ${lang === 'kn' ? 'bg-navy text-white' : 'bg-white text-navy'}`}
            >
              ಕನ್ನಡ
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-2 ${lang === 'en' ? 'bg-navy text-white' : 'bg-white text-navy'}`}
            >
              <Globe className="inline h-3.5 w-3.5 mr-1" /> English
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="vs-card p-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 font-semibold text-navy">
            <Mic className="h-4 w-4 text-saffron-600" /> Speech-to-Text Support
          </span>
          <span className={`font-bold ${isSpeechRecognitionSupported() ? 'text-indiaGreen-700' : 'text-amber-700'}`}>
            {isSpeechRecognitionSupported() ? 'Available' : 'Fallback Chips Ready'}
          </span>
        </div>
        <div className="vs-card p-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-2 font-semibold text-navy">
            <Volume2 className="h-4 w-4 text-indiaGreen" /> Text-to-Speech Support
          </span>
          <span className={`font-bold ${isSpeechSynthesisSupported() ? 'text-indiaGreen-700' : 'text-amber-700'}`}>
            {isSpeechSynthesisSupported() ? 'Available' : 'Visual Readout Only'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 vs-card p-6 space-y-5">
          <div>
            <label className="vs-label" htmlFor="vs-pickup">Starting Point</label>
            <select id="vs-pickup" className="vs-input" value={pickupId} onChange={(e) => setPickupId(e.target.value)}>
              {SHIVAMOGGA_LANDMARKS.map((l) => (
                <option key={l.id} value={l.id}>{lang === 'kn' ? l.nameKn : l.nameEn}</option>
              ))}
            </select>
          </div>

          <div className="rounded-lg bg-navy-50 border border-navy/15 p-5 text-center space-y-3">
            <p className="text-sm font-semibold text-navy">
              {lang === 'kn'
                ? 'ಮೈಕ್ರೊಫೋನ್ ಒತ್ತಿ ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ಹೇಳಿ'
                : 'Tap the microphone and speak your destination'}
            </p>
            <VoiceInputButton
              large
              onTranscript={handleTranscript}
              onError={(m) => setFeedback(m)}
            />
            {transcript && (
              <p className="text-xs text-slate-600">
                Heard: <strong className="text-navy">&ldquo;{transcript}&rdquo;</strong>
              </p>
            )}
            {feedback && <p className="text-xs font-semibold text-saffron-700">{feedback}</p>}
          </div>

          <div>
            <p className="text-xs font-bold uppercase text-slate-500 mb-2 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-saffron-600" /> Quick Spoken Phrase Shortcuts
            </p>
            <div className="flex flex-wrap gap-2">
              {phrases.map((ph) => (
                <button
                  key={ph.text}
                  type="button"
                  onClick={() => handleTranscript(ph.text)}
                  className="vs-btn-outline text-xs py-2 px-3"
                >
                  {ph.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 vs-card p-6 border-t-4 border-t-indiaGreen flex flex-col justify-between gap-5 text-center">
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase text-slate-500">Fare Estimate Result</p>
            <p className="text-base font-bold text-navy">
              {lang === 'kn' ? pickup.nameKn : pickup.nameEn}
              <span className="block text-saffron-600 my-1">↓</span>
              {lang === 'kn' ? dest.nameKn : dest.nameEn}
            </p>
            <div className="rounded-xl bg-navy-50 border border-navy/20 py-6 px-4">
              <p className="text-5xl font-extrabold text-navy tabular-nums">
                {formatCurrency(estimate.estimatedFare)}
              </p>
              <p className="text-sm font-semibold text-slate-600 mt-2">
                {estimate.distanceKm} km &bull; SAMPLE ({activeTariff.versionCode})
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <ReadAloudButton text={spokenSummary} large className="w-full" />
            <Link to={`/passenger/fare-estimator?dest=${dest.id}`} className="vs-btn-outline w-full text-xs">
              Open Full Fare Calculator <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
