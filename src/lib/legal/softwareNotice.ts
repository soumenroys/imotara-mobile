// #344 (owner 28 Dec 2026, mock-up A): a quiet grey line inside the chat —
// "ⓘ Just so you know: Imotara isn't a person. …" (option B, 29 Dec) — at the start of each conversation and again
// after 3 hours of continued chat (1 hour when the person said they are 13–17).
//
// Why: Washington ESHB 2225 (ch. 168, Laws of 2026, in force 1 Jan 2027) requires a clear notice that a
// companion is artificially generated and not human at the beginning of an interaction and at least every
// 3 hours (every hour for a known minor). It replaces the 6 Nov 2026 "welcome screen only" choice; the
// welcome-screen line stays as well.
//
// ⚠️ This file is IDENTICAL in the web repo and the mobile repo (a test compares the copy). Edit both.

/** A new interaction starts after this much silence (a fresh visit), so the line shows again. */
export const NEW_INTERACTION_GAP_MS = 30 * 60 * 1000;
/** At least this often during continued chat. */
export const ADULT_REPEAT_MS = 3 * 60 * 60 * 1000;
/** At least this often for a person who said they are 13–17. */
export const MINOR_REPEAT_MS = 60 * 60 * 1000;

// 🔑 Owner 28 Dec 2026 chose "Imotara is software, not a person."; 🔑 29 Dec 2026 changed it to the gentler
// option B (mock-up of 4): "Just so you know: Imotara isn't a person. It's a companion made of software, built
// with care to listen to you." Both facts the law asks for stay in plain words — not a person ("not human") and
// made of software ("artificially generated"). {name} = the person's own name for their companion when they
// set one, else Imotara in the language's own script. Every template keeps the name in the plain (nominative)
// form so any name fits, and avoids a second-person pronoun where the language has tú/usted-type forms (the
// replies mirror the person's own form; this fixed line stays neutral). Hebrew avoids a gendered verb.
export const SOFTWARE_NOTICE_BY_LANG: Record<string, string> = {
    en: "Just so you know: {name} isn't a person. It's a companion made of software, built with care to listen to you.",
    hi: "बस इतना बता दें: {name} इंसान नहीं है — यह ध्यान से बनाया गया एक सॉफ़्टवेयर साथी है, सुनने के लिए।",
    mr: "एवढंच सांगायचं: {name} माणूस नाही — काळजीपूर्वक बनवलेला हा एक सॉफ्टवेअर सोबती आहे, ऐकण्यासाठीच.",
    bn: "জানিয়ে রাখি: {name} মানুষ নয় — যত্ন নিয়ে তৈরি একটি সফটওয়্যার সঙ্গী, শোনার জন্যই।",
    ta: "ஒன்று சொல்லிவிடுகிறோம்: {name} மனிதர் அல்ல — கேட்பதற்காகவே அக்கறையுடன் உருவாக்கப்பட்ட ஒரு மென்பொருள் துணை.",
    te: "ఒక్క మాట: {name} మనిషి కాదు — వినడానికే శ్రద్ధగా తయారుచేసిన ఒక సాఫ్ట్‌వేర్ తోడు.",
    kn: "ಒಂದು ಮಾತು: {name} ಮನುಷ್ಯರಲ್ಲ — ಕೇಳಿಸಿಕೊಳ್ಳಲೆಂದೇ ಕಾಳಜಿಯಿಂದ ರೂಪಿಸಿದ ಒಂದು ಸಾಫ್ಟ್‌ವೇರ್ ಜೊತೆಗಾರ.",
    ml: "ഒരു കാര്യം അറിയിക്കട്ടെ: {name} മനുഷ്യനല്ല — കേൾക്കാൻ വേണ്ടി ശ്രദ്ധയോടെ ഉണ്ടാക്കിയ ഒരു സോഫ്റ്റ്‌വെയർ കൂട്ടാണ്.",
    gu: "બસ એટલું જણાવી દઈએ: {name} માણસ નથી — સાંભળવા માટે કાળજીથી બનાવેલો એક સોફ્ટવેર સાથી છે.",
    pa: "ਬੱਸ ਇੰਨਾ ਦੱਸ ਦੇਈਏ: {name} ਇਨਸਾਨ ਨਹੀਂ ਹੈ — ਇਹ ਧਿਆਨ ਨਾਲ ਬਣਾਇਆ ਗਿਆ ਇੱਕ ਸਾਫ਼ਟਵੇਅਰ ਸਾਥੀ ਹੈ, ਸੁਣਨ ਲਈ।",
    or: "ଜଣାଇ ରଖୁଛୁ: {name} ମଣିଷ ନୁହେଁ — ଶୁଣିବା ପାଇଁ ଯତ୍ନର ସହ ତିଆରି ଏକ ସଫ୍ଟୱେୟାର ସାଥୀ।",
    he: "רק לידיעתכם: {name} — לא בן אדם, אלא תוכנה מלווה שנוצרה בקפידה כדי להקשיב.",
    ar: "للعلم فقط: {name} ليس إنسانًا — بل رفيق مصنوع من البرمجيات، صُمّم بعناية ليُصغي.",
    de: "Kurz zur Info: {name} ist kein Mensch, sondern ein Begleiter aus Software – mit Sorgfalt gemacht, um zuzuhören.",
    ja: "お伝えしておきます：{name}は人間ではありません。話を聴くために心を込めてつくられた、ソフトウェアの相棒です。",
    ur: "بس اتنا بتا دیں: {name} انسان نہیں ہے — یہ توجہ سے بنایا گیا ایک سافٹ ویئر ساتھی ہے، سننے کے لیے۔",
    es: "Un aviso: {name} no es una persona. Es un compañero hecho de software, creado con cuidado para escuchar.",
    fr: "Pour info : {name} n'est pas une personne. C'est un compagnon fait de logiciel, conçu avec soin pour écouter.",
    pt: "Um aviso: {name} não é uma pessoa. É um companheiro feito de software, criado com cuidado para ouvir.",
    ru: "Небольшое уточнение: {name} — не человек. Это программа-собеседник, бережно созданная, чтобы слушать.",
    zh: "提醒一下：{name}不是真人，而是一个用心打造、专门倾听的软件伙伴。",
    id: "Sekadar info: {name} bukan manusia. Ini teman dari perangkat lunak, dibuat dengan sepenuh hati untuk mendengarkan.",
};

/** "Imotara" as each language writes it (same spelling as the welcome screen's title). */
export const IMOTARA_NAME_BY_LANG: Record<string, string> = {
    hi: "इमोतारा", mr: "इमोतारा", bn: "ইমোতারা", ta: "இமோதாரா", te: "ఇమోతారా", kn: "ಇಮೋತಾರಾ",
    ml: "ഇമോതാര", gu: "ઇમોતારા", pa: "ਇਮੋਤਾਰਾ", or: "ଇମୋତାରା", he: "אימוטרה", ar: "إيموتارا", ur: "اموتارا",
};

/** `companionName` = the person's own name for their companion (only when they set one). */
export function softwareNoticeText(lang?: string | null, companionName?: string | null): string {
    const base = String(lang || "").toLowerCase().split(/[-_]/)[0];
    const tpl = SOFTWARE_NOTICE_BY_LANG[base] ?? SOFTWARE_NOTICE_BY_LANG.en;
    const custom = String(companionName || "").trim();
    const name = custom && custom.toLowerCase() !== "imotara" ? custom : (IMOTARA_NAME_BY_LANG[base] ?? "Imotara");
    return tpl.replace("{name}", name);
}

export function softwareNoticeIsRtl(lang?: string | null): boolean {
    const base = String(lang || "").toLowerCase().split(/[-_]/)[0];
    return base === "ar" || base === "he" || base === "ur";
}

/** "13_17" (or an under-13 value) ⇒ the hourly rhythm. Unknown / adult / prefer-not ⇒ every 3 hours. */
export function isMinorAgeRange(ageRange?: string | null): boolean {
    const a = String(ageRange || "").toLowerCase();
    return a === "13_17" || a === "under_13" || a === "under13";
}

/**
 * Which messages get the line just above them. `times` = each shown message's time (ms), oldest first.
 * A visit starts at the first message and at the first message after a quiet gap. The line goes above the
 * first message of the CURRENT (latest) visit, and again once the repeat time has passed since the last
 * line inside that visit. #370 (owner 31 Dec 2026, "Minimum"): lines from older visits are not drawn —
 * WA ESHB 2225 asks for the notice at the start of an interaction and every 3 h (1 h for a minor), no more.
 */
export function softwareNoticeBefore(times: readonly number[], minor: boolean): Set<number> {
    const repeat = minor ? MINOR_REPEAT_MS : ADULT_REPEAT_MS;
    const out = new Set<number>();
    let prev = Number.NEGATIVE_INFINITY;
    let lastNotice = Number.NEGATIVE_INFINITY;
    times.forEach((raw, i) => {
        const t = Number.isFinite(raw) ? raw : prev;
        if (i === 0 || t - prev >= NEW_INTERACTION_GAP_MS) {
            out.clear(); // a new visit: older visits' lines are not shown
            out.add(i);
            lastNotice = t;
        } else if (t - lastNotice >= repeat) {
            out.add(i);
            lastNotice = t;
        }
        prev = t;
    });
    return out;
}
