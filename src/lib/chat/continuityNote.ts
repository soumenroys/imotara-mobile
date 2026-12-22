// src/lib/chat/continuityNote.ts
// #267 C (19 Dec 2026 tests): the quiet line under the first reply of a session
// — "This conversation is now part of your Emotion History." — was English in
// every language. It now follows the conversation's language (the same `lang`
// the bubble already gets for the crisis card); unknown ⇒ English.

const NOTE: Record<string, string> = {
  en: "This conversation is now part of your Emotion History.",
  hi: "यह बातचीत अब तुम्हारी भावनाओं के इतिहास का हिस्सा है।",
  bn: "এই কথোপকথন এখন তোমার অনুভূতির ইতিহাসের অংশ।",
  mr: "हे संभाषण आता तुमच्या भावनांच्या इतिहासाचा भाग आहे.",
  ta: "இந்த உரையாடல் இப்போது உங்கள் உணர்வுகளின் வரலாற்றின் ஒரு பகுதி.",
  te: "ఈ సంభాషణ ఇప్పుడు మీ భావోద్వేగ చరిత్రలో భాగం.",
  gu: "આ વાતચીત હવે તમારી લાગણીઓના ઇતિહાસનો ભાગ છે.",
  pa: "ਇਹ ਗੱਲਬਾਤ ਹੁਣ ਤੁਹਾਡੀਆਂ ਭਾਵਨਾਵਾਂ ਦੇ ਇਤਿਹਾਸ ਦਾ ਹਿੱਸਾ ਹੈ।",
  kn: "ಈ ಸಂಭಾಷಣೆ ಈಗ ನಿಮ್ಮ ಭಾವನೆಗಳ ಇತಿಹಾಸದ ಭಾಗವಾಗಿದೆ.",
  ml: "ഈ സംഭാഷണം ഇപ്പോൾ നിങ്ങളുടെ വികാരങ്ങളുടെ ചരിത്രത്തിന്റെ ഭാഗമാണ്.",
  or: "ଏହି କଥାବାର୍ତ୍ତା ଏବେ ତୁମର ଭାବନାର ଇତିହାସର ଅଂଶ।",
  ur: "یہ گفتگو اب آپ کی جذباتی تاریخ کا حصہ ہے۔",
  ar: "أصبحت هذه المحادثة الآن جزءًا من سجل مشاعرك.",
  he: "השיחה הזו היא עכשיו חלק מהיסטוריית הרגשות שלך.",
  ru: "Этот разговор теперь часть вашей истории эмоций.",
  zh: "这段对话现已加入你的情绪记录。",
  ja: "この会話は、あなたの気持ちの記録に加わりました。",
  es: "Esta conversación ya forma parte de tu historial emocional.",
  fr: "Cette conversation fait désormais partie de ton historique des émotions.",
  de: "Dieses Gespräch ist jetzt Teil deines Gefühlsverlaufs.",
  pt: "Esta conversa agora faz parte do seu histórico de emoções.",
  id: "Percakapan ini sekarang menjadi bagian dari riwayat perasaanmu.",
};

export const CONTINUITY_NOTE_LANGS = Object.keys(NOTE);

export function continuityNoteText(lang: string | null | undefined): string {
  const base = (lang ?? "en").toLowerCase().split(/[-_]/)[0];
  return NOTE[base] ?? NOTE.en;
}
