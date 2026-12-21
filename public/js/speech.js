const LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking() {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakCard(card, lang = 'en', onEnd) {
  if (!isSpeechSupported()) {
    if (onEnd) onEnd('Voice readout is not supported in this browser.');
    return false;
  }
  stopSpeaking();
  const text = [
    card.what,
    card.where_duration,
    ...(Array.isArray(card.actions) ? card.actions : []),
    card.help_next,
  ]
    .filter(Boolean)
    .join('. ');

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LOCALE_MAP[lang] || 'en-IN';
  utterance.rate = 0.96;
  utterance.onend = () => { if (onEnd) onEnd(null); };
  utterance.onerror = () => { if (onEnd) onEnd(null); };
  window.speechSynthesis.speak(utterance);
  return true;
}
