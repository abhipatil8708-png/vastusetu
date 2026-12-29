import type { Language, Landmark } from '../types';
import { SHIVAMOGGA_LANDMARKS } from '../data/locations';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as Record<string, unknown>;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window;
}

export function speakText(text: string, lang: Language, onEnd?: () => void): boolean {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    utterance.rate = lang === 'kn' ? 0.9 : 0.95;
    utterance.pitch = 1;
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function listenForDestination(params: {
  lang: Language;
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
}): (() => void) | null {
  if (!isSpeechRecognitionSupported()) {
    params.onError(
      params.lang === 'kn'
        ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಬಟನ್‌ಗಳನ್ನು ಬಳಸಿ.'
        : 'Voice recognition is not supported in this browser. Use the quick destination buttons or type instead.'
    );
    return null;
  }

  const win = window as unknown as Record<string, new () => SpeechRecognitionLike>;
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  const recognition = new Ctor();
  recognition.lang = params.lang === 'kn' ? 'kn-IN' : 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
    if (transcript) {
      params.onTranscript(transcript);
    }
  };
  recognition.onerror = (ev) => {
    params.onError(
      params.lang === 'kn'
        ? `ಧ್ವನಿ ದೋಷ: ${ev.error}. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`
        : `Voice input issue (${ev.error}). Please try again or tap a destination.`
    );
  };
  recognition.onend = () => {
    params.onEnd?.();
  };

  try {
    recognition.start();
    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore stop errors
      }
    };
  } catch {
    params.onError('Could not start microphone. Check browser microphone permissions.');
    return null;
  }
}

export function matchLandmarkFromQuery(query: string): Landmark | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  const exact = SHIVAMOGGA_LANDMARKS.find(
    (l) =>
      l.nameEn.toLowerCase() === q ||
      l.nameKn.toLowerCase() === q ||
      l.aliases.some((a) => a.toLowerCase() === q)
  );
  if (exact) return exact;

  const partial = SHIVAMOGGA_LANDMARKS.find(
    (l) =>
      q.includes(l.nameEn.toLowerCase()) ||
      l.nameEn.toLowerCase().includes(q) ||
      l.nameKn.toLowerCase().includes(q) ||
      q.includes(l.nameKn.toLowerCase()) ||
      l.area.toLowerCase().includes(q) ||
      l.aliases.some((a) => q.includes(a.toLowerCase()) || a.toLowerCase().includes(q))
  );
  return partial || null;
}
