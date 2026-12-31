// #364 (owner 31 Dec 2026): the Settings screen's English words moved to
// src/lib/lang/screenText/settings/en.json — the screen reads them as `t.<key>` so they can be shown in all
// 22 languages. Tests that read SettingsScreen.tsx to check what it SAYS read it through withEnglishWords():
// every `t.<key>` is put back as its English text, so "the screen says X" keeps meaning what it meant.
//   label={t.playSound}   ⇒ label="Play sound"
//   <Text>{t.hour}</Text> ⇒ <Text>Hour</Text>
//   t.cancel              ⇒ "Cancel"   (also inside fmt(t.x, { … }) ⇒ fmt("… {name} …", { … }))
// Not a test file (no .test.ts), so jest does not run it on its own.
import EN_SETTINGS from "../lib/lang/screenText/settings/en.json";

const EN = EN_SETTINGS as Record<string, string>;
const has = (k: string) => Object.prototype.hasOwnProperty.call(EN, k);

export function withEnglishWords(src: string): string {
    return src
        .replace(/=\{t\.(\w+)\}/g, (m, k: string) => (has(k) ? `=${JSON.stringify(EN[k])}` : m))
        .replace(/\{t\.(\w+)\}/g, (m, k: string) => (has(k) ? EN[k] : m))
        .replace(/\bt\.(\w+)\b/g, (m, k: string) => (has(k) ? JSON.stringify(EN[k]) : m));
}
