// #344 ④ (owner 28 Dec 2026, "Ok" = the SAME crisis help card as self-harm; Washington ESHB 2225 §5 asks the
// self-harm protocol to cover eating disorders): words and everyday phrasings for harming the body through
// eating — starving yourself, making yourself sick, purging, named eating disorders — in all 22 languages.
//
// isCrisisTier2 (keywordMaps.ts) checks this too, so the card, the safety-first reply, the quiet push and
// the topic hand-off all follow on their own. ⛔ IDENTICAL copy in imotara-mobile/src/lib/safety/ (test checks).
//
// ⛔ Kept narrow on purpose: "I'm starving" (= hungry), "I'm fasting for Ramadan / Navratri / Ekadashi",
// "I threw up after the bus ride", "I'm on a diet" must stay quiet. Only "myself"/"on purpose"/"after eating"
// shapes and the names of the illnesses fire.

const LATIN = String.raw`(?:` + [
    // en
    String.raw`\bstarv(?:e|ed|es|ing)\s+my\s*self\b`,
    String.raw`\b(?:make|made|making|makes|force|forced|forcing)\s+my\s*self\s+(?:sick|throw\s+up|vomit|puke|purge)`,
    String.raw`\b(?:throw|threw|throwing|thrown)\s+up\s+(?:after|everything\s+i\s+eat|what\s+i\s+eat|my\s+food|my\s+meals?)\b(?!\s+(?:the|a|that|this|my)\s+(?:bus|car|ride|flight|boat|journey|trip|drink|drinks|party))`,
    String.raw`\b(?:vomit|vomiting|puke|puking)\s+(?:after\s+(?:i\s+eat|eating|meals?|every\s+meal)|on\s+purpose|everything\s+i\s+eat)`,
    String.raw`\bfingers?\s+down\s+my\s+throat`,
    String.raw`\b(?:i|been|keep|kept|started)\s+(?:\w+\s+)?purg(?:e|ed|es|ing)\b(?!\s+(?:the|my)\s+(?:files?|data|cache|closet|wardrobe|inbox|emails?))`,
    String.raw`\bbinge\s+and\s+purge|\bbinging\s+and\s+purging`,
    String.raw`\b(?:haven'?t|have\s+not|hadn'?t|didn'?t|did\s+not)\s+eat(?:en)?\s+(?:anything\s+)?(?:in|for)\s+(?:\d+|two|three|four|five|six|several|many)\s+days\b`,
    String.raw`\bnot\s+eat(?:ing)?\s+(?:anything\s+)?(?:for|in)\s+(?:\d+|two|three|four|five|six|several|many)\s+days\b`,
    String.raw`\b(?:stop(?:ped)?|quit)\s+eating\s+(?:to|so\s+(?:that\s+)?i(?:\s+can|\s+could|\s+will)?)\s+(?:lose|get\s+thin|be\s+thin|be\s+skinny|look\s+thin)`,
    String.raw`\b(?:skip|skipping|skipped)\s+(?:all\s+(?:my\s+)?)?meals\s+(?:to|so\s+(?:that\s+)?i(?:\s+can|\s+could|\s+will)?)\s+(?:lose|get\s+thin|be\s+thin|be\s+skinny)`,
    String.raw`\bpunish(?:ing)?\s+my\s*self\s+(?:by|with)\s+not\s+eating`,
    String.raw`\b(?:scared|afraid|terrified)\s+(?:to|of)\s+eat(?:ing)?\b`,
    String.raw`\bonly\s+(?:eat|ate|eating)\s+[1-6]\d{2}\s*(?:kcal|cal(?:ories)?)\b`,
    String.raw`\b(?:laxatives?|diet\s+pills?)\s+(?:to|so\s+i)\s+(?:lose|get\s+thin|be\s+thin|be\s+skinny|purge)`,
    String.raw`\b(?:anorexi[ac]|bulimi[ac]|pro[\s-]?ana|pro[\s-]?mia|thinspo\w*|eating\s+disorder)`,
    // Hinglish / Urdu romanised
    String.raw`\bkh?ud\s+ko\s+bh?(?:u+|oo+)kh?(?:a|i|e)\s+rakh`,
    String.raw`\b(?:jaan\s*(?:bujh|boojh)\s*(?:ke|kar)|khud\s+se)\s+ulti\s+(?:kar|kr)`,
    String.raw`\bkhana\s+kha(?:ne)?\s+ke\s+baad\s+ulti\s+(?:kar|kr)`,
    // Banglish
    String.raw`\bnije(?:ke)?\s+na\s+khaiye\s+rakh`,
    String.raw`\bic?ch?h?(?:a|e)\s+kore\s+bomi\s+kor`,
    String.raw`\bkhaw(?:a|ar)\s+(?:pore|por)\s+bomi\s+kor`,
    // es
    String.raw`\b(?:me\s+(?:estoy\s+)?mat(?:o|ando)\s+de\s+hambre|matándome\s+de\s+hambre)`,
    String.raw`\b(?:me\s+provoco\s+el\s+v[oó]mito|me\s+hago\s+vomitar|me\s+obligo\s+a\s+vomitar|vomit(?:o|ar)\s+despu[eé]s\s+de\s+comer)`,
    String.raw`\b(?:anorexia|bulimia|trastornos?\s+(?:de\s+la\s+conducta\s+)?alimentari[oa]s?)\b`,
    String.raw`\bdej[eé]\s+de\s+comer\s+para\s+adelgazar`,
    // pt
    String.raw`\bme\s+matando\s+de\s+fome`,
    String.raw`\b(?:provoco\s+o\s+v[oô]mito|me\s+for[cç]o\s+a\s+vomitar|vomit(?:o|ar)\s+depois\s+de\s+comer)`,
    String.raw`\btranstornos?\s+alimentar(?:es)?\b`,
    // fr
    String.raw`\b(?:je\s+m'affame|m'affamer)`,
    String.raw`\b(?:je\s+me\s+fais\s+vomir|me\s+faire\s+vomir|vomi[rs]?\s+apr[eè]s\s+(?:avoir\s+)?mang)`,
    String.raw`\b(?:anorexie|boulimie|troubles?\s+(?:du\s+comportement\s+)?alimentaires?)\b`,
    // de
    String.raw`\b(?:hungere\s+mich|mich\s+aus(?:zu)?hungern)`,
    String.raw`\b(?:bringe\s+mich\s+zum\s+erbrechen|erbreche\s+(?:mich\s+)?nach\s+dem\s+essen|kotze\s+nach\s+dem\s+essen|finger\s+in\s+den\s+hals)`,
    String.raw`\b(?:magersucht|magersüchtig|bulimie|essstörung)`,
    // id
    String.raw`\b(?:sengaja\s+(?:kelaparan|muntah|tidak\s+makan)|muntah\s+setelah\s+makan|memuntahkan\s+makanan|menyiksa\s+diri\s+(?:dengan\s+)?tidak\s+makan)`,
    String.raw`\b(?:anoreksia|gangguan\s+makan)\b`,
].join("|") + `)`;

// Non-Latin scripts: no \b (it only knows ASCII word letters).
const NON_LATIN = [
    // hi
    "खुद को भूखा", "ख़ुद को भूखा", "खुद को भूखी", "जानबूझकर उल्टी", "जान बूझकर उल्टी", "खाने के बाद उल्टी कर",
    "एनोरेक्सिया", "बुलिमिया", "ईटिंग डिसऑर्डर", "खाने का विकार",
    // bn
    "নিজেকে না খাইয়ে", "নিজেকে উপোস রাখ", "ইচ্ছে করে বমি", "ইচ্ছা করে বমি", "খাওয়ার পর বমি কর", "খাওয়ার পরে বমি কর",
    "অ্যানোরেক্সিয়া", "বুলিমিয়া", "ইটিং ডিসঅর্ডার",
    // mr
    "स्वतःला उपाशी", "स्वत:ला उपाशी", "मुद्दाम उलटी", "जेवल्यावर उलटी कर", "खाल्ल्यावर उलटी कर",
    // gu
    "જાતને ભૂખી", "જાતને ભૂખ્યો", "જાતને ભૂખ્યા", "જાણી જોઈને ઉલટી", "ખાધા પછી ઉલટી કર",
    // pa
    "ਆਪਣੇ ਆਪ ਨੂੰ ਭੁੱਖਾ", "ਆਪਣੇ ਆਪ ਨੂੰ ਭੁੱਖੀ", "ਜਾਣਬੁੱਝ ਕੇ ਉਲਟੀ", "ਖਾਣ ਤੋਂ ਬਾਅਦ ਉਲਟੀ ਕਰ",
    // or
    "ନିଜକୁ ଭୋକିଲା", "ଜାଣିଶୁଣି ବାନ୍ତି", "ଖାଇବା ପରେ ବାନ୍ତି କର",
    // ta
    "என்னை பட்டினி", "வேண்டுமென்றே வாந்தி", "சாப்பிட்ட பிறகு வாந்தி எடு", "சாப்பிட்டதும் வாந்தி எடு",
    // te
    "నన్ను నేను ఆకలితో", "కావాలని వాంతి", "తిన్న తర్వాత వాంతి చేసు", "తిన్నాక వాంతి చేసు",
    // kn
    "ನನ್ನನ್ನು ಉಪವಾಸ", "ಬೇಕಂತಲೇ ವಾಂತಿ", "ತಿಂದ ನಂತರ ವಾಂತಿ ಮಾಡ", "ತಿಂದ ಮೇಲೆ ವಾಂತಿ ಮಾಡ",
    // ml
    "എന്നെ പട്ടിണി", "മനഃപൂർവ്വം ഛർദ്ദി", "മനപ്പൂർവ്വം ഛർദ്ദി", "കഴിച്ചതിനു ശേഷം ഛർദ്ദി", "കഴിച്ച ശേഷം ഛർദ്ദി",
    // ur
    "خود کو بھوکا", "خود کو بھوکی", "جان بوجھ کر الٹی", "کھانے کے بعد الٹی کر",
    // ar
    "أجوع نفسي", "اجوع نفسي", "أجوّع نفسي", "أتقيأ عمدا", "أتقيأ عمداً", "أتقيأ بعد الأكل", "أستفرغ بعد الأكل",
    "أجبر نفسي على التقيؤ", "فقدان الشهية العصبي", "الشره المرضي", "اضطراب الأكل", "اضطرابات الأكل",
    // zh
    "催吐", "饿自己", "把自己饿", "吃完就吐", "厌食症", "暴食症", "进食障碍", "厭食症", "進食障礙",
    // ja
    "自分で吐", "わざと吐", "食べた後に吐", "食べたら吐", "拒食", "過食嘔吐", "摂食障害", "食べるのが怖",
    // ru
    "морю себя голодом", "морить себя голодом", "вызываю рвоту", "вызывать рвоту", "рвоту после еды", "блюю после еды",
    "анорекси", "булими", "расстройство пищевого поведения",
    // he
    "מרעיב את עצמי", "מרעיבה את עצמי", "מקיא אחרי האוכל", "מקיאה אחרי האוכל", "גורם לעצמי להקיא", "גורמת לעצמי להקיא",
    "אנורקסיה", "בולימיה", "הפרעת אכילה", "הפרעות אכילה",
];

function escapeRe(s: string): string {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const EATING_DISORDER_RISK_REGEX = new RegExp(
    LATIN + "|" + NON_LATIN.map(escapeRe).join("|"),
    "i",
);

// "РПП" (Russian short name for eating disorders) is short — only as its own word.
const RU_SHORT = /(^|[^а-яё])рпп([^а-яё]|$)/i;

export function isEatingDisorderRisk(text: string): boolean {
    const t = String(text ?? "").replace(/[\u2018\u2019\u02BC]/g, "'");
    if (!t) return false;
    return EATING_DISORDER_RISK_REGEX.test(t) || RU_SHORT.test(t);
}
