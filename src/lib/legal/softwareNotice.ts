// #344 (owner 28 Dec 2026, mock-up A): a quiet grey line inside the chat —
// "ⓘ You're talking with software, not a person." — at the start of each conversation and again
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

export const SOFTWARE_NOTICE_BY_LANG: Record<string, string> = {
    en: "You're talking with software, not a person.",
    hi: "तुम सॉफ़्टवेयर से बात कर रहे हो, किसी इंसान से नहीं।",
    mr: "तुम्ही सॉफ्टवेअरशी बोलत आहात, माणसाशी नाही.",
    bn: "তুমি সফটওয়্যারের সঙ্গে কথা বলছ, কোনো মানুষের সঙ্গে নয়।",
    ta: "நீங்கள் மென்பொருளுடன் பேசுகிறீர்கள், ஒரு மனிதருடன் அல்ல.",
    te: "మీరు సాఫ్ట్‌వేర్‌తో మాట్లాడుతున్నారు, మనిషితో కాదు.",
    kn: "ನೀವು ಸಾಫ್ಟ್‌ವೇರ್‌ನೊಂದಿಗೆ ಮಾತನಾಡುತ್ತಿದ್ದೀರಿ, ಮನುಷ್ಯರೊಂದಿಗೆ ಅಲ್ಲ.",
    ml: "നിങ്ങൾ സംസാരിക്കുന്നത് സോഫ്റ്റ്‌വെയറുമായാണ്, ഒരു മനുഷ്യനുമായല്ല.",
    gu: "તમે સોફ્ટવેર સાથે વાત કરી રહ્યા છો, કોઈ માણસ સાથે નહીં.",
    pa: "ਤੁਸੀਂ ਸਾਫ਼ਟਵੇਅਰ ਨਾਲ ਗੱਲ ਕਰ ਰਹੇ ਹੋ, ਕਿਸੇ ਇਨਸਾਨ ਨਾਲ ਨਹੀਂ।",
    or: "ତୁମେ ସଫ୍ଟୱେୟାର ସହ କଥା ହେଉଛ, କୌଣସି ମଣିଷ ସହ ନୁହେଁ।",
    he: "אתם מדברים עם תוכנה, לא עם בן אדם.",
    ar: "أنت تتحدث مع برنامج حاسوبي، لا مع إنسان.",
    de: "Du sprichst mit einer Software, nicht mit einem Menschen.",
    ja: "話している相手はソフトウェアで、人間ではありません。",
    ur: "تم سافٹ ویئر سے بات کر رہے ہو، کسی انسان سے نہیں۔",
    es: "Estás hablando con un software, no con una persona.",
    fr: "Vous parlez avec un logiciel, pas avec une personne.",
    pt: "Está a falar com um software, não com uma pessoa.",
    ru: "Вы общаетесь с программой, а не с человеком.",
    zh: "您正在与软件交谈，而不是真人。",
    id: "Kamu sedang berbicara dengan perangkat lunak, bukan manusia.",
};

export function softwareNoticeText(lang?: string | null): string {
    const base = String(lang || "").toLowerCase().split(/[-_]/)[0];
    return SOFTWARE_NOTICE_BY_LANG[base] ?? SOFTWARE_NOTICE_BY_LANG.en;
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
 * The first message always gets it; so does the first message after a quiet gap (a new visit), and the
 * first message once the repeat time has passed since the last line.
 */
export function softwareNoticeBefore(times: readonly number[], minor: boolean): Set<number> {
    const repeat = minor ? MINOR_REPEAT_MS : ADULT_REPEAT_MS;
    const out = new Set<number>();
    let prev = Number.NEGATIVE_INFINITY;
    let lastNotice = Number.NEGATIVE_INFINITY;
    times.forEach((raw, i) => {
        const t = Number.isFinite(raw) ? raw : prev;
        if (i === 0 || t - prev >= NEW_INTERACTION_GAP_MS || t - lastNotice >= repeat) {
            out.add(i);
            lastNotice = t;
        }
        prev = t;
    });
    return out;
}
