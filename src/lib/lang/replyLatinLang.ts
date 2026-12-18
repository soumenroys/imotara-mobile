// replyLatinLang.ts — the REPLY language of a Latin-script message: es / fr / de / pt / id, or null.
//
// 🔴 Found by the 22-language test (18 Dec 2026): with the language on Auto, typed French, Spanish,
// Portuguese and Indonesian got replies in ENGLISH. Script detection sees Latin letters as "en", the
// roman hints know only Indian languages, so the page sent lang "en" and the server said "Always
// respond in English". (Live on web and in the apps for anyone who never picked a language.)
//
// Why not latinLang.detectLatinLang: that one serves the CRISIS CARD and is cautious by design — its
// markers are crisis words, so an everyday "Me quedo hasta tarde todos los días…" gives null. A reply
// needs everyday function words. Still cautious: a language wins only with ≥ 2 of its words, more than
// any other of the five AND more than English, so English writers keep English (a tie ⇒ null ⇒ the
// old behaviour). ⛔ Keep identical in imotaraapp and imotara-mobile.

export type ReplyLatinLang = "es" | "fr" | "de" | "pt" | "id";

const WORDS: Record<ReplyLatinLang | "en", readonly string[]> = {
    es: ["que", "el", "los", "las", "pero", "muy", "estoy", "tengo", "siento", "todos", "todas", "días", "hasta", "aún", "así", "porque", "una", "del", "con", "más", "también", "hoy", "nada", "quiero", "estar", "trabajo", "cansado", "cansada", "mucho", "mi", "yo", "es", "por", "para", "como", "cuando", "siempre", "nadie", "vida", "solo", "sola", "triste", "ya"],
    fr: ["je", "les", "des", "est", "pas", "une", "et", "mais", "très", "suis", "j'ai", "c'est", "avec", "pour", "dans", "tous", "jours", "même", "quand", "toujours", "moi", "mon", "ma", "sens", "rien", "ne", "du", "au", "tard", "retard", "fatigué", "fatiguée", "veux", "personne", "vie", "seul", "seule", "triste", "aujourd'hui", "j'en", "ça"],
    de: ["ich", "nicht", "und", "das", "ist", "der", "aber", "mich", "mir", "bin", "sehr", "auch", "noch", "jeden", "tag", "trotzdem", "fühle", "immer", "eine", "mit", "lange", "hinterher", "müde", "allein", "niemand", "heute", "mein", "meine", "will", "kann", "keine", "leben"],
    pt: ["não", "nao", "você", "eu", "uma", "muito", "estou", "tenho", "sinto", "todo", "dia", "ainda", "assim", "até", "com", "também", "hoje", "minha", "meu", "nada", "quero", "fico", "atrasado", "atrasada", "cansado", "cansada", "ninguém", "sozinho", "sozinha", "triste", "vida", "para", "mas", "que", "como"],
    id: ["aku", "saya", "tidak", "yang", "dan", "ini", "itu", "ada", "dengan", "tapi", "tetap", "merasa", "hari", "tiap", "setiap", "pulang", "malam", "sudah", "belum", "juga", "karena", "kamu", "sangat", "lagi", "ketinggalan", "capek", "lelah", "sedih", "sendiri", "nggak", "gak", "banget", "rasanya", "kerja"],
    en: ["i", "i'm", "im", "you", "the", "and", "is", "it", "to", "of", "a", "in", "that", "my", "me", "but", "feel", "have", "just", "so", "not", "with", "this", "what", "like", "really", "day", "every", "still", "want", "don't", "dont", "can't", "be", "am", "are", "was", "today", "late", "behind", "tired", "alone", "nobody", "life", "no", "one", "about", "for", "on", "at", "do"],
};

const SETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v)])) as Record<keyof typeof WORDS, Set<string>>;

// Letters that only some of the five use — a small extra vote, never enough alone.
const LETTER_HINTS: Array<[ReplyLatinLang, RegExp]> = [
    ["es", /[ñ¿¡]/],
    ["pt", /[ãõ]/],
    ["de", /[ß]|[äöü]/],
];

export function detectReplyLatinLang(text: string): ReplyLatinLang | null {
    const raw = String(text ?? "");
    // Latin text only — any other script is decided by script detection.
    if (/[^\u0000-\u024F\u2019\s\p{P}\p{S}\d]/u.test(raw)) return null;
    const words = raw.toLowerCase().replace(/\u2019/g, "'").match(/[a-zà-ÿß']+/g) ?? [];
    if (words.length === 0) return null;
    const score = (l: keyof typeof WORDS) => words.filter((w) => SETS[l].has(w)).length;
    const en = score("en");
    let best: ReplyLatinLang | null = null;
    let bestScore = 0;
    let tie = false;
    for (const l of ["es", "fr", "de", "pt", "id"] as const) {
        let s = score(l);
        for (const [hl, re] of LETTER_HINTS) if (hl === l && re.test(raw)) s += 1;
        if (s > bestScore) { best = l; bestScore = s; tie = false; }
        else if (s === bestScore && s > 0) tie = true;
    }
    if (!best || tie || bestScore < 2 || bestScore <= en) return null;
    return best;
}
