// #290 (owner 20 Dec 2026): two TV screens — "chat" (B: chat + picture, default) and "voice"
// (C: voice first). Stored on this device only; a tiny store so the chat screen and Settings agree.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type TvScreenMode = "chat" | "voice";
const KEY = "imotara.tv.screenMode.v1";
let mode: TvScreenMode = "chat";
let loaded = false;
const subs = new Set<(m: TvScreenMode) => void>();

export function parseTvScreenMode(v: unknown): TvScreenMode {
    return v === "voice" ? "voice" : "chat";
}

export function setTvScreenMode(m: TvScreenMode): void {
    mode = m;
    AsyncStorage.setItem(KEY, m).catch(() => {});
    for (const s of subs) s(m);
}

export function useTvScreenMode(): TvScreenMode {
    const [m, setM] = useState(mode);
    useEffect(() => {
        subs.add(setM);
        if (!loaded) {
            loaded = true;
            AsyncStorage.getItem(KEY).then((v) => { mode = parseTvScreenMode(v); for (const s of subs) s(mode); }).catch(() => {});
        } else setM(mode);
        return () => { subs.delete(setM); };
    }, []);
    return m;
}

// Is the voice-first screen on top right now? (the tab bar hides then, like the owner's mock-up C)
let voiceVisible = false;
const vsubs = new Set<(v: boolean) => void>();
export function setTvVoiceVisible(v: boolean): void {
    if (voiceVisible === v) return;
    voiceVisible = v;
    for (const s of vsubs) s(v);
}
export function useTvVoiceVisible(): boolean {
    const [v, setV] = useState(voiceVisible);
    useEffect(() => { vsubs.add(setV); setV(voiceVisible); return () => { vsubs.delete(setV); }; }, []);
    return v;
}
