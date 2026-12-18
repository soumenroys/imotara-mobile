// src/lib/tts/earlySpeech.ts
//
// Option A (owner, 13 Dec 2026): "Imotara types slowly, the spinner keeps turning, then it speaks."
// The voice used to wait for the WHOLE reply (and the server's end-of-reply script repair) before the
// first sound. Now the first finished sentence is spoken while the rest is still arriving.
//
// 🔴 STANDING RULE: reply quality same-or-better. The words spoken must be EXACTLY the words of the
// final reply. Two things can still change text after it was streamed:
//   1. the server's #197 script-slip repair — it rewrites ONLY flagged words (English letters, or
//      letters of another script, inside a non-Latin reply; acceptRepair refuses anything else);
//   2. a clean ending when the model was cut off — touches only the unfinished tail.
// So a sentence is spoken early only when EVERYTHING up to it is free of anything the repair could
// flag, and only once the sentence is finished. The moment anything doubtful appears, early speech
// stops and the rest waits for the final text — which is exactly the old behaviour.
//
// These are pure functions so the rules are tested on their own (earlySpeech.test.ts).

/** Sentence terminators — the same set splitIntoSpeechChunks splits on. */
const TERMINATOR = /[.!?।۔؟。！？]/;
/** CJK terminators need no space after them. */
const CJK_TERMINATOR = /[。！？]/;

/**
 * Every index just past a FINISHED sentence in streamed text, in order.
 * A Latin/Indic terminator counts only once whitespace follows it — "3." or "..." mid-token is not an
 * ending until the next word has begun. Closing quotes/brackets after the terminator stay with it,
 * and so does the whitespace after it. CJK terminators need nothing after them.
 */
export function sentenceEnds(text: string): number[] {
    const ends: number[] = [];
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (!TERMINATOR.test(ch)) continue;
        let j = i + 1;
        while (j < text.length && TERMINATOR.test(text[j])) j++;
        while (j < text.length && /["'”’)\]»]/.test(text[j])) j++;
        const cjk = CJK_TERMINATOR.test(text[j - 1] ?? "") || CJK_TERMINATOR.test(ch);
        if (j < text.length && /\s/.test(text[j])) {
            while (j < text.length && /\s/.test(text[j])) j++;
            ends.push(j);
        } else if (cjk) {
            ends.push(j);
        }
        i = j - 1;
    }
    return ends;
}

/** Index just past the last finished sentence (0 if none). */
export function finishedSentenceEnd(text: string): number {
    const e = sentenceEnds(text);
    return e.length ? e[e.length - 1] : 0;
}

/** Non-Latin writing systems (Devanagari covers hi+mr, Arabic covers ar+ur, CJK covers zh+ja). */
const SCRIPTS: Array<{ name: string; re: RegExp }> = [
    { name: "Devanagari", re: /[ऀ-ॿ]/ },
    { name: "Bengali", re: /[ঀ-৿]/ },
    { name: "Gurmukhi", re: /[਀-੿]/ },
    { name: "Gujarati", re: /[઀-૿]/ },
    { name: "Odia", re: /[଀-୿]/ },
    { name: "Tamil", re: /[஀-௿]/ },
    { name: "Telugu", re: /[ఀ-౿]/ },
    { name: "Kannada", re: /[ಀ-೿]/ },
    { name: "Malayalam", re: /[ഀ-ൿ]/ },
    { name: "Arabic", re: /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/ },
    { name: "Hebrew", re: /[֐-׿]/ },
    { name: "Cyrillic", re: /[Ѐ-ӿ]/ },
    { name: "CJK", re: /[぀-ヿ㐀-䶿一-鿿豈-﫿ｦ-ﾟ]/ },
];
/** Danda / double danda — shared punctuation, not a letter of any one script. */
const SHARED_MARKS = /[।॥]/;

/** Languages written in Latin letters; a Latin reply in any OTHER language is romanized (wait). */
const LATIN_SCRIPT_LANGS = new Set(["en", "es", "fr", "pt", "id", "de", "it", "nl", "sw", "tr", "vi", "ms", "fil", "tl"]);
/** Script detection cannot tell these apart from a sentence or two — speak early only when the
 *  reply's language is the one the person chose. */
const AMBIGUOUS_DETECTED = new Set(["hi", "mr", "ar", "ur", "zh", "ja"]);

/**
 * Why the text so far must NOT be spoken early — or null when it may be.
 * @param prefix   the finished part of the reply (normalized exactly as the final text will be)
 * @param detected detectMessageLang(prefix, chosen)
 * @param chosen   the person's concrete language setting
 * @param userLang the language of the person's OWN message (same detector) — the tie-breaker for
 *                 scripts shared by two languages, when the setting is "auto" (13 Dec 2026)
 */
export function earlySpeechBlocker(prefix: string, detected: string, chosen: string, userLang?: string): string | null {
    if (/[*`#[\]]/.test(prefix)) return "markdown";
    let latin = 0;
    const scripts = new Set<string>();
    for (const ch of prefix) {
        // Latin letters including accented ones (á, ç, ñ, ğ, ễ) — Spanish, French, Portuguese, Vietnamese…
        if (/[A-Za-zÀ-ÖØ-öø-ɏḀ-ỿ]/.test(ch)) { latin++; continue; }
        if (!/\p{L}/u.test(ch) || SHARED_MARKS.test(ch)) continue;
        const s = SCRIPTS.find((g) => g.re.test(ch));
        scripts.add(s ? s.name : "other");
    }
    if (scripts.size > 0) {
        // A non-Latin reply: any English letter or a second script is what #197 repairs.
        if (latin > 0) return "latin-in-script";
        if (scripts.size > 1 || scripts.has("other")) return "mixed-script";
        // Shared script: early only when the setting OR the person's own message names the same language.
        if (AMBIGUOUS_DETECTED.has(detected) && detected !== chosen && detected !== userLang) return "ambiguous-language";
        return null;
    }
    if (latin === 0) return "no-letters";
    // A Latin reply: never repaired. Early only when it is genuinely the chosen Latin-script language —
    // a romanized Indic reply needs transliteration of the WHOLE reply first.
    // 18 Dec 2026 (same as the website): on Auto (chosen "en") a Spanish/French/… reply to a message in that same
    // language may start early too — the person's own message names the language.
    const named = (LATIN_SCRIPT_LANGS.has(chosen) && detected === chosen) || (detected !== "en" && LATIN_SCRIPT_LANGS.has(detected) && detected === userLang);
    if (!named) return "romanized-or-other";
    return null;
}

/**
 * The end index of the next chunk to speak: whole finished sentences from `from`, up to `max`
 * characters — but always at least one sentence, however long. Returns `from` when none is finished.
 */
export function nextChunkEnd(text: string, from: number, max: number): number {
    let cut = from;
    for (const e of sentenceEnds(text)) {
        if (e <= from) continue;
        if (cut > from && e - from > max) break;
        cut = e;
    }
    return cut;
}
