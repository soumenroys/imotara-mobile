// src/lib/tts/mobileTTS.ts
// Mobile TTS — AZURE-FIRST when the tier allows it, native device voice otherwise.
//
// ⚠️ REWRITTEN 2026-10-10. Everything this header said was wrong, and had been
// for a long time. It described a native-first design with a PRE-GENERATED
// Azure MP3 on a CDN, and stated flatly that "Azure is never called for
// English". None of that is what the code does. (U22 of the 2026-10-09 audit —
// a comment asserting behaviour the code lacks is worse than no comment,
// because people act on it.)
//
// What actually happens, verified against speakMessage() below:
//   1. `useNeuralVoice` — the TTS_ADVANCED licence gate, passed in by
//      ChatScreen — decides everything. It defaults to TRUE.
//   2. Gate OPEN  → POST /api/tts per sentence chunk, for EVERY language
//      INCLUDING ENGLISH, streamed and played through expo-av. A dynamic
//      request, not a pre-generated file, and not a CDN.
//   3. Gate CLOSED (free tier) → straight to playNativeFallback(): expo-speech
//      with the device's own voice, and a toast if the device has no voice for
//      that language.
//   4. Azure failing at any point ALSO falls through to playNativeFallback(),
//      so the device voice is the safety net rather than the default.

import * as Speech        from "expo-speech";
import { Audio }          from "../audio/av";
import { File, Paths }    from "expo-file-system";
import { fetchWithTimeout } from "../fetchWithTimeout";
import { MARATHI_HINT } from "../lang/devanagariHint";
import { detectLangFromRomanHints } from "../../api/aiClient";
import { ttsLangWithPunjabi } from "./punjabiRomanVoice";
import { earlySpeechBlocker, finishedSentenceEnd, nextChunkEnd } from "./earlySpeech";

// ── BCP-47 map ────────────────────────────────────────────────────────────────
// Only consulted for the on-device native-fallback path (Azure request
// failed) — matched to es-MX 2026-08-14 for accent consistency with the
// Azure voice web's voices.ts now assigns for Spanish (es-ES → es-MX, part
// of the MAI-Voice-2 emotion-style upgrade), not a functional requirement.

const LANG_TO_BCP47: Record<string, string> = {
    en: "en-US", hi: "hi-IN", mr: "mr-IN", bn: "bn-IN",
    ta: "ta-IN", te: "te-IN", gu: "gu-IN", pa: "pa-IN",
    kn: "kn-IN", ml: "ml-IN", or: "or-IN", ur: "ur-PK",
    ar: "ar-SA", zh: "zh-CN", fr: "fr-FR", de: "de-DE",
    he: "he-IL", id: "id-ID", ja: "ja-JP", pt: "pt-BR",
    ru: "ru-RU", es: "es-MX",
};

export function toBCP47(lang: string): string {
    return LANG_TO_BCP47[lang] ?? "en-US";
}

// ── Script detection ──────────────────────────────────────────────────────────
// The chat AI replies in whatever script the user typed in, independent of the
// static `preferredLang` app setting (which most users never touch after
// onboarding) — so a Bengali reply sent to Azure with lang="en" gets an
// English voice that can only pronounce the odd Latin-script word/name and
// goes silent on the rest. Detect the reply's actual script directly instead
// of trusting the stale preference; `fallbackLang` (preferredLang) only
// breaks ties within a shared script (Devanagari → hi vs mr, Arabic → ar vs ur)
// and covers pure-Latin-script languages (es/fr/de/pt/id) that look identical
// to English at the codepoint level.
const SCRIPT_RANGES: Array<{ lang: string; re: RegExp }> = [
    { lang: "bn", re: /[ঀ-৿]/g },
    { lang: "hi", re: /[ऀ-ॿ]/g }, // Devanagari — hi or mr
    { lang: "ta", re: /[஀-௿]/g },
    { lang: "te", re: /[ఀ-౿]/g },
    { lang: "gu", re: /[઀-૿]/g },
    { lang: "pa", re: /[਀-੿]/g },
    { lang: "kn", re: /[ಀ-೿]/g },
    { lang: "ml", re: /[ഀ-ൿ]/g },
    { lang: "or", re: /[଀-୿]/g },
    { lang: "ar", re: /[؀-ۿ]/g }, // Arabic script — ar or ur
    { lang: "ja", re: /[぀-ヿ]/g }, // Hiragana/Katakana — checked before CJK
    { lang: "zh", re: /[一-鿿]/g },
    { lang: "he", re: /[֐-׿]/g },
    { lang: "ru", re: /[Ѐ-ӿ]/g },
];

// Urdu shares the Arabic block but adds a handful of extension letters Arabic
// doesn't use. Marathi has no character exclusive to it at all (identical
// Devanagari alphabet to Hindi) — only common function words distinguish it,
// and matching must NOT use \b word boundaries: JS's default \w is ASCII-only,
// so \b never fires around Devanagari/Bengali/etc. text and silently fails to
// match anything, which is why an earlier version of this fix passed all
// tests except Marathi until switching to plain substring matching.
const URDU_HINT    = /[ٹڈڑںے]/;
// 🔑 MARATHI_HINT now lives in lib/lang/devanagariHint.ts. It used to be
// declared here AND in imotaraapp's chat page, while aiClient.ts — which picks
// the REPLY language — had no copy at all. So this file spoke Marathi in a
// Marathi voice while the reply came back in Hindi. One export, one answer.

// Romanized-Indic-input TTS pronunciation fix (2026-08-15) — mirrors
// imotaraapp's src/lib/azure-tts/transliterate.ts (see there for the full
// root-cause writeup: confirmed via a Whisper STT round-trip on real Azure
// output that these 7 languages specifically produce badly garbled
// pronunciation when fed Latin-script text as-is, while hi/ta/mr/pa already
// sound correct untouched). Mirrored rather than shared — separate repos.
// Kept in sync manually; server list (the /api/tts/transliterate endpoint)
// is the source of truth.
const TTS_TRANSLITERATION_LANGS = new Set(["bn", "gu", "te", "kn", "ml", "ur", "or"]);
const TRANSLIT_NATIVE_SCRIPT_RANGES: Record<string, RegExp> = {
    bn: /[ঀ-৿]/, gu: /[઀-૿]/, te: /[ఀ-౿]/,
    kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/, ur: /[؀-ۿ]/,
    or: /[଀-୿]/,
};

/**
 * Calls /api/tts/transliterate ONCE per reply (never per chunk) when the
 * resolved language is one of the 7 known-affected ones and the text has no
 * native-script characters at all. Fails open on any error — returns the
 * original text unchanged, exactly today's behavior, never worse.
 *
 * It is also on the critical path for the FIRST sound: speakMessage awaits it
 * before chunking, so until it returns nothing has even been requested from
 * /api/tts. That route runs a gpt-4.1-mini call and is deployed with
 * maxDuration = 30, and this call used to have no timeout of its own — the
 * per-chunk 20s ceiling is armed later, inside armedFetch. So a slow model
 * call meant thirty seconds of silence and then a chunk fetch on top, which
 * is the shape of the reported "TTS takes 30-40 seconds, sometimes never
 * plays at all" (intern feedback item A).
 *
 * Hence TRANSLITERATE_TIMEOUT_MS. Timing out costs only pronunciation: the
 * catch returns the romanized text, which is what every caller got before
 * this function existed. Waiting costs the person the entire reply.
 */
async function transliterateIfNeeded(
    text: string,
    lang: string,
    accessToken: string | undefined,
    signal: AbortSignal,
): Promise<string> {
    if (!TTS_TRANSLITERATION_LANGS.has(lang)) return text;
    const scriptRe = TRANSLIT_NATIVE_SCRIPT_RANGES[lang];
    if (scriptRe?.test(text)) return text; // already native script

    // Measured against production 2026-09-08: 1.6-2.3s warm on a good
    // connection. Set well above that so a normal call still succeeds on
    // mobile data, but far below the route's own 30s ceiling — past this
    // point the pronunciation is not worth the silence.
    const TRANSLITERATE_TIMEOUT_MS = 7_000;

    // Its own controller, chained to the caller's signal. Aborting the shared
    // `controller` here would also kill the chunk fetches that come next.
    const own = new AbortController();
    const onOuterAbort = () => own.abort();
    if (signal.aborted) return text;
    signal.addEventListener("abort", onOuterAbort);
    const timer = setTimeout(() => own.abort(), TRANSLITERATE_TIMEOUT_MS);

    try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
        const res = await fetch(`${apiBase()}/api/tts/transliterate`, {
            method: "POST", headers, body: JSON.stringify({ text, lang }), signal: own.signal,
        });
        // ⚠️ All three exits below fall back to the ORIGINAL romanized text,
        // which is correct — but every one of them used to do it in silence,
        // so a transliteration endpoint that was simply broken looked exactly
        // like one that had nothing to add. (U20 of the 2026-10-09 audit.)
        // ⛔ Still returns `text` in every case: failing open is the right
        // behaviour and is not what changed. Only the silence did.
        if (!res.ok) {
            console.warn(`[mobileTTS] transliterate HTTP ${res.status} for lang=${lang} — speaking the romanized text`);
            return text;
        }
        const data = await res.json();
        if (data?.transliterated && typeof data.text === "string") return data.text;
        console.warn(`[mobileTTS] transliterate returned nothing usable for lang=${lang} — speaking the romanized text`);
        return text;
    } catch (err) {
        // A timeout here is OUR 7s timer, not a user action — worth saying so,
        // because "pronunciation is off in Hindi" and "the transliterate call
        // times out" are the same bug seen from two ends.
        console.warn(`[mobileTTS] transliterate failed for lang=${lang} — speaking the romanized text:`, String(err));
        return text;
    } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", onOuterAbort);
    }
}

/** Detect the dominant non-Latin script in `text`; falls back to `fallbackLang` when the text is pure Latin script or empty. */
export function detectMessageLang(text: string, fallbackLang: string): string {
    let best: { lang: string; count: number } | null = null;
    for (const { lang, re } of SCRIPT_RANGES) {
        const count = text.match(re)?.length ?? 0;
        if (count > 0 && (!best || count > best.count)) best = { lang, count };
    }
    if (!best) {
        // 🔴 PURE LATIN IS NOT PROOF OF ENGLISH. The companion frequently
        // replies in ROMANIZED Indic — "Hu saaru chhu, tane shanti male evi
        // shubhkamna" is Gujarati written in Latin letters — and this used to
        // fall straight through to the app setting.
        //
        // ⚠️ That setting is `concreteLang(preferredLang)`, which maps "auto"
        // AND an unset preference to "en". So for anyone who has not picked a
        // language, every romanized reply was read aloud BY AN ENGLISH VOICE
        // speaking Gujarati words — and because the language came out as "en"
        // it also skipped transliteration, so Azure never saw native script
        // either. Observed on Android 2026-10-10:
        //     [mobileTTS] speakMessage start lang=en ... transliterate=0ms
        // on a reply that was entirely Gujarati.
        //
        // 🔑 The WEB app already does this — resolveTTSLang consults the
        // roman-hint detector before the profile setting, precisely because
        // that setting "is frequently stale/unset". Same decision, two
        // copies, and only one of them had been fixed.
        //
        // ⚖️ An explicit choice still wins: this only runs when script
        // detection found nothing, and the detector returns "en" for genuine
        // English, so English replies are unaffected.
        const fromRoman = detectLangFromRomanHints(text);
        // #205 (30 Nov 2026): Punjabi in English letters was read in a HINDI voice (0/3) ⇒ read-aloud only.
        if (fromRoman && fromRoman !== "en") return ttsLangWithPunjabi(fromRoman, text);
        return fallbackLang; // genuinely English-looking — trust the app setting
    }

    if (best.lang === "hi") {
        if (MARATHI_HINT.test(text)) return "mr";
        return fallbackLang === "mr" ? "mr" : "hi";
    }
    if (best.lang === "ar") {
        if (URDU_HINT.test(text)) return "ur";
        return fallbackLang === "ur" ? "ur" : "ar";
    }
    return best.lang;
}

// ── Preview text ──────────────────────────────────────────────────────────────

const PREVIEW_TEXT_BY_LANG: Record<string, string> = {
    en: "Hi, I'm Imotara. I'm here with you.",
    hi: "नमस्ते, मैं इमोतारा हूँ. मैं आपके साथ हूँ।",
    mr: "नमस्कार, मी इमोतारा आहे. मी तुमच्यासोबत आहे।",
    bn: "হ্যালো, আমি ইমোতারা. আমি তোমার সাথে আছি।",
    ta: "வணக்கம், நான் இமோதாரா. நான் உங்களுடன் இருக்கிறேன்.",
    te: "నమస్కారం, నేను ఇమోతారా. నేను మీతో ఉన్నాను.",
    gu: "નમસ્તે, હું ઇમોતારા છું. હું તમારી સાથે છું.",
    pa: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ, ਮੈਂ ਇਮੋਤਾਰਾ ਹਾਂ. ਮੈਂ ਤੁਹਾਡੇ ਨਾਲ ਹਾਂ।",
    kn: "ನಮಸ್ಕಾರ, ನಾನು ಇಮೋತಾರಾ. ನಾನು ನಿಮ್ಮೊಂದಿಗೆ ಇದ್ದೇನೆ.",
    ml: "ഹലോ, ഞാൻ ഇമോതാര. ഞാൻ നിങ്ങളോടൊപ്പം ഉണ്ട്.",
    or: "ନମସ୍କାର, ମୁଁ ଇମୋତାରା. ମୁଁ ଆପଣଙ୍କ ସହ ଅଛି।",
    ur: "ہیلو، میں اموتارا ہوں. میں آپ کے ساتھ ہوں۔",
    zh: "你好，我是 Imotara。我在你身边。",
    es: "Hola, soy Imotara. Estoy aqui contigo.",
    ar: "مرحباً، أنا إيموتارا. أنا هنا معك.",
    fr: "Bonjour, je suis Imotara. Je suis la pour vous.",
    pt: "Ola, sou o Imotara. Estou aqui com voce.",
    ru: "Привет, я Имотара. Я здесь рядом с тобой.",
    id: "Halo, saya Imotara. Saya di sini bersamamu.",
    he: "שלום, אני אימוטרה. אני כאן איתך.",
    de: "Hallo, ich bin Imotara. Ich bin fuer dich da.",
    ja: "こんにちは、私はイモタラです。ここにいますよ。",
};

// ── Gender / novelty voice matching (native TTS fallback only) ────────────────
// Mirrors imotaraapp/src/app/settings/page.tsx's speakPreview() patterns so the
// Male/Female preview setting isn't silently ignored when native TTS is used,
// and no OEM "novelty" voice is picked ahead of a normal-sounding one.

const FEMALE_PAT = /\b(female|woman|girl|samantha|victoria|karen|moira|tessa|fiona|zira|aria|jenny|emily|nancy|lisa|kate|susan|natasha|anna|ava|allison|noelle|zoe|olivia|heather|monica|serena|vicki|hazel|lekha|veena|damayanti|kanya)\b/i;
const MALE_PAT   = /\b(male|man|alex|tom|daniel|liam|david|james|mark|richard|aaron|evan|bruce|gordon|lee|rishi|aarav|hemant|kabir)\b/i;
// Voice names must never appear in both MALE_PAT/FEMALE_PAT and this list —
// the novelty filter has to win, always (see web's fix for why).
const NOVELTY_VOICE_PAT = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|eddy|flo|fred|good news|grandma|grandpa|hysterical|jester|junior|kathy|organ|pipe organ|princess|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i;

// ── State ─────────────────────────────────────────────────────────────────────

let _speakingId:  string | null          = null;
let _soundObject: Audio.Sound | null     = null;
let _fetchAbort:  AbortController | null = null; // cancels in-flight TTS API fetch(es)
let _generation                          = 0;    // bumped on stop/supersede — chunk loops check this to bail out
let _resolveCurrentChunk: (() => void) | null = null; // lets stopAll() unstick an in-flight chunk-playback await

// ── Native voice availability ─────────────────────────────────────────────────

let _voiceCache: Speech.Voice[] | null = null;

/**
 * 🔴 A promise that NEVER SETTLES is not caught by try/catch.
 *
 * `Speech.getAvailableVoicesAsync()` and `Speech.isSpeakingAsync()` both go
 * through Android's TextToSpeech service. When nothing is bound to that
 * service the bridge call can simply never come back — not reject, never
 * return — so `await` parks forever and every terminal callback below becomes
 * unreachable.
 *
 * Proven on an emulator 2026-10-09 by disabling the TTS engine
 * (`pm disable-user com.google.android.tts`) and tapping the speaker:
 *
 *     W TextToSpeech: isSpeaking failed: not bound to TTS engine
 *     I ReactNativeJS: [mobileTTS] TTS_ADVANCED gate closed — using native device voice
 *     ← and then nothing, ever. No onStart, no onDone, no onUnavailable.
 *
 * The speaker button span for as long as the screen stayed open. ⚠️ This is a
 * REAL device case, not just an emulator one: plenty of budget Android
 * handsets ship without Google TTS or with it disabled.
 */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<{ value: T; timedOut: boolean }> {
    return new Promise((resolve) => {
        let done = false;
        const t = setTimeout(() => {
            if (done) return;
            done = true;
            resolve({ value: fallback, timedOut: true });
        }, ms);
        p.then(
            (value) => { if (done) return; done = true; clearTimeout(t); resolve({ value, timedOut: false }); },
            ()      => { if (done) return; done = true; clearTimeout(t); resolve({ value: fallback, timedOut: true }); },
        );
    });
}

/** Listing voices is a local query — if it has not answered by now it never will. */
const VOICE_LIST_TIMEOUT_MS = 3_000;

async function getNativeVoices(): Promise<Speech.Voice[]> {
    if (_voiceCache) return _voiceCache;
    const { value, timedOut } = await withTimeout(
        Speech.getAvailableVoicesAsync(), VOICE_LIST_TIMEOUT_MS, [] as Speech.Voice[],
    );
    // ⚠️ Do NOT cache a timeout. The cache lives for the whole session, so
    // caching an empty list because the engine was briefly unbound would
    // silently disable every voice until the app restarts. A real empty list
    // is worth caching; a failure to answer is not.
    if (timedOut) {
        console.warn("[mobileTTS] voice list did not answer — treating as no voices for this attempt");
        return [];
    }
    _voiceCache = value;
    return _voiceCache;
}

async function hasNativeVoice(lang: string): Promise<boolean> {
    const bcp47    = toBCP47(lang);
    const langBase = bcp47.split("-")[0];
    const voices   = await getNativeVoices();
    return voices.some(
        v => v.language === bcp47
          || v.language.startsWith(langBase + "-")
          || v.language === langBase,
    );
}

/**
 * Picks a native voice identifier matching the requested gender for the given
 * language, excluding novelty voices from the fallback pool. `confident` is
 * true only when a voice is explicitly tagged with the requested gender —
 * callers should apply a pitch correction when it's false, because the
 * fallback voice (whatever the engine lists first) may not actually match
 * the requested gender by ear even though nothing marks it as the opposite.
 */
async function pickNativeVoice(gender: string | undefined, lang: string): Promise<{ id?: string; confident: boolean }> {
    const voices = await getNativeVoices();
    if (voices.length === 0) return { id: undefined, confident: false };

    const bcp47    = toBCP47(lang);
    const langBase = bcp47.split("-")[0];
    const nm       = (v: Speech.Voice) => v.name.toLowerCase();
    // Some Android TTS engines (e.g. Samsung's) encode gender directly in the
    // voice identifier instead of a human name — "en-IN-SMTf00" (female),
    // no "SMTm" counterpart may even be installed. MALE_PAT/FEMALE_PAT alone
    // never match these, silently making gender-matching a no-op and always
    // falling back to pool[0] (whatever that engine happens to list first).
    const isMaleV  = (v: Speech.Voice) => MALE_PAT.test(nm(v)) || /smt_?m\d*$/i.test(v.identifier ?? "");
    const isFemV   = (v: Speech.Voice) => FEMALE_PAT.test(nm(v)) || /smt_?f\d*$/i.test(v.identifier ?? "");
    const isNovelty = (v: Speech.Voice) => NOVELTY_VOICE_PAT.test(nm(v));

    const langPool = voices.filter(
        v => v.language === bcp47 || v.language.startsWith(langBase + "-") || v.language === langBase,
    );
    const langSrc    = langPool.length > 0 ? langPool : voices;
    const nonNovelty = langSrc.filter(v => !isNovelty(v));
    const pool       = nonNovelty.length > 0 ? nonNovelty : langSrc;

    if (gender === "male") {
        const matched = pool.find(isMaleV);
        if (matched) return { id: matched.identifier, confident: true };
        return { id: (pool.find(v => !isFemV(v)) ?? pool[0])?.identifier, confident: false };
    }
    const matched = pool.find(isFemV);
    if (matched) return { id: matched.identifier, confident: true };
    return { id: (pool.find(v => !isMaleV(v)) ?? pool[0])?.identifier, confident: false };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Strip markdown formatting so Azure TTS reads clean prose, not asterisks and dashes. */
export function stripMarkdown(text: string): string {
    return text
        .replace(/\*\*(.+?)\*\*/gs, "$1")   // **bold**
        .replace(/\*(.+?)\*/gs,     "$1")   // *italic*
        .replace(/^#{1,6}\s+/gm,    "")     // # headings
        .replace(/^[-*+]\s+/gm,     "")     // - list items
        .replace(/`(.+?)`/gs,       "$1")   // `code`
        .replace(/\[(.+?)\]\(.+?\)/g, "$1") // [link](url)
        .replace(/\n{3,}/g,         "\n\n") // collapse excess blank lines
        .trim();
}

function apiBase(): string {
    const url = process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL ?? "https://imotaraapp.vercel.app";
    return url.endsWith("/") ? url.slice(0, -1) : url;
}

async function stopAll(): Promise<void> {
    _generation++; // invalidates any in-flight speakMessage chunk loop
    _fetchAbort?.abort();
    _fetchAbort = null;
    Speech.stop();
    unloadPreparedSounds();
    if (_soundObject) {
        await _soundObject.unloadAsync().catch(() => {});
        _soundObject = null;
    }
    if (_resolveCurrentChunk) {
        const resolve = _resolveCurrentChunk;
        _resolveCurrentChunk = null;
        resolve(); // wake up a chunk loop that's mid-`await playChunkAndWait(...)`
    }
    _speakingId = null;
}

/**
 * Splits text into sentence-sized chunks so speakMessage can pipeline
 * fetch+playback: the first chunk is capped small so speech starts as soon
 * as Azure returns the first sentence, instead of waiting for the whole
 * reply to synthesize. Later chunks are capped larger to limit round trips
 * on long replies. A short reply naturally produces just one chunk.
 */
export function splitIntoSpeechChunks(text: string, firstMax = 110, restMax = 240): string[] {
    // Terminators: Latin . ! ? — Devanagari (hi/mr/bn etc.) । — Urdu ۔ —
    // Arabic ؟ — CJK ideographic 。 and fullwidth ！？ (zh/ja).
    const sentences = text.match(/[^.!?।۔؟。！？]+[.!?।۔؟。！？]*\s*/g) ?? [text];
    const chunks: string[] = [];
    let current = "";
    for (const sentence of sentences) {
        const limit = chunks.length === 0 ? firstMax : restMax;
        if (current && current.length + sentence.length > limit) {
            chunks.push(current.trim());
            current = sentence;
        } else {
            current += sentence;
        }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks.length > 0 ? chunks : [text];
}

/**
 * 🔑 PLAY-WHILE-DOWNLOADING (Option A, owner 13 Dec 2026).
 *
 * The HD voices (bn hi ta te kn) start sending audio in ~0.5 s but take 2–11 s to FINISH a clip, and
 * the old path waited for the whole clip before the first sound. Now the app asks the server for a
 * short-lived sealed link (same body, same checks, `?ticket=1`) and hands that link to the player,
 * which starts as soon as the first bytes arrive.
 * 🔑 FIRST CLIP OF A REPLY ONLY (chunkIndex 0) — the one the person is waiting on. Later clips are
 *   downloaded ahead while earlier ones play (gapless today); streaming them adds risk, not speed.
 *   Measured on Apple's player (13 Dec): it starts after ~30 KB or at the clip's end, so the first-
 *   clip gain there is ~0.3–0.9 s; Android's player needs less data.
 *
 * ⚖️ Same voice, same words, same speed — only WHEN playback starts changes. Every failure of the new
 * path falls back to the old one for that chunk (download, then play), so it can never cost a reply:
 *   • an older server ignores `?ticket` and answers with audio ⇒ used as-is (content-type check);
 *   • ticket refused (413 long text / 503 / 404 / 405) ⇒ plain POST;
 *   • the player cannot open the link ⇒ plain POST.
 * ⛔ 429 (quota) and other errors are NOT retried — they throw exactly as before.
 * 🔴 The server can switch tickets off (it then just answers with audio) — no app release needed.
 */
async function fetchChunkAudio(
    text: string,
    lang: string,
    gender: string | undefined,
    accessToken: string | undefined,
    signal: AbortSignal,
    emotion?: string,
    chunkIndex?: number,
    speed?: number,
): Promise<ChunkAudio> {
    const gen = _generation;   // a stop/supersede bumps it — a clip that loads after that is dropped
    const plain = () => fetchChunkAudioPlain(text, lang, gender, accessToken, signal, emotion, chunkIndex, speed);
    if (chunkIndex !== 0) return plain();
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
    const res = await fetch(
        `${apiBase()}/api/tts?ticket=1`,
        { method: "POST", headers, body: JSON.stringify({
            text, lang, gender: gender ?? "neutral",
            ...(emotion ? { emotion } : {}),
            ...(typeof chunkIndex === "number" ? { chunkIndex } : {}),
            ...(typeof speed === "number" && isFinite(speed) ? { speed } : {}),
        }), signal },
    );
    const type = res.headers?.get?.("content-type") ?? "";
    if (res.ok && !/application\/json/i.test(type)) {
        // An older server (or tickets switched off): this IS the audio, exactly as the plain path.
        const speedApplied = res.headers?.get?.("x-imotara-speed") === "applied";
        return { buf: await res.arrayBuffer(), speedApplied };
    }
    if (!res.ok) {
        if (TICKET_FALLBACK_STATUSES.has(res.status)) return plain();
        throw new Error(`TTS API ${res.status}`);
    }
    let url: string | undefined;
    let speedApplied = false;
    try {
        const j = (await res.json()) as { url?: unknown; speedApplied?: unknown };
        if (typeof j.url === "string" && j.url.startsWith("/api/tts?t=")) url = j.url;
        speedApplied = j.speedApplied === true;
    } catch { /* malformed — plain path below */ }
    if (!url) return plain();
    if (signal.aborted) throw abortError();
    let sound: Audio.Sound;
    try {
        // Loads (first bytes buffered) but does not play — the clip before it may still be playing.
        ({ sound } = await Audio.Sound.createAsync(
            { uri: `${apiBase()}${url}` },
            { shouldPlay: false, rate: devicePlaybackRate(speed ?? 0.95, speedApplied), shouldCorrectPitch: devicePlaybackRate(speed ?? 0.95, speedApplied) !== 1.0, volume: 1.0 },
        ));
    } catch (e) {
        if (signal.aborted) throw abortError();
        console.warn("[mobileTTS] streamed clip did not open — downloading it instead:", e);
        return plain();
    }
    if (signal.aborted || gen !== _generation) {
        sound.unloadAsync().catch(() => {});
        throw abortError();
    }
    _preparedSounds.add(sound);
    return { sound, speedApplied };
}

/** Ticket answers that mean "use the old path for this chunk", not "the voice failed". */
const TICKET_FALLBACK_STATUSES = new Set([404, 405, 413, 503]);

function abortError(): Error {
    const e = new Error("Aborted");
    e.name = "AbortError";
    return e;
}

/** Loaded-but-not-yet-played clips. stopAll()/stopSpeaking() unload them so none plays later. */
const _preparedSounds = new Set<Audio.Sound>();
function unloadPreparedSounds(): void {
    for (const s of _preparedSounds) s.unloadAsync().catch(() => {});
    _preparedSounds.clear();
}

async function fetchChunkAudioPlain(
    text: string,
    lang: string,
    gender: string | undefined,
    accessToken: string | undefined,
    signal: AbortSignal,
    emotion?: string,
    // 🔑 WHICH CHUNK OF THE REPLY THIS IS. The anonymous daily quota counts
    // requests, and a reply is 3-4 requests — so "15 a day" delivered three
    // to five spoken replies, after which the voice silently became the
    // device one. Reported 2026-10-10. The server now counts only chunk 0,
    // making the limit mean replies.
    //
    // ⚖️ Omitting it is SAFE, not cheaper: the server counts a request with
    // no chunkIndex exactly as before, which is what every build already in
    // the wild does.
    chunkIndex?: number,
    // Option A (owner, 13 Dec 2026): the person's voice speed, spoken by AZURE. Stretching the finished
    // audio on the phone (0.95× by default, iOS time-domain) is what made the voice sound metallic.
    speed?: number,
): Promise<{ buf: ArrayBuffer; speedApplied: boolean }> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
    const res = await fetch(
        `${apiBase()}/api/tts`,
        { method: "POST", headers, body: JSON.stringify({
            text, lang, gender: gender ?? "neutral",
            ...(emotion ? { emotion } : {}),
            ...(typeof chunkIndex === "number" ? { chunkIndex } : {}),
            ...(typeof speed === "number" && isFinite(speed) ? { speed } : {}),
        }), signal },
    );
    if (!res.ok) throw new Error(`TTS API ${res.status}`);
    // ⚖️ Only a server that SAYS it applied the speed gets unstretched playback. An older server ignores
    // `speed`, never sends the header, and the device keeps stretching exactly as before.
    const speedApplied = res.headers?.get?.("x-imotara-speed") === "applied";
    return { buf: await res.arrayBuffer(), speedApplied };
}

export type ChunkAudio =
    | { buf: ArrayBuffer; speedApplied: boolean; sound?: undefined }
    | { sound: Audio.Sound; speedApplied: boolean; buf?: undefined };

/** Plays one chunk either way it arrived: a loaded streaming clip, or downloaded bytes via a file. */
function playChunkAudio(audio: ChunkAudio, fileName: string, rate: number, onStart?: () => void): Promise<void> {
    if (audio.sound) return playPreparedAndWait(audio.sound, onStart);
    const file = new File(Paths.cache, fileName);
    // ⚠️ SDK 58: File.write() became async — writeSync keeps "file complete before playback".
    file.writeSync(new Uint8Array(audio.buf));
    return playChunkAndWait(file, rate, onStart);
}

/**
 * Same contract as playChunkAndWait, for a clip already loaded from the sealed link: resolves when it
 * finishes, or when stopAll() unsticks it.
 * 🔴 A STREAM CAN STALL (network drops mid-clip) — a downloaded file never could. Without a guard the
 * reply would hang silently forever. If the position stops moving for STALL_MS while not finished,
 * this rejects, and the caller's existing fallback speaks the rest in the device voice.
 */
const STALL_MS = 10_000;
function playPreparedAndWait(sound: Audio.Sound, onStart?: () => void): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        _resolveCurrentChunk = resolve;
        _preparedSounds.delete(sound);
        let lastPos = -1;
        let lastMove = Date.now();
        let done = false;
        const finish = (err?: unknown) => {
            if (done) return;
            done = true;
            clearInterval(watchdog);
            sound.unloadAsync()
                .catch(() => {})
                .finally(() => {
                    if (_soundObject === sound) _soundObject = null;
                    if (_resolveCurrentChunk === resolve) _resolveCurrentChunk = null;
                    if (err) reject(err); else resolve();
                });
        };
        const watchdog = setInterval(() => {
            if (_resolveCurrentChunk !== resolve) { finish(); return; }   // stopped from outside
            if (Date.now() - lastMove > STALL_MS) finish(new Error("streamed clip stalled"));
        }, 1000);
        (async () => {
            try {
                await Audio.setAudioModeAsync({
                    allowsRecordingIOS:         false,
                    playsInSilentModeIOS:       true,
                    playThroughEarpieceAndroid: false,
                    staysActiveInBackground:    false, // #227
                });
                _soundObject = sound;
                sound.setOnPlaybackStatusUpdate((status) => {
                    if (!status.isLoaded) return;
                    if (status.positionMillis !== lastPos) { lastPos = status.positionMillis; lastMove = Date.now(); }
                    if (status.didJustFinish) finish();
                });
                lastMove = Date.now();
                await sound.playAsync();
                onStart?.();
            } catch (err) {
                finish(err);
            }
        })();
    });
}

/** The device playback rate for one chunk: 1.0 when Azure already spoke at the chosen speed. */
export function devicePlaybackRate(chosenRate: number, speedApplied: boolean): number {
    if (speedApplied) return 1.0;
    return isFinite(chosenRate) ? chosenRate : 0.95;
}

/**
 * Plays one chunk's audio file and resolves when it finishes naturally, or
 * when stopAll() unsticks it. Deletes the file once playback is done with it
 * — the two alternating filenames already bound total storage, but the file
 * should still be removed rather than left for the next overwrite.
 */
function playChunkAndWait(file: File, rate: number, onStart?: () => void): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        _resolveCurrentChunk = resolve;
        (async () => {
            try {
                await Audio.setAudioModeAsync({
                    allowsRecordingIOS:         false,
                    playsInSilentModeIOS:       true,
                    playThroughEarpieceAndroid: false,
                    // #227: false — Apple rejected 1.7.7 (2.5.4): no background audio mode, replies play only while open.
                    staysActiveInBackground:    false,
                });
                const { sound } = await Audio.Sound.createAsync(
                    { uri: file.uri },
                    // shouldCorrectPitch: without it, expo-av's default resampling shifts
                    // pitch along with speed — a 0.95x rate doesn't just slow the voice,
                    // it drops it ~0.9 semitone, shifting formants and reading as a
                    // slightly different, "off" voice. Azure's own audio is already at
                    // the correct pitch; only the rate should change on playback.
                    // Option A: at exactly 1.0 there is nothing to correct — no time-stretch at all.
                    { shouldPlay: true, rate: isFinite(rate) ? rate : 0.95, shouldCorrectPitch: rate !== 1.0, volume: 1.0 },
                );
                _soundObject = sound;
                onStart?.();
                sound.setOnPlaybackStatusUpdate((status) => {
                    if (!status.isLoaded) return;
                    if (status.didJustFinish) {
                        sound.unloadAsync()
                            .catch(() => {})
                            .finally(() => {
                                try { file.delete(); } catch {}
                                if (_soundObject === sound) _soundObject = null;
                                if (_resolveCurrentChunk === resolve) _resolveCurrentChunk = null;
                                resolve();
                            });
                    }
                });
            } catch (err) {
                try { file.delete(); } catch {}
                if (_resolveCurrentChunk === resolve) _resolveCurrentChunk = null;
                reject(err);
            }
        })();
    });
}

/**
 * Synthesizes arbitrary text via the same dynamic Azure Neural TTS endpoint
 * `speakMessage()` uses for chat, instead of a fixed pre-generated MP3. Used
 * by the preview when native TTS can't confidently produce the requested
 * gender AND a custom name needs to be spoken — Azure's neural voices are
 * reliably gendered where some OEM native TTS voices are not (see
 * pickNativeVoice's `confident` flag), so this gets both a correct gender
 * and the actual custom name, unlike the static "Imotara"-only preview MP3.
 */
async function synthesizeViaAzure(text: string, lang: string, gender: string | undefined, onDone?: () => void, rate = 0.95, accessToken?: string): Promise<void> {
    _fetchAbort?.abort();
    const abort = new AbortController();
    _fetchAbort = abort;
    const timer = setTimeout(() => abort.abort(), 20_000);

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;

    let res: Response;
    try {
        res = await fetch(
            `${apiBase()}/api/tts`,
            { method: "POST", headers, body: JSON.stringify({ text: stripMarkdown(text), lang, gender: gender ?? "neutral" }), signal: abort.signal },
        );
    } finally {
        clearTimeout(timer);
    }

    if (_fetchAbort !== abort) throw new Error("aborted");
    _fetchAbort = null;

    if (!res.ok) throw new Error(`TTS API ${res.status}`);
    const arrayBuf = await res.arrayBuffer();
    const file     = new File(Paths.cache, "imotara_tts_preview.mp3");
    // ⚠️ SDK 58: File.write() became async — writeSync keeps "file complete before playback".
    file.writeSync(new Uint8Array(arrayBuf));
    await playSound(file.uri, () => { try { file.delete(); } catch {} onDone?.(); }, rate);
}

async function playSound(uri: string, onDone?: () => void, rate = 0.95): Promise<void> {
    await Audio.setAudioModeAsync({
        allowsRecordingIOS:         false,
        playsInSilentModeIOS:       true,
        playThroughEarpieceAndroid: false, // loudspeaker, not earpiece
        staysActiveInBackground:    false, // #227: no background audio (Apple 2.5.4); plays while the app is open
    });
    const { sound } = await Audio.Sound.createAsync(
        { uri },
        // shouldCorrectPitch: see playChunkAndWait's identical fix above — without
        // it, the playback rate also shifts pitch, not just speed.
        { shouldPlay: true, rate: isFinite(rate) ? rate : 0.95, shouldCorrectPitch: true, volume: 1.0 },
    );
    _soundObject = sound;
    sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish) {
            sound.unloadAsync().catch(() => {});
            _soundObject = null;
            _speakingId  = null;
            onDone?.();
        }
    });
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Plays `text` with the on-device voice engine — shared by the Free-tier gate and the Azure-failure fallback below. */
async function playNativeFallback(
    text: string,
    lang: string,
    rate: number,
    pitch: number,
    onDone?: () => void,
    onStart?: () => void,
    // Fires instead of speaking when the device has no installed voice for
    // `lang` — some Android TTS engines (notably Samsung's) silently produce
    // no sound at all in this case rather than erroring or falling back to a
    // different language, so callers need an explicit signal to tell the
    // user rather than leaving them staring at a silently-reset UI.
    onUnavailable?: () => void,
): Promise<void> {
    if (!(await hasNativeVoice(lang))) {
        onUnavailable?.();
        _speakingId = null;
        onDone?.();
        return;
    }
    // Ensure audio plays even in silent mode before using native TTS
    await Audio.setAudioModeAsync({
        allowsRecordingIOS:         false,
        playsInSilentModeIOS:       true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground:    false,
    }).catch(() => {});
    onStart?.();
    Speech.speak(text, {
        language: toBCP47(lang),
        pitch:    isFinite(pitch) ? pitch : 1.0,
        rate:     isFinite(rate) ? rate : 0.95,
        onDone:  () => { _speakingId = null; onDone?.(); },
        onError: () => { _speakingId = null; onDone?.(); },
    });
}

/**
 * Speak a chat message aloud.
 * Uses native TTS when available, calls /api/tts for languages not on the device.
 * Toggling the same messageId stops playback.
 */
export async function speakMessage(
    messageId: string,
    text: string,
    gender: string | undefined,
    lang: string = "en",
    onDone?: () => void,
    rate = 0.95,
    pitch = 1.0,
    accessToken?: string,
    // Fires the moment audio actually starts (first chunk playing, or native
    // fallback engaged) — distinct from onDone, so callers can show a
    // "preparing voice…" state during the network+synthesis wait instead of
    // a misleading "now speaking" state that shows before any sound plays.
    onStart?: () => void,
    // Gate for Azure Neural TTS (the TTS_ADVANCED feature — Plus and above).
    // Defaults to true so existing callers that don't pass it keep today's
    // behavior; ChatScreen passes the real gate result for the chat speaker
    // button specifically.
    useNeuralVoice: boolean = true,
    // Fires when playback falls back to the on-device voice AND the device
    // has no installed voice for the message's language — see
    // playNativeFallback's doc comment for why this needs to be explicit
    // rather than inferred from silence.
    onUnavailable?: () => void,
    // The USER's detected emotional state (canonical 8-value vocabulary from
    // web's src/types/history.ts — this module stays type-agnostic so it can
    // accept the same plain-string values without importing that type),
    // forwarded to /api/tts for emotion-aware delivery — a named Azure style
    // for the 9 languages with real style-capable voices, or a small prosody
    // rate/pitch nudge for the other 13 (see resolveStyle()/resolveProsody()
    // in voices.ts). Callers passing mobile's own local emotion labels
    // ("stressed", "angry", etc.) must normalize to the canonical vocabulary
    // first — see mapUserEmotionForTTS() in ChatScreen.tsx — this function
    // does not translate them itself.
    emotion?: string,
    // 🔴 Fires when the GOOD voice was refused because this identity has used
    // its daily allowance — not because anything is broken.
    //
    // Owner, 2026-10-10: "imotara should request to login for better voice
    // assistance." An anonymous identity gets a daily voice quota; past it,
    // /api/tts answers 429 and playback silently becomes the device voice.
    // That was experienced as the product breaking — faint, badly pronounced,
    // expressionless — with nothing saying why or what to do.
    //
    // ⚠️ Deliberately SEPARATE from onUnavailable, which means "your device
    // has no voice for this language" — a different problem with a different
    // answer. Conflating them would put the wrong advice in front of someone.
    //
    // ⛔ LAST, and optional. Every existing caller passes `emotion`
    // positionally, so inserting it earlier silently retypes their arguments
    // — which is exactly what happened on the first attempt.
    onVoiceQuotaReached?: () => void,
): Promise<void> {
    // ⚠️ Unbounded for the same reason as the voice list, and it was not even
    // in a try/catch: a rejection here threw straight out of speakMessage, and
    // every call site is fire-and-forget, so the spinner stayed up.
    const { value: isSpeaking } = await withTimeout(Speech.isSpeakingAsync(), VOICE_LIST_TIMEOUT_MS, false);
    if (isSpeaking || _soundObject) {
        const wasThis = _speakingId === messageId;
        await stopAll();
        if (wasThis) { onDone?.(); return; }
    }

    _speakingId = messageId;

    // The reply's actual script may not match the passed-in `lang` (the app's
    // static preferredLang setting) — see detectMessageLang's doc comment.
    lang = detectMessageLang(text, lang);

    if (!useNeuralVoice) {
        // Free tier — device voice only, matching the TTS_ADVANCED gate.
        console.log("[mobileTTS] TTS_ADVANCED gate closed — using native device voice");
        await playNativeFallback(text, lang, rate, pitch, onDone, onStart, onUnavailable);
        return;
    }

    const myGen      = ++_generation;
    const controller = new AbortController();
    _fetchAbort      = controller;
    // Per-chunk-fetch ceiling — NOT a ceiling on the whole sequence. A long
    // reply legitimately takes longer in total (many chunks, each played in
    // full before the next starts), but any single chunk's own fetch — a
    // few hundred characters over the network — should still complete
    // quickly; only that is worth aborting on. Each fetch now arms and
    // disarms its own independent timer (rather than one shared `timer`
    // variable) since up to PREFETCH_DEPTH fetches can be in flight at once
    // — a shared timer would only ever track the most recent one.
    const CHUNK_FETCH_TIMEOUT_MS = 20_000;
    // 🔴 Did OUR OWN timer fire the abort, rather than the person pressing stop?
    //
    // Both end up as the same `AbortError` on the same controller, and the
    // catch below used to treat every AbortError as "user pressed stop" and
    // return in silence. A user stop is in fact already handled one line
    // earlier by the `myGen !== _generation` check — stopAll() and
    // stopSpeaking() BOTH bump _generation before aborting — so the only
    // thing that ever reached that branch was this 20s timeout.
    //
    // The result: a slow chunk fetch gave 20s of spinner and then NOTHING.
    // No sound, no native fallback, no onDone, no error. The speaker button
    // span forever, because the caller clears its "preparing" state from
    // onStart/onDone and neither one ever fired.
    let timedOut = false;
    // 🔴 EACH FETCH GETS ITS OWN CONTROLLER. The timer was already per-fetch —
    // the comment above explains why — but every chunk still shared ONE
    // AbortController, so the timer firing for chunk 1 aborted chunk 2, which
    // PREFETCH_DEPTH=2 guarantees is already in flight, and then left the
    // signal permanently aborted so chunks 3, 4, 5… failed instantly. One slow
    // chunk killed the whole remaining reply. (U2 of the 2026-10-09 audit.)
    //
    // ⚠️ The child MUST still follow the shared controller, or stopAll() and
    // stopSpeaking() would stop cancelling in-flight requests — trading a
    // wedged reply for a mic that records while the app is still talking.
    //
    // 🔑 Same shape as web's armedSignal() (chat/page.tsx), deliberately: web
    // was given this pattern tonight precisely so it would not inherit this
    // bug, and the two platforms should not drift again.
    const armedFetchOnce = (chunkText: string, chunkIndex: number): Promise<ChunkAudio> => {
        const child = new AbortController();
        const onParentAbort = () => child.abort();
        if (controller.signal.aborted) child.abort();
        else controller.signal.addEventListener("abort", onParentAbort);
        const t = setTimeout(() => { timedOut = true; child.abort(); }, CHUNK_FETCH_TIMEOUT_MS);
        return fetchChunkAudio(chunkText, lang, gender, accessToken, child.signal, emotion, chunkIndex, rate)
            .finally(() => {
                clearTimeout(t);
                controller.signal.removeEventListener("abort", onParentAbort);
            });
    };

    /**
     * 🔴 ONE RETRY ON OUR OWN TIMEOUT, BEFORE SURRENDERING THE GOOD VOICE.
     *
     * Reported from a physical iPhone 2026-10-10: the FIRST tap on the
     * speaker produced an almost inaudible reply, and tapping again gave a
     * loud, correct one. The device log says exactly why:
     *
     *   08:09:32  speakMessage start lang=en textLen=514 chunks=3
     *   08:09:53  Azure TTS failed, falling back to native: AbortError   <- 21s
     *   08:10:28  speakMessage start lang=en   (the person pressing again)
     *   08:10:31  chunk 1/3 fetched in 2806ms                            <- 2.8s
     *
     * A cold Vercel function plus Azure synthesis exceeded the 20s ceiling,
     * so the first play fell back to the DEVICE voice — quieter, flatter, and
     * not the companion's gender. The second attempt hit a warm function and
     * took 2.8 seconds.
     *
     * 🔑 The person had already found the fix by hand: press it again. This
     * does that once, automatically, because by then the function is warm —
     * which is precisely why their second press worked.
     *
     * ⛔ ONLY on our own timeout. A user stop bumps _generation and is
     * handled before this; an HTTP error means the server answered and would
     * answer the same way again, so retrying it would only add latency to a
     * genuine outage.
     *
     * ⚖️ Worst case is one extra wait before the native fallback that used to
     * happen at 20s. Reply quality is the protected surface here, and the
     * device voice is the degraded outcome this exists to avoid.
     */
    const armedFetch = async (chunkText: string, chunkIndex: number): Promise<ChunkAudio> => {
        try {
            return await armedFetchOnce(chunkText, chunkIndex);
        } catch (err) {
            // Not our timer, or the turn is already over — do not retry.
            if (!timedOut || myGen !== _generation || controller.signal.aborted) throw err;
            console.warn(
                `[mobileTTS] chunk fetch hit the ${CHUNK_FETCH_TIMEOUT_MS}ms ceiling ` +
                `(cold start?) — retrying once before dropping to the device voice`,
            );
            timedOut = false;   // the retry gets its own verdict
            // ⚠️ Same index: a retry is the SAME chunk of the SAME reply, so it
            // must not be counted as a second reply against the quota.
            return await armedFetchOnce(chunkText, chunkIndex);
        }
    };

    // Stage timings. "TTS takes 30-40 seconds" (intern feedback item A) was
    // reported without any way to tell WHICH stage was slow, and the answer
    // needs a real device — the emulator's network and audio stack are not a
    // fair proxy. These logs make that session a reading exercise rather than
    // an exploratory one: filter logcat for [mobileTTS].
    const tSpeakStart = Date.now();

    // 🔴 LEAVE THE RECORDING ROUTE **BEFORE** THE FIRST SOUND IS FETCHED.
    //
    // Reported from a physical iPhone 2026-10-10, two symptoms, one cause:
    //   "only first time pressing the speaker is always very faint to hear"
    //   "during the reading of the whole text, the voice is getting changed
    //    in the midway"
    //
    // The person had SPOKEN first. Voice input leaves the iOS audio session in
    // playAndRecord, and iOS routes playback in that category to the RECEIVER
    // (the earpiece) — which is exactly "very faint" with the volume at
    // maximum. playChunkAndWait does set allowsRecordingIOS:false, but it does
    // so immediately before createAsync, giving iOS no time to move the route,
    // so chunk 1 comes out of the earpiece. By a later chunk the switch has
    // landed and the speaker takes over — heard as the voice CHANGING
    // mid-message, which is the second symptom.
    //
    // 🔑 Doing it here, before the first network fetch, gives the route the
    // whole synthesis wait (~2.8s measured on that device) to settle. The
    // per-chunk call stays as a guard for anything that re-enters recording
    // mid-reply; this one makes the FIRST chunk right.
    //
    // ⛔ Never throws: audio mode is a best-effort hint, and failing to set it
    // must not cost the person their reply.
    await Audio.setAudioModeAsync({
        allowsRecordingIOS:         false,
        playsInSilentModeIOS:       true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground:    false, // #227: no background audio (Apple 2.5.4)
    }).catch(() => {});
    // 🔑 The SETTLE GAP, which is the whole point of doing this here. iOS
    // moves the output route asynchronously, so what matters is how long it
    // gets before the first sound. Pair this with "TIME TO FIRST SOUND"
    // below: that difference is the settle time the route actually had.
    //
    // ⚠️ This cannot be verified from a simulator — it has no earpiece, so
    // AVAudioSession routing is not emulated at all. The numbers are the
    // closest thing to evidence available without a person listening.
    console.log(`[mobileTTS] left recording route at +${Date.now() - tSpeakStart}ms`);

    let cleanText = stripMarkdown(text);
    // Romanized-Indic-input TTS pronunciation fix — see
    // transliterateIfNeeded's doc comment above. Runs once here, before
    // chunking, not per chunk.
    const tTranslitStart = Date.now();
    cleanText = await transliterateIfNeeded(cleanText, lang, accessToken, controller.signal);
    const translitMs = Date.now() - tTranslitStart;
    const chunks = splitIntoSpeechChunks(cleanText);
    console.log(`[mobileTTS] speakMessage start lang=${lang} textLen=${text.length} chunks=${chunks.length} transliterate=${translitMs}ms`);
    // How many chunks fully finished playing before any failure — the
    // native-fallback call below must only speak what's LEFT, not the whole
    // message again. Only incremented after playChunkAndWait resolves, so a
    // chunk whose playback itself errors is correctly treated as unheard and
    // included in the fallback range, not skipped.
    let playedChunks = 0;

    // Always use Azure Neural TTS — native Speech.speak() ignores gender,
    // so the companion voice setting would be silently overridden by the device default.
    try {
        // Prefetch depth 2, not 1: a single Azure voice (e.g. the newer
        // MAI-Voice-2 family used for en/hi/zh/fr/pt/ru/de/es) can take ~3s
        // to synthesize a short chunk — longer than that chunk's own
        // playback duration — so a 1-chunk lookahead sometimes ran dry
        // mid-reply, producing an audible pause before the next sentence
        // (reported by a user, 2026-08-15). A 2-deep queue gives each fetch
        // roughly two chunks' worth of playback time to land instead of
        // one; live-tested against real MAI-Voice-2 latency and confirmed
        // it fully closes the gap for every chunk after the first (the
        // first chunk's wait is the expected "preparing" delay before
        // speech starts at all, not a between-sentence pause).
        const PREFETCH_DEPTH = 2;
        const queue: Promise<ChunkAudio>[] = [];
        for (let i = 0; i < Math.min(PREFETCH_DEPTH, chunks.length); i++) {
            queue.push(armedFetch(chunks[i], i));
        }

        for (let i = 0; i < chunks.length; i++) {
            if (myGen !== _generation) return; // stopped/superseded

            const t0  = Date.now();
            const audio = await queue.shift()!;
            console.log(`[mobileTTS] chunk ${i + 1}/${chunks.length} fetched in ${Date.now() - t0}ms ${audio.sound ? "streaming" : `bytes=${audio.buf.byteLength}`}`);

            if (myGen !== _generation) return;

            const nextIndex = i + PREFETCH_DEPTH;
            if (nextIndex < chunks.length) queue.push(armedFetch(chunks[nextIndex], nextIndex));

            // Alternate filenames so writing the prefetched next chunk never
            // clobbers the file the previous chunk might still be playing.
            if (i === 0) {
                // The number the complaint is actually about: how long the
                // person waited between the reply landing and hearing anything.
                console.log(`[mobileTTS] TIME TO FIRST SOUND ${Date.now() - tSpeakStart}ms (transliterate=${translitMs}ms)`);
            }
            await playChunkAudio(audio, `imotara_tts_${i % 2}.mp3`, devicePlaybackRate(rate, audio.speedApplied), i === 0 ? onStart : undefined);

            if (myGen !== _generation) return;
            playedChunks = i + 1;
        }

        if (_fetchAbort === controller) _fetchAbort = null;
        _speakingId = null;
        onDone?.();
    } catch (err: unknown) {
        // Each fetch disarms its own timer via .finally() in armedFetch —
        // no shared timer to clean up here.
        if (myGen !== _generation) return; // stopped/superseded — no fallback needed

        // User-initiated stop: abort throws DOMException "AbortError" — don't
        // fall back. ⚠️ ONLY when it was not our own timeout: see `timedOut`.
        // A timed-out fetch is an ordinary failure and must reach the native
        // fallback below, which always fires a terminal callback.
        if (err instanceof Error && err.name === "AbortError" && !timedOut) {
            _speakingId = null;
            return;
        }
        console.warn("[mobileTTS] Azure TTS failed, falling back to native:", err);
        unloadPreparedSounds();   // clips loaded ahead must never play over the device voice
        // Previously always spoke the full original `text` here, so a failure
        // partway through a multi-chunk reply made the fallback repeat
        // already-heard content from the very start (confirmed live 2026-08-14:
        // an Android test hit a mid-reply 429 after 3 of 5 chunks had already
        // played real Azure audio, then native fallback re-read the entire
        // message from the beginning). Speak only the chunks that never
        // successfully played instead.
        // 🔑 A 429 is a RATION, not a fault. Say so, so the person can act on
        // it — signing in removes the limit entirely. Everything else falls
        // through silently as before, because there is nothing useful to say.
        if (err instanceof Error && /\bTTS API 429\b/.test(err.message)) {
            try { onVoiceQuotaReached?.(); } catch { /* never block the fallback */ }
        }
        const remainingText = chunks.slice(playedChunks).join(" ").trim() || text;
        await playNativeFallback(remainingText, lang, rate, pitch, onDone, onStart, onUnavailable);
    }
}

/**
 * Voice preview in settings.
 * Uses static pre-generated Azure MP3s for languages not on the device.
 */
export async function speakPreview(
    gender: string | undefined,
    lang: string = "en",
    name?: string,
    onDone?: () => void,
    accessToken?: string,
): Promise<void> {
    // ⚠️ Bounded for the same reason as speakMessage's — see withTimeout. The
    // settings voice preview could hang on a device with no TTS engine too.
    const { value: isSpeaking } = await withTimeout(Speech.isSpeakingAsync(), VOICE_LIST_TIMEOUT_MS, false);
    if (isSpeaking || _soundObject) {
        await stopAll();
        onDone?.();
        return;
    }

    _speakingId = "preview";

    const effectiveName = name?.trim() || "Imotara";
    const hasCustomName = effectiveName !== "Imotara";
    const wantsCustomSpeech = hasCustomName && lang === "en";

    // English + a custom name is the only case that needs to speak arbitrary
    // text instead of a fixed Azure recording. Check native voice confidence
    // up front: some Android TTS engines (e.g. Samsung's) ship no true male
    // voice at all for English — only female-tagged voices plus "default"
    // voices that are themselves female under the hood — so pitch-shifting
    // can't make them sound male (pitch changes fundamental frequency, not
    // vocal formants).
    const nativeMatch = wantsCustomSpeech ? await pickNativeVoice(gender, lang) : undefined;

    const text = wantsCustomSpeech
        ? `Hi, I'm ${effectiveName}. I'm here with you.`
        : (PREVIEW_TEXT_BY_LANG[lang] ?? PREVIEW_TEXT_BY_LANG["en"]);

    // Native TTS can't confidently produce the requested gender here — try
    // dynamic Azure Neural synthesis first, so the preview gets both the
    // correct gender AND the actual custom name (Azure's neural voices are
    // reliably gendered where native OEM TTS voices are not). This requires
    // sign-in (the endpoint is auth-gated for Azure cost/quota control) —
    // when it's unavailable (signed out, network error), fall back to the
    // static "Imotara"-only Azure MP3 rather than native TTS, because a
    // correct-gender preview that says the wrong name beats a correct-name
    // preview that fails the one thing this whole fix is about (gender).
    if (wantsCustomSpeech && nativeMatch?.confident === false) {
        try {
            await synthesizeViaAzure(text, lang, gender, onDone, 0.95, accessToken);
            return;
        } catch {
            // fall through to the static Azure MP3 below
        }
    }

    // Azure MP3s are fixed recordings that always say "Imotara" — they can't
    // speak a custom name. Used for non-English, when no custom name is set,
    // or when dynamic synthesis above wasn't available: for any non-English
    // language, playing the correct-language MP3 is still far better than
    // only ever speaking an English name-tail, and for English + custom name
    // it still guarantees the requested gender even without dynamic synthesis.
    if (!wantsCustomSpeech || nativeMatch?.confident === false) {
        const genderFile = gender === "male" ? "male" : "female";
        const uri = `${apiBase()}/tts-preview/${lang}-${genderFile}.mp3`;
        try {
            await playSound(uri, onDone);
            return;
        } catch {
            // fall through to native TTS
        }
    }

    // Ensure audio plays even in silent mode before using native TTS
    await Audio.setAudioModeAsync({
        allowsRecordingIOS:         false,
        playsInSilentModeIOS:       true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground:    false,
    }).catch(() => {});

    const { id: voiceId, confident } = nativeMatch ?? await pickNativeVoice(gender, lang);
    // When no voice is explicitly tagged for the requested gender, the
    // fallback voice (whatever the engine lists first) isn't guaranteed to
    // sound like the requested gender at all — some engines (e.g. Samsung's)
    // ship only a female voice per language with no neutral/male option, so
    // "not tagged female" is not proof of sounding male. Shift pitch so
    // Male vs Female are always audibly distinct even on such engines.
    const pitch = confident ? 1.0 : (gender === "male" ? 0.78 : 1.18);

    Speech.speak(text, {
        language: toBCP47(lang),
        voice:    voiceId,
        pitch,
        rate:     0.95,
        onDone:  () => { _speakingId = null; onDone?.(); },
        onError: () => { _speakingId = null; onDone?.(); },
    });
}

export function stopSpeaking(): void {
    // Mirrors stopAll()'s cancellation (bump generation, abort in-flight
    // fetch, wake a hung chunk-playback await) — this is a separate public
    // entry point the UI calls directly, so without the same bookkeeping a
    // chunked speakMessage() loop would hang forever mid-await and its
    // prefetch would keep running after the user thought playback stopped.
    _generation++;
    _fetchAbort?.abort();
    _fetchAbort = null;
    Speech.stop();
    unloadPreparedSounds();
    _soundObject?.unloadAsync().catch(() => {});
    _soundObject = null;
    if (_resolveCurrentChunk) {
        const resolve = _resolveCurrentChunk;
        _resolveCurrentChunk = null;
        resolve();
    }
    _speakingId = null;
}

export function currentSpeakingId(): string | null {
    return _speakingId;
}

// ── Option A (owner, 13 Dec 2026): speak while the reply is still arriving ───────────────────────
//
// Before: the first sound waited for the WHOLE reply, the server's end-of-reply script repair, the
// trailing cards — and only then the first /api/tts fetch. Now the first FINISHED sentence is fetched
// the moment it exists. Rules that keep quality the same (earlySpeech.ts):
//   • only finished sentences, only when nothing so far is something the repair could touch;
//   • the moment anything doubtful appears, early speech stops and the rest waits for the final text;
//   • if nothing was spoken early, finish() hands the final text to speakMessage — the old path, unchanged;
//   • the words spoken are the final reply's words: the remainder is cut from the FINAL text.

export interface StreamingSpeech {
    /** The bubble being spoken (known at the first token). */
    setMessageId(id: string): void;
    /** The reply so far, normalized exactly as the final reply text will be. */
    update(textSoFar: string): void;
    /** The final reply text (= the message's text). Speaks whatever is left; never re-speaks. */
    finish(finalText: string): void;
    /** The streamed reply was thrown away (stream failed) — stop, speak nothing, no callbacks. */
    abandon(): void;
    /** True once any part of this reply was requested early. */
    readonly startedEarly: boolean;
}

export function startStreamingSpeech(o: {
    gender: string | undefined;
    lang: string;              // the person's concrete language setting
    /** The person's own message — tie-breaker for shared scripts (hi/mr, ar/ur, zh/ja). */
    userText?: string;
    rate: number;
    pitch: number;
    accessToken: string | undefined;
    useNeuralVoice: boolean;
    emotion?: string;
    onStart?: () => void;
    onDone?: () => void;
    onUnavailable?: () => void;
    onVoiceQuotaReached?: () => void;
}): StreamingSpeech {
    const FIRST_MAX = 110;   // same caps as splitIntoSpeechChunks
    const REST_MAX = 240;
    const CHUNK_FETCH_TIMEOUT_MS = 20_000;

    let messageId = `stream-${Date.now()}`;
    let text = "";
    let spokenEnd = 0;           // chars of the reply already handed to /api/tts
    let early = o.useNeuralVoice;
    let blocked: string | null = null;
    let started = false;
    let finished = false;
    let abandoned = false;
    let finalText = "";
    let lang = o.lang;           // fixed at the first chunk — one voice for the whole reply
    const userLang = o.userText ? detectMessageLang(o.userText, o.lang) : undefined;
    let myGen = -1;
    let controller: AbortController | null = null;
    let fetchInFlight = false;
    let chunkIndex = 0;
    let failed = false;
    let tStart = 0;
    let needMore = false;        // playback has nothing queued after the clip now playing

    type Item = { p: Promise<ChunkAudio>; end: number };
    const queue: Item[] = [];
    let wake: (() => void) | null = null;
    const signal = () => { const w = wake; wake = null; w?.(); };
    const waitForWork = () => new Promise<void>((r) => { wake = r; });
    let finishedResolve: () => void = () => {};
    const finishedP = new Promise<void>((r) => { finishedResolve = r; });

    const current = () => myGen === _generation && !abandoned;

    /** One fetch with its own 20 s timer, retried once on our own timeout — as in speakMessage. */
    const fetchOne = async (chunk: string, idx: number): Promise<ChunkAudio> => {
        const attempt = () => {
            const child = new AbortController();
            const parent = controller!;
            const onAbort = () => child.abort();
            if (parent.signal.aborted) child.abort(); else parent.signal.addEventListener("abort", onAbort);
            let timedOut = false;
            const t = setTimeout(() => { timedOut = true; child.abort(); }, CHUNK_FETCH_TIMEOUT_MS);
            return fetchChunkAudio(chunk, lang, o.gender, o.accessToken, child.signal, o.emotion, idx, o.rate)
                .catch((e) => { throw Object.assign(e instanceof Error ? e : new Error(String(e)), { timedOut }); })
                .finally(() => { clearTimeout(t); parent.signal.removeEventListener("abort", onAbort); });
        };
        try {
            return await attempt();
        } catch (e) {
            if (!(e as { timedOut?: boolean }).timedOut || !current()) throw e;
            console.warn("[mobileTTS] early chunk hit the 20s ceiling — retrying once");
            return await attempt();
        }
    };

    const request = (chunk: string, end: number) => {
        const idx = chunkIndex++;
        const p = fetchOne(chunk, idx);
        fetchInFlight = true;
        p.then(() => {}, () => {}).finally(() => { fetchInFlight = false; pump(); });
        queue.push({ p, end });
        spokenEnd = end;
        needMore = false;
        signal();
    };

    const begin = () => {
        started = true;
        tStart = Date.now();
        // Same as speakMessage: a reply still playing from before is superseded. stopSpeaking() is the
        // SYNCHRONOUS stop — stopAll()'s tail runs after an await and would clear OUR _speakingId.
        if (_soundObject || _speakingId) stopSpeaking();
        myGen = ++_generation;
        controller = new AbortController();
        _fetchAbort = controller;
        _speakingId = messageId;
        void loop();
    };

    /** Request the next chunk when one is due. */
    const pump = () => {
        if (abandoned || failed || (started && !current())) return;
        if (!finished) {
            if (!early || blocked) return;
            if (started && fetchInFlight) return;    // the next chunk grows while this one is fetched
            const end = nextChunkEnd(text, spokenEnd, chunkIndex === 0 ? FIRST_MAX : REST_MAX);
            if (end <= spokenEnd) return;
            // Fewer joins (each join is a new clip — part of the "broken" sound): after the first chunk,
            // wait for a FULL chunk of finished text, unless playback is about to run dry.
            if (chunkIndex > 0 && !needMore && finishedSentenceEnd(text) - spokenEnd < REST_MAX) return;
            const prefix = text.slice(0, end);
            const detected = detectMessageLang(prefix, o.lang);
            const why = earlySpeechBlocker(prefix, detected, o.lang, userLang);
            if (why) { blocked = why; console.log(`[mobileTTS] early speech paused (${why}) — rest waits for the final text`); return; }
            const chunk = stripMarkdown(text.slice(spokenEnd, end)).trim();
            if (!started) { lang = detected; begin(); }
            if (chunk) request(chunk, end); else { spokenEnd = end; pump(); }
            return;
        }
        // Finished: everything left, at most 2 fetches ahead of playback (speakMessage's depth).
        if (!started) return;
        if (queue.length >= 2 || spokenEnd >= finalText.length) return;
        const rest = finalText.slice(spokenEnd);
        const end = spokenEnd + (nextChunkEnd(rest + " ", 0, REST_MAX) || rest.length);
        const chunk = stripMarkdown(finalText.slice(spokenEnd, Math.min(end, finalText.length))).trim();
        const cut = Math.min(end, finalText.length);
        if (chunk) request(chunk, cut); else { spokenEnd = cut; signal(); pump(); }
    };

    const loop = async () => {
        let playedEnd = 0;
        let first = true;
        try {
            for (;;) {
                if (!current()) return;
                if (queue.length === 0) {
                    if (finished && spokenEnd >= finalText.length) break;
                    await waitForWork();
                    continue;
                }
                const item = queue.shift()!;
                if (queue.length === 0) { needMore = true; pump(); }
                const audio = await item.p;
                if (!current()) { if (audio.sound) audio.sound.unloadAsync().catch(() => {}); return; }
                pump();
                if (first) console.log(`[mobileTTS] EARLY SPEECH first sound at +${Date.now() - tStart}ms (lang=${lang}${audio.sound ? ", streaming" : ""})`);
                await playChunkAudio(audio, `imotara_tts_s${chunkIndex % 2}_${item.end}.mp3`, devicePlaybackRate(o.rate, audio.speedApplied), first ? o.onStart : undefined);
                first = false;
                if (!current()) return;
                playedEnd = item.end;
            }
            if (_fetchAbort === controller) _fetchAbort = null;
            _speakingId = null;
            o.onDone?.();
        } catch (err: unknown) {
            if (!current()) return;
            failed = true;
            console.warn("[mobileTTS] early speech failed, falling back to the device voice:", err);
            unloadPreparedSounds();
            if (err instanceof Error && /\bTTS API 429\b/.test(err.message)) {
                try { o.onVoiceQuotaReached?.(); } catch { /* never block the fallback */ }
            }
            await finishedP;
            if (!current()) return;
            const remaining = finalText.slice(playedEnd).trim() || finalText;
            await playNativeFallback(remaining, lang, o.rate, o.pitch, o.onDone, first ? o.onStart : undefined, o.onUnavailable);
        }
    };

    return {
        setMessageId(id: string) {
            messageId = id;
            if (started && current()) _speakingId = id;
        },
        update(t: string) {
            if (finished || abandoned) return;
            text = t;
            pump();
        },
        finish(f: string) {
            if (finished || abandoned) return;
            finished = true;
            finalText = f;
            finishedResolve();
            if (!started) {
                // Nothing spoken early — exactly the old path.
                // 🔴 Same last resort as the chat screen's old call: a throw must not leave the spinner up
                // or the hands-free mic closed — onDone clears both and re-arms the mic.
                speakMessage(messageId, f, o.gender, o.lang, o.onDone, o.rate, o.pitch, o.accessToken,
                    o.onStart, o.useNeuralVoice, o.onUnavailable, o.emotion, o.onVoiceQuotaReached)
                    .catch((e: unknown) => { console.warn("[mobileTTS] speakMessage threw", e); o.onDone?.(); });
                return;
            }
            if (!current()) return;   // stopped by the person meanwhile — stay stopped
            if (!f.startsWith(text.slice(0, spokenEnd))) {
                // Should not happen (the gate prevents it); the remainder still comes from the final text.
                console.warn("[mobileTTS] final reply differs inside the spoken part — speaking the rest from the final text");
            }
            pump();
            signal();
        },
        abandon() {
            if (abandoned) return;
            // Started early ⇒ stop our own run. Not started but finished ⇒ finish() handed the reply to
            // speakMessage, which is what is playing now — stop that, or the replacement would overlap it.
            const mustStop = started ? current() : finished;
            abandoned = true;
            finishedResolve();
            if (mustStop) stopSpeaking();
        },
        get startedEarly() { return started; },
    };
}
