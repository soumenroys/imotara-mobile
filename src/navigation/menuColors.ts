// Owner 02 Jan 2027, pick "B: soft tiles + icon chips" (same as the website ☰, commit 4754f953):
// every ☰ item has its own colour — a soft tinted tile (Explore) or a small tinted icon square (rows).
// Text stays textPrimary so it reads the same in light and dark; the selected item gets a strong
// border (tile) or a violet row with a side bar. Phones and TV use this one list.

export type MenuTone = "violet" | "amber" | "emerald" | "rose" | "sky" | "teal" | "blue" | "yellow" | "purple" | "slate" | "fuchsia" | "red" | "pink" | "indigo" | "orange";

// base = the 500 shade (tints), light = 600 (icon on light), dark = 300 (icon on dark) — Tailwind values, as on the web.
const PALETTE: Record<MenuTone, { base: string; light: string; dark: string }> = {
    violet: { base: "#8b5cf6", light: "#7c3aed", dark: "#c4b5fd" },
    amber: { base: "#f59e0b", light: "#d97706", dark: "#fcd34d" },
    emerald: { base: "#10b981", light: "#059669", dark: "#6ee7b7" },
    rose: { base: "#f43f5e", light: "#e11d48", dark: "#fda4af" },
    sky: { base: "#0ea5e9", light: "#0284c7", dark: "#7dd3fc" },
    teal: { base: "#14b8a6", light: "#0d9488", dark: "#5eead4" },
    blue: { base: "#3b82f6", light: "#2563eb", dark: "#93c5fd" },
    yellow: { base: "#eab308", light: "#a16207", dark: "#fde047" },
    purple: { base: "#a855f7", light: "#9333ea", dark: "#d8b4fe" },
    slate: { base: "#64748b", light: "#475569", dark: "#cbd5e1" },
    fuchsia: { base: "#d946ef", light: "#c026d3", dark: "#f0abfc" },
    red: { base: "#ef4444", light: "#dc2626", dark: "#fca5a5" },
    pink: { base: "#ec4899", light: "#db2777", dark: "#f9a8d4" },
    indigo: { base: "#6366f1", light: "#4f46e5", dark: "#a5b4fc" },
    orange: { base: "#f97316", light: "#ea580c", dark: "#fdba74" },
};

/** Explore tiles (by tile key) and ☰ rows (by route) → their colour. Same choices as the website. */
const TONE_BY_KEY: Record<string, MenuTone> = {
    chat: "violet", stars: "amber", yoga: "emerald", stories: "rose", breathing: "sky", connect: "teal",
    History: "blue", Tokens: "yellow", Trends: "purple", Settings: "slate",
    notice: "fuchsia", crisis: "red", share: "pink", unsent: "indigo", grief: "rose", theme: "orange",
    // ⋯ chat menu
    newChat: "violet", allChats: "indigo", tips: "amber", account: "slate", search: "sky", bookmarks: "yellow", clear: "red", why: "teal",
};

export function toneFor(key: string): MenuTone {
    return TONE_BY_KEY[key] ?? "slate";
}

/** "#rrggbb" + alpha (0–1) → "rgba(r,g,b,a)". */
export function withAlpha(hex: string, a: number): string {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export type MenuColours = {
    /** icon colour */ icon: string;
    /** small square behind a row icon */ chip: string;
    /** Explore tile: idle background / border, selected background / border */
    tileBg: string; tileBorder: string; tileBgOn: string; tileBorderOn: string;
};

export function menuColours(key: string, isDark: boolean): MenuColours {
    const p = PALETTE[toneFor(key)];
    return {
        icon: isDark ? p.dark : p.light,
        chip: withAlpha(p.base, isDark ? 0.22 : 0.15),
        tileBg: withAlpha(p.base, isDark ? 0.1 : 0.07),
        tileBorder: withAlpha(p.base, isDark ? 0.3 : 0.4),
        tileBgOn: withAlpha(p.base, isDark ? 0.25 : 0.16),
        tileBorderOn: isDark ? p.dark : p.light,
    };
}

/** The selected ☰ row: violet background + a small violet bar at the end (as on the website). */
export const ACTIVE_ROW = {
    bg: (isDark: boolean) => (isDark ? withAlpha(PALETTE.violet.base, 0.25) : "#ede9fe"),
    bar: (isDark: boolean) => (isDark ? PALETTE.violet.dark : PALETTE.violet.base),
};
