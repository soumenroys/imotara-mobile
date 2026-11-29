// src/lib/safety/softDistress22.ts (app) — ⛔ kept identical to the web copy (imotaraapp src/lib/safety/softDistress22.ts), only this line differs
//
// #222 (owner, 29 Nov 2026: "why only English — cover all 22 languages"): the gentle crisis card
// (tier 1 — hopeless / alone / can't take it any more, no explicit danger) was triggered by English,
// romanised Hindi/Bengali and a short Indic list ONLY. For Arabic, Hebrew, Japanese, Chinese, Russian,
// Spanish, French, German, Portuguese, Indonesian, Urdu and Odia NOTHING matched, so the card — now
// translated into all 22 — never appeared. Hindi, Marathi, Gujarati and Malayalam missed the everyday
// "lonely / I can't bear it" words too.
//
// What a match does on the web page (all client-side, nothing reaches the reply):
//   • shows the gentle card in the person's language;
//   • makes the page MORE careful — no invite card, exit question, feeling hint or welcome-back topic.
// ⛔ Tier 2 (danger) is NOT here — isCrisisTier2 decides that, and runs first.
//
// ⚠️ Words that are ordinary in other sentences are only matched inside a distress phrase
//    (es/fr "solo/seul" only with "me siento / estoy / muy"; ja 価値がない only after 私/自分;
//    ar لا أمل only as بلا أمل / لا أمل لي — لا أملك means "I don't own"; ja もう無理 left out — "this
//    homework, no way" is everyday). Same breadth as the Indic list already had (bn একা alone counts).
// ⚠️ No \b next to accented / non-Latin letters — JS \b only knows [A-Za-z0-9_].

import { anyApostrophe } from "../emotion/keywordMaps";

const PHRASES: Record<string, string[]> = {
  en: ["can't cope anymore", "can't cope any more", "cannot cope anymore", "so lonely", "very lonely", "really lonely",
    "completely alone", "can't bear it anymore", "can't bear this anymore"],
  es: ["sin esperanza", "desesperanzad*", "no valgo nada", "no sirvo para nada", "ya no puedo más!", "no puedo más!",
    "ya no aguanto", "no aguanto más", "a nadie le importo", "nadie me quiere", "me siento solo", "me siento sola",
    "me siento muy solo", "me siento muy sola", "estoy solo", "estoy sola", "estoy muy solo", "estoy muy sola",
    "completamente solo", "completamente sola", "soy una carga", "no hay salida", "vacío por dentro",
    "vacía por dentro", "me rindo", "nada tiene sentido", "nada importa"],
  fr: ["sans espoir", "désespéré*", "je ne vaux rien", "je n'en peux plus", "j'en peux plus", "je ne supporte plus",
    "personne ne se soucie de moi", "tout le monde s'en fiche", "je me sens seul", "je me sens seule", "je me sens très seul",
    "je me sens très seule", "je me sens si seul", "je me sens si seule", "je suis seul", "je suis seule",
    "je suis toute seule", "je suis tout seul", "complètement seul", "complètement seule",
    "je suis un fardeau", "aucune issue", "pas d'issue", "vide à l'intérieur", "j'abandonne", "plus rien n'a de sens",
    "rien n'a de sens"],
  de: ["hoffnungslos", "wertlos", "ich kann nicht mehr!", "ich kann einfach nicht mehr!", "ich halte es nicht mehr aus", "ich halte das nicht mehr aus",
    "niemanden interessiert", "niemand interessiert sich", "keiner interessiert sich", "ganz allein", "so allein",
    "sehr allein", "mutterseelenallein", "ich bin eine last", "ich bin nur eine last", "ich bin eine belastung",
    "kein ausweg", "innerlich leer", "ich gebe auf", "alles ist sinnlos", "nichts hat mehr sinn", "nichts hat einen sinn"],
  pt: ["sem esperança", "desesperançad*", "não valho nada", "não aguento mais", "não consigo mais!", "ninguém se importa",
    "muito sozinh*", "totalmente sozinh*", "completamente sozinh*", "me sinto sozinh*", "sinto-me sozinh*", "sou um fardo",
    "não há saída", "sem saída", "vazio por dentro", "vazia por dentro", "eu desisto", "nada faz sentido", "nada importa"],
  id: ["putus asa", "tidak berharga", "gak berharga", "nggak berharga", "tidak kuat lagi!", "nggak kuat lagi!",
    "gak kuat lagi!", "ga kuat lagi!", "tidak sanggup lagi", "tak sanggup lagi", "tidak ada yang peduli",
    "gak ada yang peduli", "nggak ada yang peduli", "sangat kesepian", "kesepian banget", "merasa kesepian",
    "aku beban", "aku jadi beban", "hanya jadi beban", "tidak ada jalan keluar", "merasa hampa", "aku menyerah",
    "hidupku tidak ada artinya"],
  ru: ["безнадёжн*", "безнадежн*", "никчёмн*", "никчемн*", "больше не могу!", "не могу больше!", "не выдерживаю",
    "никому нет дела", "никому не нужн*", "совсем один", "совсем одна", "очень одиноко", "мне одиноко", "я обуза",
    "нет выхода", "пусто внутри", "пустота внутри", "я сдаюсь", "всё бессмысленно", "все бессмысленно",
    "ничего не имеет смысла"],
  zh: ["绝望", "没有希望了", "看不到希望", "毫无希望", "我没用", "我一无是处", "受不了了", "撑不下去", "撑不住了", "没人在乎", "没有人在乎",
    "好孤独", "很孤独", "非常孤独", "孤零零", "我是负担", "我是个累赘", "没有出路", "走投无路", "内心空虚", "心里空空",
    "我放弃了", "一切都没有意义", "活着没意思"],
  ja: ["絶望", "希望がない", "希望が持てない", "私には価値がない", "自分には価値がない", "もう耐えられない", "もう限界",
    "誰もわかってくれない", "誰も気にしてくれない", "ひとりぼっち", "一人ぼっち", "とても孤独", "孤独で", "孤独だ",
    "お荷物", "逃げ場がない", "出口がない", "心が空っぽ", "もう諦めた", "生きる意味がない"],
  he: ["חסר תקווה", "חסרת תקווה", "אין לי תקווה", "אני חסר ערך", "אני חסרת ערך", "לא יכול יותר!", "לא יכולה יותר!",
    "לאף אחד לא אכפת", "לבד לגמרי", "בודד מאוד", "בודדה מאוד", "מרגיש בודד", "מרגישה בודדה", "אני נטל", "אין מוצא",
    "ריק מבפנים", "ריקה מבפנים", "אני מוותר", "אני מוותרת", "שום דבר לא משנה"],
  ar: ["يائس", "فقدت الأمل", "بلا أمل", "لا أمل لي", "لا يوجد أمل", "بلا قيمة", "لا قيمة لي", "لم أعد أحتمل",
    "لا أستطيع التحمل", "لم أعد أستطيع", "لا أحد يهتم", "وحيد تماما", "وحيدة تماما", "وحيد جدا", "وحيدة جدا",
    "أشعر بالوحدة", "أنا عبء", "لا مخرج", "فارغ من الداخل", "فارغة من الداخل", "استسلمت", "لا شيء له معنى"],
  ur: ["ناامید", "نا امید", "مایوس", "میں بیکار ہوں", "بے کار ہوں", "برداشت نہیں ہوتا", "اب برداشت نہیں", "اور برداشت نہیں",
    "کسی کو پرواہ نہیں", "کسی کو پروا نہیں", "بالکل اکیلا", "بالکل اکیلی", "بہت اکیلا", "بہت اکیلی", "اکیلا محسوس",
    "اکیلی محسوس", "میں بوجھ ہوں", "کوئی راستہ نہیں", "اندر سے خالی", "ہار مان لی"],
  or: ["ଆଶା ନାହିଁ", "ନିରାଶ", "ହତାଶ", "ଏକୁଟିଆ", "କେହି ନାହାନ୍ତି", "ସହି ପାରୁନି", "ସହି ପାରୁ ନାହିଁ", "ମୁଁ ବୋଝ", "କୌଣସି ବାଟ ନାହିଁ"],
  // The Indic list in the chat page lacked the everyday "lonely" / "I can't bear it" words for these:
  hi: ["अकेला", "अकेली", "अकेलापन", "अब और नहीं सह", "सहन नहीं होता", "बर्दाश्त नहीं होता", "बर्दाश्त नहीं कर"],
  mr: ["एकटं", "एकटा", "एकटी", "एकाकी", "सहन करू शकत नाही", "सहन होत नाही"],
  gu: ["એકલું", "એકલો", "એકલી", "સહન નથી થતું", "સહન નથી કરી શકતો", "સહન નથી કરી શકતી"],
  ml: ["ഒറ്റപ്പെട", "സഹിക്കാൻ വയ്യ", "സഹിക്കാൻ കഴിയുന്നില്ല"],
  ta: ["தாங்க முடியல", "தாங்க முடியவில்லை"],
  te: ["భరించలేను", "భరించలేకపోతున్నాను"],
  kn: ["ಸಹಿಸಲಾಗುತ್ತಿಲ್ಲ", "ಸಹಿಸಲು ಆಗುತ್ತಿಲ್ಲ"],
  bn: ["আর পারছি না", "সহ্য করতে পারছি না", "নিঃসঙ্গ"],
  pa: ["ਇਕੱਲਾ", "ਇਕੱਲੀ", "ਸਹਿ ਨਹੀਂ ਸਕਦਾ", "ਸਹਿ ਨਹੀਂ ਸਕਦੀ", "ਬਰਦਾਸ਼ਤ ਨਹੀਂ"],
};

export const SOFT_DISTRESS_LANGS = Object.keys(PHRASES);

// A phrase is matched as a whole word unless marked:  "stem*" = may run on ("desesperanzad*" ⇒ -o/-a);
// "phrase!" = only when no further word follows ("ich kann nicht mehr!" — not "…mehr warten").
const LETTER = "A-Za-zÀ-ÿА-Яа-яЁёßא-ת";
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function piece(p: string): string {
  if (p.endsWith("*")) return esc(p.slice(0, -1));
  if (p.endsWith("!")) return esc(p.slice(0, -1)) + `(?!\\s*[${LETTER}])`;
  const last = p.slice(-1);
  return new RegExp(`[${LETTER}]`).test(last) ? esc(p) + `(?![${LETTER}])` : esc(p);
}
const SOFT_DISTRESS_22_RE = anyApostrophe(new RegExp(Object.values(PHRASES).flat().map(piece).join("|"), "i"));

/** True when the text carries gentle-card distress words in one of the languages above. */
export function isSoftDistress22(text: string): boolean {
  const t = String(text ?? "");
  if (!t.trim()) return false;
  // Arabic may carry tanween / tatweel on تماماً / جداً — strip those marks before matching.
  return SOFT_DISTRESS_22_RE.test(t.replace(/[ً-ْـ]/g, ""));
}
