// TV remote warm-up (board #290, owner's Haier TV 20 Dec 2026): after Google's speech
// service opens the remote's mic, the remote's voice reaches the TV only ~2.1–2.5 s later
// ("dropped audio samples" every time, even with the app idle) — the first words were lost.
// So the Talk panel says "One moment…" first and only then "Listening…".
export const TV_REMOTE_WARMUP_MS = 2600;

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
