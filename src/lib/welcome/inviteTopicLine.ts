// src/lib/welcome/inviteTopicLine.ts — MIRROR of imotaraapp src/lib/imotara/inviteTopicLine.ts
// #299 (owner 21 Dec 2026): the check-in invite names what the conversation was about —
// one short line under the question, e.g. "About: work" / "বিষয়: কাজ".
//
// 🔑 The topic comes ONLY from the closed list in welcomeBackTopic.ts (same words as the
//    "Welcome back" card), never from a model's own words. No topic ⇒ no line.
// ⛔ In the app/site only — the lock-screen reminder stays general (owner 21 Dec).
// ⛔ Never after a crisis signal in the conversation (the caller passes no topic then).
// The label follows a colon, as on the welcome-back card, so no language needs a case ending.

import { isSessionTopic, TOPIC_LABELS } from "./welcomeBackTopic";

export const INVITE_TOPIC_LEAD: Record<string, string> = {
    en: "About:",
    hi: "विषय:",
    bn: "বিষয়:",
    mr: "विषय:",
    ta: "தலைப்பு:",
    te: "విషయం:",
    gu: "વિષય:",
    kn: "ವಿಷಯ:",
    ml: "വിഷയം:",
    pa: "ਵਿਸ਼ਾ:",
    or: "ବିଷୟ:",
    ur: "موضوع:",
    ar: "الموضوع:",
    he: "נושא:",
    ru: "Тема:",
    zh: "话题：",
    ja: "話題：",
    es: "Tema:",
    fr: "Sujet\u00a0:",
    de: "Thema:",
    pt: "Assunto:",
    id: "Topik:",
};

/** The line under the invite question, or null when there is no topic from the closed list. */
export function inviteTopicLine(lang: string | null | undefined, topic: unknown): string | null {
    if (!isSessionTopic(topic)) return null;
    const base = String(lang ?? "en").toLowerCase().split(/[-_]/)[0];
    const known = base in INVITE_TOPIC_LEAD && base in TOPIC_LABELS;
    const lead = INVITE_TOPIC_LEAD[known ? base : "en"];
    const label = TOPIC_LABELS[known ? base : "en"][topic];
    // CJK colons are full-width and take no space after them.
    return /：$/.test(lead) ? `${lead}${label}` : `${lead} ${label}`;
}
