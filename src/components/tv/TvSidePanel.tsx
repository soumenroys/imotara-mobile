// The right-hand third of the TV chat screen — layout "B", chosen by the owner
// on 20 Dec 2026 (board #290): a calm night picture with one big "Talk" button.
//
// The Talk button takes the remote's focus when the screen opens
// (hasTVPreferredFocus), so the first OK press always means "talk" — on the
// owner's TV the phone layout let focus land on the Settings tab instead.
// Focus is always VISIBLE: a bright ring + glow + slight grow.
import { tvUrduStyle } from "../../lib/tv/tvUrduFont";
import React, { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getVoiceFirstStrings } from "../../lib/voiceFirst";
import type { VoiceInputState } from "../../hooks/useVoiceInput";
import { tvKeepTalking, tvOneMoment, tvVoiceFirstWords } from "../../lib/tv/tvWords";
import { TV_CIRCLE, TvSelfView } from "./TvSelfView";
import { TvSpirit } from "./TvSpirit";

const SCENE = require("../../../assets/tv/scene.jpg");
const SKY = "#38bdf8";
const SPIRIT = 156; // the Talk circle with the spirit, inside the TV_CIRCLE glow

/** "Listening… tap to stop" → "Listening…" — nobody taps a TV. */
export function tvStatusWord(full: string): string {
    const i = full.indexOf("…");
    return i >= 0 ? full.slice(0, i + 1) : full;
}

export type TvTalkPhase = "idle" | "starting" | "listening" | "thinking" | "speaking";

export function tvTalkPhase(voice: VoiceInputState, replyPending: boolean, speaking: boolean, starting = false): TvTalkPhase {
    if (voice === "recording") return "listening";
    if (starting) return "starting"; // mic still opening — "One moment…", don't speak yet
    if (voice === "transcribing" || replyPending) return "thinking";
    if (speaking) return "speaking";
    return "idle";
}

type Props = {
    lang: string | null | undefined;
    phase: TvTalkPhase;
    onTalk: () => void;
};

/** The Talk circle with the forest spirit — shared by screen B (side panel) and screen C (voice first). */
export function TvTalkButton({ lang, phase, onTalk, preferFocus = true }: Props & { preferFocus?: boolean }) {
    const s = getVoiceFirstStrings(lang);
    const [focused, setFocused] = useState(false);
    // A STILL glow (owner's TV, 20 Dec 2026): the breathing animation kept the TV's drawing thread busy
    // non-stop (~27% CPU, 96% late frames on a 0.9 GB TV) and the remote's voice bridge then dropped the
    // person's speech ("dropped audio samples") ⇒ nothing heard. Listening = brighter, bigger glow, no motion.
    // Listening: the mic is live at once (recording path) ⇒ "keep talking… press OK when done".
    const live = phase === "listening";

    const glowScale = live ? 1.18 : 1;
    const glowOpacity = live ? 0.55 : 0.3;

    const label =
        live ? tvKeepTalking(lang)
        : phase === "starting" ? tvOneMoment(lang)
        : phase === "thinking" ? s.thinking
        : phase === "speaking" ? tvStatusWord(s.speaking)
        : s.talk;

    return (
        <View style={{ alignItems: "center" }}>
            <View style={{ width: TV_CIRCLE, height: TV_CIRCLE, alignItems: "center", justifyContent: "center" }}>
                <View
                    pointerEvents="none"
                    style={{
                        position: "absolute", top: 0, left: 0, width: TV_CIRCLE, height: TV_CIRCLE, borderRadius: TV_CIRCLE / 2,
                        backgroundColor: SKY, opacity: glowOpacity, transform: [{ scale: glowScale }],
                    }}
                />
                <Pressable
                    hasTVPreferredFocus={preferFocus}
                    focusable
                    accessibilityRole="button"
                    accessibilityLabel={s.talk}
                    onPress={onTalk}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    style={{
                        width: SPIRIT, height: SPIRIT, borderRadius: SPIRIT / 2,
                        alignItems: "center", justifyContent: "center",
                        borderWidth: focused ? 5 : 3, borderColor: focused ? "#ffffff" : "rgba(255,255,255,0.75)",
                        transform: [{ scale: focused ? 1.08 : 1 }],
                        elevation: focused ? 16 : 4,
                    }}
                >
                    {/* #290 owner 20 Dec: the forest spirit (option E) talks here instead of a mic icon */}
                    <TvSpirit phase={phase} size={SPIRIT - (focused ? 10 : 6)} />
                    {/* small badge keeps "press OK to talk" obvious; pink ✓ = listening, press OK when done */}
                    <View
                        pointerEvents="none"
                        style={{
                            position: "absolute", right: -4, bottom: -4, width: 46, height: 46, borderRadius: 23,
                            backgroundColor: live ? "#f472b6" : "#ffffff", alignItems: "center", justifyContent: "center", elevation: 6,
                        }}
                    >
                        <Ionicons name={live ? "checkmark" : "mic"} size={28} color={live ? "#ffffff" : SKY} />
                    </View>
                </Pressable>
            </View>
            <Text style={[{ marginTop: 12, paddingHorizontal: 24, fontSize: 26, fontWeight: "600", color: "#ffffff", textAlign: "center" }, tvUrduStyle(label, 26, lang)]}>{label}</Text>
        </View>
    );
}

export function TvSidePanel({ lang, phase, onTalk, onVoiceFirst }: Props & { onVoiceFirst?: () => void }) {
    return (
        <View style={{ flex: 1, overflow: "hidden", backgroundColor: "#120e1a" }}>
            <Image source={SCENE} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }} />
            {/* screen C chosen in Settings and the person opened the whole chat ⇒ a way back */}
            {onVoiceFirst ? <TvPillButton label={tvVoiceFirstWords(lang).voiceFirst + "  ▶"} onPress={onVoiceFirst} style={{ position: "absolute", top: 24, right: 24 }} /> : null}
            {/* Column: webcam circle (only when plugged in) in the space above, Talk circle at the
                bottom — both TV_CIRCLE wide so they match (owner 20 Dec: "both round, same size"). */}
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", paddingBottom: "6%" }}>
                <View style={{ flex: 1, alignSelf: "stretch", alignItems: "center", justifyContent: "center", paddingHorizontal: "7%" }}>
                    <TvSelfView lang={lang} />
                </View>
                <TvTalkButton lang={lang} phase={phase} onTalk={onTalk} />
            </View>
        </View>
    );
}

/** A rounded TV button with a clear focus look (white fill when the remote is on it). */
export function TvPillButton({ label, onPress, style, icon }: { label: string; onPress: () => void; style?: object; icon?: React.ComponentProps<typeof Ionicons>["name"] }) {
    const [f, setF] = useState(false);
    return (
        <Pressable
            focusable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            onFocus={() => setF(true)}
            onBlur={() => setF(false)}
            style={[{
                flexDirection: "row", alignItems: "center", gap: 8,
                paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999,
                backgroundColor: f ? "#ffffff" : "rgba(255,255,255,0.10)",
                borderWidth: 2, borderColor: f ? "#ffffff" : "rgba(255,255,255,0.35)",
                transform: [{ scale: f ? 1.06 : 1 }],
            }, style]}
        >
            {icon ? <Ionicons name={icon} size={22} color={f ? "#1a1a2e" : "#ffffff"} /> : null}
            <Text style={[{ fontSize: 20, fontWeight: "600", color: f ? "#1a1a2e" : "#ffffff" }, tvUrduStyle(label, 20)]}>{label}</Text>
        </Pressable>
    );
}
