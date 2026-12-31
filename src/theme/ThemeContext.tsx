// src/theme/ThemeContext.tsx
// Provides theme (dark/light), accent colour, and font-scale state app-wide.
// All three values are persisted to AsyncStorage.
//
// UX-19. This was a binary toggle that defaulted to dark and never once asked
// the phone what it preferred, so someone whose device is in light mode opened
// a dark app and had to go find the setting to fix it.
//
// Two levels now. `themePref` is what the person chose — "system", "light" or
// "dark" — and `themeMode` is what that resolves to right now. Components keep
// reading `themeMode`/`isDark` and are unaffected.
//
// The pref only means anything because app.json's `userInterfaceStyle` moved
// from "light" to "automatic". While it was pinned, useColorScheme() returned
// "light" no matter what the phone was set to — verified on the Android
// emulator by flipping the system to dark and watching the app not notice. A
// three-way switch built on top of that pin would have been a switch wired to
// nothing, which is the same bug UX-07 found in the haptics.

import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import { AccessibilityInfo, Appearance, useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DARK, LIGHT, type ColorPalette } from "./colors";
import { resolveThemeMode, initialThemePref, appearanceOverride, type ThemePref } from "./themeMode";

type ThemeMode = "dark" | "light";
export type { ThemePref };
export { resolveThemeMode, initialThemePref, appearanceOverride };
export type Accent = "twilight" | "indigo" | "teal" | "rose" | "amber" | "emerald";
export type FontSize = "sm" | "md" | "lg";

// Maps accent key → primary colour hex used for `colors.primary`
export const ACCENT_COLORS: Record<Accent, string> = {
    twilight: "rgba(56, 189, 248, 1)",   // default sky-blue
    indigo:   "rgba(129, 140, 248, 1)", // #366: was 99,102,241 (4.3:1 as text on the dark screen)
    teal:     "rgba(20, 184, 166, 1)",
    rose:     "rgba(244, 63, 94, 1)",
    amber:    "rgba(245, 158, 11, 1)",
    emerald:  "rgba(16, 185, 129, 1)",
};

// #366 (owner 31 Dec 2026: highlighted menu text must be readable in light AND
// dark). The bright accents above are for the dark screen; on the light screen
// they measured 2.0–4.3:1 as text (WCAG wants 4.5). Light mode uses these
// deeper shades of the same colours — each ≥4.5:1 as text on the light page
// and surfaces, and with white text on top (checked in accentContrast366.test.ts).
export const ACCENT_COLORS_LIGHT: Record<Accent, string> = {
    twilight: "rgba(3, 105, 161, 1)",    // sky-700
    indigo:   "rgba(67, 56, 202, 1)",    // indigo-700
    teal:     "rgba(15, 118, 110, 1)",   // teal-700
    rose:     "rgba(190, 18, 60, 1)",    // rose-700
    amber:    "rgba(146, 64, 14, 1)",    // amber-800
    emerald:  "rgba(4, 120, 87, 1)",     // emerald-700
};

const INK = "#0b0b10";
const WHITE = "#ffffff";
function channels(c: string): [number, number, number] {
    const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) return [+m[1], +m[2], +m[3]];
    const h = c.replace("#", "");
    const x = h.length === 3 ? h.split("").map((d) => d + d).join("") : h;
    return [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)];
}
export function luminance(c: string): number {
    const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const [r, g, b] = channels(c);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
export function contrastRatio(a: string, b: string): number {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Text colour for anything drawn on a `primary` fill: ink or white, whichever reads better. */
export function onPrimaryFor(primary: string): string {
    return contrastRatio(INK, primary) >= contrastRatio(WHITE, primary) ? INK : WHITE;
}
/** The accent colour as used in one theme. */
export function accentFor(accent: Accent, mode: "dark" | "light"): string {
    return (mode === "dark" ? ACCENT_COLORS : ACCENT_COLORS_LIGHT)[accent];
}

// fontScale multiplier applied wherever components respect it
export const FONT_SCALE: Record<FontSize, number> = {
    sm: 0.88,
    md: 1.0,
    lg: 1.14,
};

type ThemeContextValue = {
    /** What the person chose. Persisted. */
    themePref: ThemePref;
    setThemePref: (p: ThemePref) => void;
    /** What that resolves to right now. This is what components should read. */
    themeMode: ThemeMode;
    colors: ColorPalette;
    toggleTheme: () => void;
    isDark: boolean;
    accent: Accent;
    setAccent: (a: Accent) => void;
    fontSize: FontSize;
    setFontSize: (s: FontSize) => void;
    fontScale: number;
    /** The system "Reduce Motion" setting. Animations run instantly when true. */
    reduceMotion: boolean;
};

const THEME_KEY   = "imotara.theme.mode.v1";   // now holds a ThemePref
const ACCENT_KEY  = "imotara.accent.v1";
const FSCALE_KEY  = "imotara.fontscale.v1";

const ThemeContext = createContext<ThemeContextValue>({
    themePref: "system",
    setThemePref: () => {},
    themeMode: "dark",
    colors: DARK,
    toggleTheme: () => {},
    isDark: true,
    accent: "twilight",
    setAccent: () => {},
    fontSize: "md",
    setFontSize: () => {},
    fontScale: 1.0,
    reduceMotion: false,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    // Starts at "dark" — today's behaviour — so nothing flashes before the
    // stored preference has been read back.
    const [themePref, _setThemePref] = useState<ThemePref>("dark");
    const [accent, _setAccent]       = useState<Accent>("twilight");
    const [fontSize, _setFontSize]   = useState<FontSize>("md");

    // Subscribes to Appearance, so the app follows the phone live rather than
    // only at launch.
    const systemScheme = useColorScheme();

    // The system Reduce Motion setting (UX-27). Read once, then kept in step —
    // someone turning it on in Settings should not have to relaunch the app.
    // Defaults to false so a device that cannot answer animates as it always has.
    const [reduceMotion, setReduceMotion] = useState(false);
    useEffect(() => {
        let alive = true;
        AccessibilityInfo.isReduceMotionEnabled()
            .then((v) => { if (alive) setReduceMotion(!!v); })
            .catch(() => {});
        const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) =>
            setReduceMotion(!!v),
        );
        return () => { alive = false; sub?.remove?.(); };
    }, []);

    useEffect(() => {
        Promise.all([
            AsyncStorage.getItem(THEME_KEY),
            AsyncStorage.getItem(ACCENT_KEY),
            AsyncStorage.getItem(FSCALE_KEY),
        ]).then(async ([theme, acc, fs]) => {
            if (acc && acc in ACCENT_COLORS) _setAccent(acc as Accent);
            if (fs && fs in FONT_SCALE)      _setFontSize(fs as FontSize);

            if (theme === "light" || theme === "dark" || theme === "system") {
                _setThemePref(theme);
                return;
            }

            // Nothing stored — decide once, and write it down so this never
            // re-runs and cannot change under the person later.
            let initial: ThemePref;
            try {
                initial = initialThemePref(await AsyncStorage.getAllKeys());
            } catch {
                initial = "dark"; // can't tell — choose the no-change answer
            }
            _setThemePref(initial);
            AsyncStorage.setItem(THEME_KEY, initial).catch(() => {});
        });
    }, []);

    // "unknown" from the OS counts as dark, which is what the app has always
    // shown. Guessing light on no information would be a visible change made
    // on no evidence.
    // Native surfaces do not read our React theme. The Alert dialog, the
    // keyboard and native pickers all ask the OS what appearance to use, so
    // someone who picked Dark while their phone is Light got a stark white
    // dialog thrown over a dark app. Reproduced on both simulators.
    //
    // setColorScheme sets the app-level override natively — iOS
    // overrideUserInterfaceStyle, Android AppCompatDelegate night mode — which
    // is what those surfaces actually consult. app.json's userInterfaceStyle
    // cannot do this: it is a build-time constant and this is a runtime,
    // per-person choice. Nor can expo-system-ui, which is why installing it was
    // considered for this and rejected.
    //
    // "system" MUST clear the override rather than pin today's value.
    // useColorScheme() reports the override once one exists, so pinning it
    // would feed our own value back in as if it were the phone's, and a later
    // "follow my phone" would be stuck on whatever was set last. Passing null
    // hands control back to the OS.
    useEffect(() => {
        try {
            Appearance.setColorScheme(appearanceOverride(themePref));
        } catch {
            // Older runtimes without the override API: the app's own theme is
            // unaffected, native dialogs simply keep following the OS as before.
        }
    }, [themePref]);

    const themeMode: ThemeMode = resolveThemeMode(themePref, systemScheme);

    const setThemePref = (p: ThemePref) => {
        _setThemePref(p);
        AsyncStorage.setItem(THEME_KEY, p).catch(() => {});
    };

    // Unchanged for callers: still flips between light and dark. It now lands
    // on an explicit choice rather than toggling a hidden system default, which
    // is what someone pressing "Switch to Light" is asking for.
    const toggleTheme = () => {
        setThemePref(themeMode === "dark" ? "light" : "dark");
    };

    const setAccent = (a: Accent) => {
        _setAccent(a);
        AsyncStorage.setItem(ACCENT_KEY, a).catch(() => {});
    };

    const setFontSize = (s: FontSize) => {
        _setFontSize(s);
        AsyncStorage.setItem(FSCALE_KEY, s).catch(() => {});
    };

    // Build the effective palette with the accent's primary colour overriding the default
    const colors = useMemo<ColorPalette>(() => {
        const base = themeMode === "dark" ? DARK : LIGHT;
        const primary = accentFor(accent, themeMode);
        const primaryTint = primary.replace(", 1)", ", 0.15)");
        const primaryBorder = primary.replace(", 1)", ", 0.27)");
        return { ...base, primary, primaryTint, primaryBorder, onPrimary: onPrimaryFor(primary) };
    }, [themeMode, accent]);

    return (
        <ThemeContext.Provider
            value={{
                themePref,
                setThemePref,
                themeMode,
                colors,
                toggleTheme,
                isDark: themeMode === "dark",
                accent,
                setAccent,
                fontSize,
                setFontSize,
                fontScale: FONT_SCALE[fontSize],
                reduceMotion,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}

/** Convenience hook — returns the active palette with accent override applied. */
export function useColors() {
    return useContext(ThemeContext).colors;
}
