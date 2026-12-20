// The TV Talk panel GUIDES the person (board #290, owner's idea 20 Dec 2026): on his Haier TV
// the remote's voice reaches the TV 2–4 s after the mic opens, and the speech service stops
// ~1 s into any pause. So: "One moment…" (wait) → "Speak now" (sound is arriving) →
// "Keep talking… press OK when done" (a voice is heard). See useTvVoiceInput.

// One short word per language — all 22 + English (checked: native forms, no "AI").
export const TV_GET_READY: Readonly<Record<string, string>> = {
    en: "One moment…",
    hi: "एक पल…",
    bn: "এক মুহূর্ত…",
    mr: "एक क्षण…",
    ta: "ஒரு நொடி…",
    te: "ఒక్క క్షణం…",
    gu: "એક ક્ષણ…",
    pa: "ਇੱਕ ਪਲ…",
    kn: "ಒಂದು ಕ್ಷಣ…",
    ml: "ഒരു നിമിഷം…",
    or: "ଗୋଟିଏ ମୁହୂର୍ତ୍ତ…",
    ur: "ایک لمحہ…",
    ar: "لحظة…",
    he: "רגע…",
    ru: "Секунду…",
    zh: "请稍等…",
    ja: "少々お待ちを…",
    es: "Un momento…",
    fr: "Un instant…",
    de: "Einen Moment…",
    pt: "Um momento…",
    id: "Sebentar…",
};

export function tvGetReady(lang: string | null | undefined): string {
    const base = String(lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
    return TV_GET_READY[base] ?? TV_GET_READY.en;
}

// Shown when sound starts arriving from the remote.
export const TV_SPEAK_NOW: Readonly<Record<string, string>> = {
    en: "Speak now",
    hi: "अब बोलो",
    bn: "এবার বলো",
    mr: "आता बोला",
    ta: "இப்போது பேசுங்கள்",
    te: "ఇప్పుడు మాట్లాడండి",
    gu: "હવે બોલો",
    pa: "ਹੁਣ ਬੋਲੋ",
    kn: "ಈಗ ಮಾತನಾಡಿ",
    ml: "ഇനി സംസാരിക്കൂ",
    or: "ଏବେ କୁହ",
    ur: "اب بولیں",
    ar: "تكلّم الآن",
    he: "אפשר לדבר",
    ru: "Говорите",
    zh: "请说话",
    ja: "どうぞ話してください",
    es: "Habla ahora",
    fr: "Parlez maintenant",
    de: "Jetzt sprechen",
    pt: "Fale agora",
    id: "Silakan bicara",
};

// Shown while a voice is heard — pauses are fine, OK sends.
export const TV_KEEP_TALKING: Readonly<Record<string, string>> = {
    en: "Keep talking… press OK when done",
    hi: "बोलते रहो… पूरा होने पर OK दबाओ",
    bn: "বলতে থাকো… শেষ হলে OK চাপো",
    mr: "बोलत राहा… झाल्यावर OK दाबा",
    ta: "தொடர்ந்து பேசுங்கள்… முடிந்ததும் OK அழுத்துங்கள்",
    te: "మాట్లాడుతూ ఉండండి… అయ్యాక OK నొక్కండి",
    gu: "બોલતા રહો… પૂરું થાય ત્યારે OK દબાવો",
    pa: "ਬੋਲਦੇ ਰਹੋ… ਪੂਰਾ ਹੋਣ 'ਤੇ OK ਦਬਾਓ",
    kn: "ಮಾತನಾಡುತ್ತಿರಿ… ಮುಗಿದ ಮೇಲೆ OK ಒತ್ತಿ",
    ml: "സംസാരിച്ചോളൂ… കഴിഞ്ഞാൽ OK അമർത്തൂ",
    or: "କହିଚାଲ… ଶେଷ ହେଲେ OK ଦବାଅ",
    ur: "بولتے رہیں… مکمل ہونے پر OK دبائیں",
    ar: "تابع الكلام… واضغط OK عند الانتهاء",
    he: "אפשר להמשיך לדבר… בסוף לוחצים OK",
    ru: "Говорите… в конце нажмите OK",
    zh: "请继续说…说完按 OK",
    ja: "続けてどうぞ…終わったら OK を押してください",
    es: "Sigue hablando… al terminar, pulsa OK",
    fr: "Continuez… appuyez sur OK à la fin",
    de: "Sprich weiter… am Ende OK drücken",
    pt: "Continue falando… no fim, aperte OK",
    id: "Silakan lanjut… tekan OK jika selesai",
};

function pick(table: Readonly<Record<string, string>>, lang: string | null | undefined): string {
    const base = String(lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
    return table[base] ?? table.en;
}
export const tvSpeakNow = (lang: string | null | undefined) => pick(TV_SPEAK_NOW, lang);
export const tvKeepTalking = (lang: string | null | undefined) => pick(TV_KEEP_TALKING, lang);
