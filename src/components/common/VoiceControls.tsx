import React, { useRef, useState } from 'react';
import { Mic, MicOff, Volume2, Square } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  isSpeechRecognitionSupported,
  listenForDestination,
  speakText,
  stopSpeaking,
} from '../../lib/voiceSaathi';

export const VoiceInputButton: React.FC<{
  onTranscript: (text: string) => void;
  onError?: (msg: string) => void;
  large?: boolean;
  label?: string;
}> = ({ onTranscript, onError, large = false, label }) => {
  const { lang, t } = useLanguage();
  const [listening, setListening] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const supported = isSpeechRecognitionSupported();

  const toggle = () => {
    if (listening) {
      stopRef.current?.();
      setListening(false);
      return;
    }
    setListening(true);
    const stop = listenForDestination({
      lang,
      onTranscript: (text) => {
        onTranscript(text);
        setListening(false);
      },
      onError: (msg) => {
        setListening(false);
        onError?.(msg);
      },
      onEnd: () => setListening(false),
    });
    if (!stop) {
      setListening(false);
    } else {
      stopRef.current = stop;
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={supported ? t.voiceInput : 'Voice recognition unavailable in this browser'}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold transition ${
        large ? 'px-5 py-4 text-lg' : 'px-3.5 py-2.5 text-sm'
      } ${
        listening
          ? 'bg-red-600 text-white hover:bg-red-700 animate-pulse'
          : 'bg-saffron text-white hover:bg-saffron-600'
      }`}
    >
      {listening ? <MicOff className={large ? 'h-6 w-6' : 'h-4 w-4'} /> : <Mic className={large ? 'h-6 w-6' : 'h-4 w-4'} />}
      <span>{listening ? t.listening : label || t.voiceInput}</span>
    </button>
  );
};

export const ReadAloudButton: React.FC<{
  text: string;
  large?: boolean;
  label?: string;
  className?: string;
}> = ({ text, large = false, label, className = '' }) => {
  const { lang, t } = useLanguage();
  const [speaking, setSpeaking] = useState(false);

  const handleClick = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const ok = speakText(text, lang, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold transition ${
        large ? 'px-6 py-4 text-lg' : 'px-3.5 py-2.5 text-sm'
      } ${
        speaking
          ? 'bg-slate-800 text-white hover:bg-slate-900'
          : 'bg-indiaGreen text-white hover:bg-indiaGreen-700'
      } ${className}`}
    >
      {speaking ? (
        <Square className={large ? 'h-6 w-6' : 'h-4 w-4'} />
      ) : (
        <Volume2 className={large ? 'h-6 w-6' : 'h-4 w-4'} />
      )}
      <span>{speaking ? t.elderly.stopAudioBtn : label || t.speakFare}</span>
    </button>
  );
};
