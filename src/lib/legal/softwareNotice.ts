// #344 (owner 28 Dec 2026, mock-up A): a quiet grey line inside the chat —
// "ⓘ Imotara is software, not a person." — at the start of each conversation and again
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

// 🔑 Owner 28 Dec 2026: "Imotara is software, not a person." — names the companion AND says it is software
// (the law asks for both: "artificially generated" and "not human"). {name} = the person's own name for
// their companion when they set one, else Imotara in the language's own script. Every template keeps the
// name in the plain (nominative) form so any name fits; Hebrew avoids a gendered verb.
export const SOFTWARE_NOTICE_BY_LANG: Record<string, string> = {
    en: "{name} is software, not a person.",
    hi: "{name} एक सॉफ़्टवेयर है, कोई इंसान नहीं।",
    mr: "{name} हे सॉफ्टवेअर आहे, माणूस नाही.",
    bn: "{name} একটি সফটওয়্যার, কোনো মানুষ নয়।",
    ta: "{name} ஒரு மென்பொருள், மனிதர் அல்ல.",
    te: "{name} ఒక సాఫ్ట్‌వేర్, మనిషి కాదు.",
    kn: "{name} ಒಂದು ಸಾಫ್ಟ್‌ವೇರ್, ಮನುಷ್ಯರಲ್ಲ.",
    ml: "{name} ഒരു സോഫ്റ്റ്‌വെയറാണ്, മനുഷ്യനല്ല.",
    gu: "{name} એક સોફ્ટવેર છે, કોઈ માણસ નહીં.",
    pa: "{name} ਇੱਕ ਸਾਫ਼ਟਵੇਅਰ ਹੈ, ਕੋਈ ਇਨਸਾਨ ਨਹੀਂ।",
    or: "{name} ଏକ ସଫ୍ଟୱେୟାର, କୌଣସି ମଣିଷ ନୁହେଁ।",
    he: "{name} — תוכנה, לא בן אדם.",
    ar: "{name} برنامج حاسوبي، وليس إنسانًا.",
    de: "{name} ist eine Software, kein Mensch.",
    ja: "{name}はソフトウェアで、人間ではありません。",
    ur: "{name} ایک سافٹ ویئر ہے، کوئی انسان نہیں۔",
    es: "{name} es un software, no una persona.",
    fr: "{name} est un logiciel, pas une personne.",
    pt: "{name} é um software, não uma pessoa.",
    ru: "{name} — это программа, а не человек.",
    zh: "{name}是软件，不是真人。",
    id: "{name} adalah perangkat lunak, bukan manusia.",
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
