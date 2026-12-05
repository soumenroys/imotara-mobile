// src/lib/growth/shareImotara.ts (app)
// ⛔ Kept identical in WORDS and RULES to the website copy: imotaraapp/src/lib/growth/shareImotara.ts.
//    Only the sharing call differs (the phone's share sheet instead of the browser's).
//
// #196 (owner, 1 Dec 2026 — "1+2, words OK, menu yes, app in the next release"): after a good moment in a
// conversation, ONE quiet line under that reply — "Glad this helped… you can share Imotara with them" — plus a
// permanent "Share Imotara" item in the menu.
//
// When (owner chose ① + ②, whichever comes first):
//   ① the person taps ❤️ on the newest reply;
//   ② the person writes "thank you / that helped" (22 languages) and the reply to it arrives.
// ⛔ Never in a conversation with any crisis signal, never on the first day, never beside another card,
//    at most once every 30 days per device, closable. Replies are untouched — this is UI only.
//
// 🔑 What the friend receives NEVER says the sender uses Imotara and never carries a word of the conversation.
// No "AI" anywhere (owner rule). Counted anonymously: share_shown / share_click / share_menu_click / share_arrival.

import { Share } from "react-native";
import { anyApostrophe } from "../emotion/keywordMaps";

export const SHARE_LINE_KEY = "imotara.shareLine.v1"; // last day the line was shown (device-local YYYY-MM-DD)
export const SHARE_GAP_DAYS = 30;
export const SHARE_URL = "https://www.imotara.com/?from=share";

export type ShareCopy = { line: string; button: string; text: string; copied: string; menu: string };

const EN: ShareCopy = {
  line: "Glad this helped. If someone you know could use a quiet place to talk, you can share Imotara with them.",
  button: "Share Imotara",
  text: "Thought this might help: Imotara — a private, quiet place to talk about how you feel, in 22 languages. Free to try: {url}",
  copied: "Link copied — paste it anywhere.",
  menu: "Share Imotara",
};

export const SHARE_COPY: Record<string, ShareCopy> = {
  en: EN,
  bn: {
    line: "শুনে ভালো লাগল যে এটা কাজে এসেছে। তোমার চেনা কারও যদি কথা বলার একটা শান্ত জায়গা দরকার হয়, তাকে Imotara-র কথা জানাতে পারো।",
    button: "Imotara শেয়ার করো",
    text: "মনে হলো এটা কাজে লাগতে পারে: Imotara — মনের কথা বলার একটা ব্যক্তিগত, শান্ত জায়গা, ২২টি ভাষায়। বিনামূল্যে ব্যবহার করে দেখো: {url}",
    copied: "লিংক কপি হয়েছে — যেকোনো জায়গায় পেস্ট করো।",
    menu: "Imotara শেয়ার করো",
  },
  hi: {
    line: "अच्छा लगा कि इससे मदद मिली। अगर आपके किसी जानने वाले को बात करने के लिए एक शांत जगह चाहिए, तो आप उनके साथ Imotara शेयर कर सकते हैं।",
    button: "Imotara शेयर करें",
    text: "लगा कि यह काम आ सकता है: Imotara — मन की बात कहने की एक निजी, शांत जगह, 22 भाषाओं में। मुफ़्त में आज़माएँ: {url}",
    copied: "लिंक कॉपी हो गया — कहीं भी पेस्ट करें।",
    menu: "Imotara शेयर करें",
  },
  mr: {
    line: "हे उपयोगी ठरलं याचा आनंद वाटला. तुमच्या ओळखीतल्या कोणाला बोलण्यासाठी शांत जागा हवी असेल, तर तुम्ही त्यांच्यासोबत Imotara शेअर करू शकता.",
    button: "Imotara शेअर करा",
    text: "हे उपयोगी पडेल असं वाटलं: Imotara — मनातलं बोलण्यासाठी एक खाजगी, शांत जागा, 22 भाषांमध्ये. मोफत वापरून पाहा: {url}",
    copied: "लिंक कॉपी झाली — कुठेही पेस्ट करा.",
    menu: "Imotara शेअर करा",
  },
  ta: {
    line: "இது உதவியதில் மகிழ்ச்சி. உங்களுக்குத் தெரிந்த ஒருவருக்கு மனம் விட்டுப் பேச ஒரு அமைதியான இடம் தேவைப்பட்டால், அவர்களுடன் Imotara-வைப் பகிரலாம்.",
    button: "Imotara-வைப் பகிர்",
    text: "இது உதவலாம் என்று தோன்றியது: Imotara — உணர்வுகளைப் பற்றிப் பேச ஒரு தனிப்பட்ட, அமைதியான இடம், 22 மொழிகளில். இலவசமாக முயற்சிக்கவும்: {url}",
    copied: "இணைப்பு நகலெடுக்கப்பட்டது — எங்கு வேண்டுமானாலும் ஒட்டலாம்.",
    menu: "Imotara-வைப் பகிர்",
  },
  te: {
    line: "ఇది ఉపయోగపడినందుకు సంతోషం. మీకు తెలిసిన ఎవరికైనా మాట్లాడుకోవడానికి ఒక ప్రశాంతమైన చోటు అవసరమైతే, వారితో Imotara ని పంచుకోవచ్చు.",
    button: "Imotara ని పంచుకోండి",
    text: "ఇది ఉపయోగపడవచ్చని అనిపించింది: Imotara — మనసులోని మాటలు చెప్పుకోవడానికి ఒక వ్యక్తిగత, ప్రశాంతమైన చోటు, 22 భాషల్లో. ఉచితంగా ప్రయత్నించండి: {url}",
    copied: "లింక్ కాపీ అయింది — ఎక్కడైనా పేస్ట్ చేయండి.",
    menu: "Imotara ని పంచుకోండి",
  },
  gu: {
    line: "આ મદદરૂપ થયું એનો આનંદ છે. તમારા ઓળખીતા કોઈને વાત કરવા માટે શાંત જગ્યા જોઈતી હોય, તો તમે તેમની સાથે Imotara શેર કરી શકો છો.",
    button: "Imotara શેર કરો",
    text: "લાગ્યું કે આ કામ આવી શકે: Imotara — મનની વાત કહેવા માટે એક ખાનગી, શાંત જગ્યા, 22 ભાષાઓમાં. મફતમાં અજમાવી જુઓ: {url}",
    copied: "લિંક કૉપિ થઈ ગઈ — ગમે ત્યાં પેસ્ટ કરો.",
    menu: "Imotara શેર કરો",
  },
  kn: {
    line: "ಇದು ಸಹಾಯವಾಯಿತು ಎಂಬುದಕ್ಕೆ ಸಂತೋಷ. ನಿಮಗೆ ಗೊತ್ತಿರುವ ಯಾರಿಗಾದರೂ ಮಾತನಾಡಲು ಒಂದು ಶಾಂತವಾದ ಜಾಗ ಬೇಕಿದ್ದರೆ, ಅವರೊಂದಿಗೆ Imotara ಹಂಚಿಕೊಳ್ಳಬಹುದು.",
    button: "Imotara ಹಂಚಿಕೊಳ್ಳಿ",
    text: "ಇದು ಉಪಯೋಗವಾಗಬಹುದು ಎನಿಸಿತು: Imotara — ಮನಸ್ಸಿನ ಮಾತು ಹೇಳಲು ಒಂದು ಖಾಸಗಿ, ಶಾಂತವಾದ ಜಾಗ, 22 ಭಾಷೆಗಳಲ್ಲಿ. ಉಚಿತವಾಗಿ ಪ್ರಯತ್ನಿಸಿ: {url}",
    copied: "ಲಿಂಕ್ ನಕಲಾಗಿದೆ — ಎಲ್ಲಿ ಬೇಕಾದರೂ ಅಂಟಿಸಿ.",
    menu: "Imotara ಹಂಚಿಕೊಳ್ಳಿ",
  },
  ml: {
    line: "ഇത് സഹായിച്ചതിൽ സന്തോഷം. നിങ്ങൾക്കറിയാവുന്ന ആർക്കെങ്കിലും സംസാരിക്കാൻ ശാന്തമായ ഒരിടം വേണമെങ്കിൽ, അവരുമായി Imotara പങ്കിടാം.",
    button: "Imotara പങ്കിടുക",
    text: "ഇത് സഹായിച്ചേക്കും എന്ന് തോന്നി: Imotara — മനസ്സിലുള്ളത് പറയാൻ സ്വകാര്യവും ശാന്തവുമായ ഒരിടം, 22 ഭാഷകളിൽ. സൗജന്യമായി പരീക്ഷിക്കാം: {url}",
    copied: "ലിങ്ക് പകർത്തി — എവിടെയും ഒട്ടിക്കാം.",
    menu: "Imotara പങ്കിടുക",
  },
  pa: {
    line: "ਚੰਗਾ ਲੱਗਾ ਕਿ ਇਸ ਨਾਲ ਮਦਦ ਮਿਲੀ। ਜੇ ਤੁਹਾਡੇ ਕਿਸੇ ਜਾਣਕਾਰ ਨੂੰ ਗੱਲ ਕਰਨ ਲਈ ਇੱਕ ਸ਼ਾਂਤ ਥਾਂ ਚਾਹੀਦੀ ਹੈ, ਤਾਂ ਤੁਸੀਂ ਉਨ੍ਹਾਂ ਨਾਲ Imotara ਸਾਂਝਾ ਕਰ ਸਕਦੇ ਹੋ।",
    button: "Imotara ਸਾਂਝਾ ਕਰੋ",
    text: "ਲੱਗਾ ਕਿ ਇਹ ਕੰਮ ਆ ਸਕਦਾ ਹੈ: Imotara — ਮਨ ਦੀ ਗੱਲ ਕਹਿਣ ਲਈ ਇੱਕ ਨਿੱਜੀ, ਸ਼ਾਂਤ ਥਾਂ, 22 ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ। ਮੁਫ਼ਤ ਵਰਤ ਕੇ ਦੇਖੋ: {url}",
    copied: "ਲਿੰਕ ਕਾਪੀ ਹੋ ਗਿਆ — ਕਿਤੇ ਵੀ ਪੇਸਟ ਕਰੋ।",
    menu: "Imotara ਸਾਂਝਾ ਕਰੋ",
  },
  or: {
    line: "ଏହା ସାହାଯ୍ୟ କଲା ବୋଲି ଖୁସି ଲାଗିଲା। ଆପଣଙ୍କ ଜଣାଶୁଣା କାହାକୁ କଥା ହେବା ପାଇଁ ଗୋଟିଏ ଶାନ୍ତ ସ୍ଥାନ ଦରକାର ହେଲେ, ତାଙ୍କ ସହ Imotara ସେୟାର କରିପାରିବେ।",
    button: "Imotara ସେୟାର କରନ୍ତୁ",
    text: "ଏହା କାମରେ ଆସିପାରେ ବୋଲି ଲାଗିଲା: Imotara — ମନ କଥା କହିବା ପାଇଁ ଗୋଟିଏ ବ୍ୟକ୍ତିଗତ, ଶାନ୍ତ ସ୍ଥାନ, 22ଟି ଭାଷାରେ। ମାଗଣାରେ ବ୍ୟବହାର କରି ଦେଖନ୍ତୁ: {url}",
    copied: "ଲିଙ୍କ କପି ହେଲା — ଯେକୌଣସି ସ୍ଥାନରେ ପେଷ୍ଟ କରନ୍ତୁ।",
    menu: "Imotara ସେୟାର କରନ୍ତୁ",
  },
  ur: {
    line: "اچھا لگا کہ اس سے مدد ملی۔ اگر آپ کے کسی جاننے والے کو بات کرنے کے لیے ایک پُرسکون جگہ چاہیے، تو آپ ان کے ساتھ Imotara شیئر کر سکتے ہیں۔",
    button: "Imotara شیئر کریں",
    text: "لگا کہ یہ کام آ سکتا ہے: Imotara — دل کی بات کہنے کی ایک نجی، پُرسکون جگہ، 22 زبانوں میں۔ مفت آزمائیں: {url}",
    copied: "لنک کاپی ہو گیا — کہیں بھی پیسٹ کریں۔",
    menu: "Imotara شیئر کریں",
  },
  ar: {
    line: "يسعدني أن هذا ساعدك. إذا كان أحد تعرفه يحتاج إلى مكان هادئ للحديث، يمكنك أن تشاركه Imotara.",
    button: "شارك Imotara",
    text: "ظننت أن هذا قد يفيد: Imotara — مكان خاص وهادئ للحديث عمّا تشعر به، بـ22 لغة. جرّبه مجانًا: {url}",
    copied: "تم نسخ الرابط — الصقه في أي مكان.",
    menu: "شارك Imotara",
  },
  he: {
    line: "טוב לשמוע שזה עזר. אם למישהו מהסביבה שלך חסר מקום שקט לדבר, אפשר לשתף איתו את Imotara.",
    button: "שיתוף Imotara",
    text: "חשבתי שזה יכול לעזור: Imotara — מקום פרטי ושקט לדבר על מה שמרגישים, ב־22 שפות. אפשר לנסות בחינם: {url}",
    copied: "הקישור הועתק — אפשר להדביק בכל מקום.",
    menu: "שיתוף Imotara",
  },
  ru: {
    line: "Хорошо, что это помогло. Если кому-то из ваших знакомых нужно спокойное место, чтобы поговорить, вы можете поделиться с ним Imotara.",
    button: "Поделиться Imotara",
    text: "Возможно, это поможет: Imotara — личное, спокойное место, чтобы поговорить о своих чувствах, на 22 языках. Попробовать бесплатно: {url}",
    copied: "Ссылка скопирована — вставьте её куда угодно.",
    menu: "Поделиться Imotara",
  },
  zh: {
    line: "很高兴这对你有帮助。如果你认识的人也需要一个安静的地方倾诉，可以把 Imotara 分享给他们。",
    button: "分享 Imotara",
    text: "觉得这个可能有帮助：Imotara——一个私密、安静的地方，可以聊聊自己的感受，支持 22 种语言。免费试用：{url}",
    copied: "链接已复制——可以粘贴到任何地方。",
    menu: "分享 Imotara",
  },
  ja: {
    line: "お役に立てたならうれしいです。話せる静かな場所を必要としている知り合いがいたら、Imotara をシェアできます。",
    button: "Imotara をシェア",
    text: "役に立つかもと思って：Imotara — 気持ちを話せる、プライベートで静かな場所。22の言語に対応。無料で試せます：{url}",
    copied: "リンクをコピーしました。どこにでも貼り付けられます。",
    menu: "Imotara をシェア",
  },
  es: {
    line: "Me alegra que te haya ayudado. Si alguien que conoces necesita un lugar tranquilo para hablar, puedes compartirle Imotara.",
    button: "Compartir Imotara",
    text: "Pensé que esto podría ayudar: Imotara, un lugar privado y tranquilo para hablar de cómo te sientes, en 22 idiomas. Pruébalo gratis: {url}",
    copied: "Enlace copiado: pégalo donde quieras.",
    menu: "Compartir Imotara",
  },
  fr: {
    line: "Tant mieux si ça t'a aidé. Si quelqu'un que tu connais a besoin d'un endroit calme pour parler, tu peux lui partager Imotara.",
    button: "Partager Imotara",
    text: "J'ai pensé que ça pourrait aider : Imotara, un endroit privé et calme pour parler de ce que l'on ressent, en 22 langues. Essai gratuit : {url}",
    copied: "Lien copié — colle-le où tu veux.",
    menu: "Partager Imotara",
  },
  de: {
    line: "Schön, dass es geholfen hat. Wenn jemand, den du kennst, einen ruhigen Ort zum Reden braucht, kannst du Imotara mit ihm teilen.",
    button: "Imotara teilen",
    text: "Dachte, das könnte helfen: Imotara – ein privater, ruhiger Ort, um darüber zu sprechen, wie es einem geht, in 22 Sprachen. Kostenlos ausprobieren: {url}",
    copied: "Link kopiert – füge ihn überall ein.",
    menu: "Imotara teilen",
  },
  pt: {
    line: "Que bom que ajudou. Se alguém que você conhece precisa de um lugar tranquilo para conversar, você pode compartilhar o Imotara.",
    button: "Compartilhar Imotara",
    text: "Achei que isso poderia ajudar: Imotara, um lugar privado e tranquilo para falar sobre como você se sente, em 22 idiomas. Experimente grátis: {url}",
    copied: "Link copiado — cole onde quiser.",
    menu: "Compartilhar Imotara",
  },
  id: {
    line: "Senang ini membantu. Kalau ada orang yang kamu kenal butuh tempat tenang untuk bercerita, kamu bisa membagikan Imotara kepadanya.",
    button: "Bagikan Imotara",
    text: "Kupikir ini bisa membantu: Imotara — tempat pribadi dan tenang untuk bercerita tentang perasaan, dalam 22 bahasa. Coba gratis: {url}",
    copied: "Tautan disalin — tempel di mana saja.",
    menu: "Bagikan Imotara",
  },
};

const RTL = new Set(["ar", "he", "ur"]);

export function shareCopy(lang: string | null | undefined): ShareCopy & { lang: string; dir: "ltr" | "rtl" } {
  const code = String(lang ?? "en").toLowerCase().split(/[-_]/)[0];
  const l = SHARE_COPY[code] ? code : "en";
  return { ...SHARE_COPY[l], lang: l, dir: RTL.has(l) ? "rtl" : "ltr" };
}

/** The message the friend receives — the link filled in. */
export function shareMessage(lang: string | null | undefined): string {
  return shareCopy(lang).text.replace("{url}", SHARE_URL);
}

// ── ② "thank you / that helped", 22 languages ─────────────────────────────────
// A plain thanks. ⛔ "no thanks / no thank you" is a refusal, not thanks. ⛔ Not "ty": romanized Russian ты = "you".
const LATIN = String.raw`\b(?:thank\s*(?:you|u|ya)|thanks|thanx|thx|tysm|that\s+(?:really\s+)?helped|this\s+(?:really\s+)?helped|(?:it|you)\s+(?:really\s+)?helped(?:\s+me)?|appreciate\s+(?:it|you|this|that)|dhan+(?:y|n)a?vaa?d|dhonn?obad|shukriya|shukria|nandri|nanni|aabhar|gracias|merci|danke|obrigad[oa]|valeu|terima\s*kasih|makasih|spasibo)\b`;
const SCRIPTS = [
  "ধন্যবাদ", "धन्यवाद", "शुक्रिया", "आभार", "நன்றி", "ధన్యవాదాలు", "ధన్యవాదం", "આભાર", "ધન્યવાદ", "ಧನ್ಯವಾದ",
  "നന്ദി", "ਧੰਨਵਾਦ", "ਸ਼ੁਕਰੀਆ", "ଧନ୍ୟବାଦ", "شکریہ", "شكرا", "شكراً", "תודה", "спасибо", "благодарю",
  "谢谢", "多谢", "感谢", "謝謝", "ありがとう", "感謝",
].join("|");
const THANKS_RE = anyApostrophe(new RegExp(`${LATIN}|${SCRIPTS}`, "i"));
const REFUSAL_RE = /\bno\s*,?\s*thank(?:s|\s*you)\b|\bnein\s*,?\s*danke\b|\bnon\s*,?\s*merci\b|\bno\s*,?\s*gracias\b/i;

export function isThanks(text: string | null | undefined): boolean {
  const t = String(text ?? "").normalize("NFC");
  if (!t.trim() || REFUSAL_RE.test(t)) return false;
  return THANKS_RE.test(t);
}

// ── when ──────────────────────────────────────────────────────────────────────
function dayNumber(day: string): number {
  return Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
}

/** ⛔ crisis · ⛔ first day · ⛔ beside another card · at most once every 30 days. */
export function shouldOfferShare(a: {
  lastShownDay: string | null;
  firstDay: string | null;
  today: string;
  crisisInThread: boolean;
  otherCardShowing: boolean;
}): boolean {
  if (a.crisisInThread || a.otherCardShowing) return false;
  if (!a.firstDay || a.firstDay === a.today) return false; // first day, or we cannot tell ⇒ no
  if (a.lastShownDay && dayNumber(a.today) - dayNumber(a.lastShownDay) < SHARE_GAP_DAYS) return false;
  return true;
}

/** Open the phone's share sheet. Returns what happened (never throws). */
export async function shareImotara(lang: string | null | undefined): Promise<"shared" | "cancelled" | "failed"> {
  try {
    const r = await Share.share({ message: shareMessage(lang) });
    return r.action === Share.dismissedAction ? "cancelled" : "shared";
  } catch {
    return "failed";
  }
}
