// src/lib/tts/punjabiRomanVoice.ts
//
// #205 (owner, 30 Nov 2026): a reply in Punjabi written in English letters ("Tusi kalle nahi ho, main ithe haan.
// Hun kiddan lag reha hai?") was read aloud in a HINDI voice — measured 0 of 3 typical replies on the app, 2 of 3
// on the website. The roman-hint detector shares many words between hi and pa (nahi, main, ghar…), so Hindi wins.
//
// 🔑 READ-ALOUD ONLY. The shared detector (detectLangFromRomanHints) also chooses the REPLY language, so it is
// deliberately NOT changed (a Hindi writer must never start getting Punjabi replies). This only re-labels a
// reply the detector already called "hi" when it carries ≥2 DIFFERENT words that are Punjabi and not Hindi.
// Punjabi needs no transliteration step (mobileTTS: "hi/ta/mr/pa already sound correct untouched"), so the
// switch costs nothing extra.
// ⛔ "haan" is NOT a marker (Hindi "yes"); short/ambiguous words are left out.
// ⛔ Kept identical in the web copy: imotaraapp/src/lib/azure-tts/punjabiRomanVoice.ts.

const PUNJABI_ONLY = /\b(tusi|tussi|tuhada|tuhadi|tuhade|tuhanu|tuhanoo|mainu|mainoo|sanu|sannu|tainu|kiddan|kidda|kithe|kithon|dasso|dassi|daso|sakda|sakdi|sakde|karda|kardi|karde|hunda|hundi|hoya|hoyi|reha|rehi|changa|changi|vadhiya|paji|naal|gal|galan)\b/gi;

/** True when a romanized reply the detector called Hindi is clearly Punjabi (≥2 different Punjabi-only words). */
export function looksRomanPunjabi(text: string): boolean {
    const hits = new Set((String(text ?? "").match(PUNJABI_ONLY) ?? []).map((w) => w.toLowerCase()));
    return hits.size >= 2;
}

/** The read-aloud language: "hi" becomes "pa" only for clearly Punjabi text; anything else is returned as is. */
export function ttsLangWithPunjabi(lang: string, text: string): string {
    return lang === "hi" && looksRomanPunjabi(text) ? "pa" : lang;
}
