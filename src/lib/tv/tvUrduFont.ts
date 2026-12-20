// #290 (owner 20 Dec 2026): Urdu on the TV in its own Nastaliq style.
// Android TV (owner's Haier, Android 11, and the Google TV 14 emulator) ships every script we use
// EXCEPT Noto Nastaliq Urdu, so Urdu fell back to the plain Arabic (Naskh) shape. We bundle
// Noto Nastaliq Urdu (SIL OFL 1.1 — assets/fonts/NotoNastaliqUrdu-OFL.txt) and use it ONLY on a TV,
// ONLY for Urdu text. Phones keep their own system fonts (iOS + Android phones have Nastaliq).
// Arabic keeps Naskh: Urdu is recognised by Urdu-only letters, or by the Urdu language setting.
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as Font from "expo-font";
import { textIsRtl } from "../lang/rtlLangs";

export const TV_URDU_FONT = "NotoNastaliqUrdu";
/** Nastaliq is tall and sloped — it needs far more line height than Latin or Naskh or it clips. */
export const TV_URDU_LINE = 2.0;

let loaded = false;
const listeners = new Set<() => void>();

/** Letters Urdu uses and Arabic does not (ٹ ڈ ڑ ں ے ۓ ہ ھ ۂ ی ک). Pure — exported for tests. */
export function isUrduText(text: string | null | undefined, lang?: string | null): boolean {
    if (!text) return false;
    if (/[\u0679\u0688\u0691\u06BA\u06D2\u06D3\u06C1\u06BE\u06C2\u06CC\u06A9]/.test(text)) return true;
    const base = String(lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
    return base === "ur" && textIsRtl(text);
}

/** Load once at start, TV only. Never throws: no font ⇒ the system's Naskh, as before. */
export async function loadTvUrduFont(): Promise<void> {
    if (!Platform.isTV || loaded) return;
    try {
        await Font.loadAsync({ [TV_URDU_FONT]: require("../../../assets/fonts/NotoNastaliqUrdu.ttf") });
        loaded = true;
        listeners.forEach((fn) => fn());
    } catch {
        /* keep the system font */
    }
}

/** Re-render once the font is ready (TV only; phones never subscribe to anything that changes). */
export function useTvUrduFontReady(): boolean {
    const [ready, setReady] = useState(loaded);
    useEffect(() => {
        if (!Platform.isTV || loaded) return;
        const fn = () => setReady(true);
        listeners.add(fn);
        return () => { listeners.delete(fn); };
    }, []);
    return ready;
}

/** Style to add to a Text holding `text`: Nastaliq + room to breathe on a TV for Urdu, else null. */
export function tvUrduStyle(
    text: string | null | undefined,
    fontSize: number,
    lang?: string | null,
): { fontFamily: string; lineHeight: number; fontWeight: "normal" } | null {
    if (!Platform.isTV || !loaded || !isUrduText(text, lang)) return null;
    return { fontFamily: TV_URDU_FONT, lineHeight: Math.round(fontSize * TV_URDU_LINE), fontWeight: "normal" };
}

/** Test seam. */
export function __setTvUrduLoadedForTest(v: boolean): void { loaded = v; }
