// Our language code → the BCP-47 tag Google's speech service on a TV expects
// (board #290). One entry per language Imotara chats in — all 22 + English.
//
// "auto" (or anything unknown) ⇒ "" = let the TV use its own language setting.
// ⛔ Never turn "auto" into "en": a person who did not choose a language is not
// thereby speaking English (same rule as transcriptionLangHint / concreteLang).
export const TV_SPEECH_LOCALES: Readonly<Record<string, string>> = {
    en: "en-IN",
    hi: "hi-IN",
    bn: "bn-IN",
    mr: "mr-IN",
    ta: "ta-IN",
    te: "te-IN",
    gu: "gu-IN",
    pa: "pa-IN",
    kn: "kn-IN",
    ml: "ml-IN",
    or: "or-IN",
    ur: "ur-IN",
    ar: "ar-SA",
    he: "he-IL",
    ru: "ru-RU",
    zh: "zh-CN",
    ja: "ja-JP",
    es: "es-ES",
    fr: "fr-FR",
    de: "de-DE",
    pt: "pt-BR",
    id: "id-ID",
};

export function tvSpeechLocale(lang: string | null | undefined): string {
    const base = String(lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
    return TV_SPEECH_LOCALES[base] ?? "";
}

// True when the TV would have to guess the speech language ("auto", empty or unknown) —
// ChatScreen then asks "Which language will you speak?" before listening.
export function tvNeedsSpeechLang(lang: string | null | undefined): boolean {
    return tvSpeechLocale(lang) === "";
}
