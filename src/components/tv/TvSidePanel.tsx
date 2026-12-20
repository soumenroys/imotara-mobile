// The right-hand third of the TV chat screen — layout "B", chosen by the owner
// on 20 Dec 2026 (board #290): a calm night picture with one big "Talk" button.
//
// The Talk button takes the remote's focus when the screen opens
// (hasTVPreferredFocus), so the first OK press always means "talk" — on the
// owner's TV the phone layout let focus land on the Settings tab instead.
// Focus is always VISIBLE: a bright ring + glow + slight grow.
import React, { useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getVoiceFirstStrings } from "../../lib/voiceFirst";
import type { VoiceInputState } from "../../hooks/useVoiceInput";
import { tvKeepTalking } from "../../lib/tv/tvWords";
import { TV_CIRCLE, TvSelfView } from "./TvSelfView";

const SCENE = require("../../../assets/tv/scene.jpg");
const SKY = "#38bdf8";

/** "Listening… tap to stop" → "Listening…" — nobody taps a TV. */
export function tvStatusWord(full: string): string {
    const i = full.indexOf("…");
    return i >= 0 ? full.slice(0, i + 1) : full;
}

export type TvTalkPhase = "idle" | "listening" | "thinking" | "speaking";

export function tvTalkPhase(voice: VoiceInputState, replyPending: boolean, speaking: boolean): TvTalkPhase {
    if (voice === "recording") return "listening";
    if (voice === "transcribing" || replyPending) return "thinking";
    if (speaking) return "speaking";
    return "idle";
}

type Props = {
    lang: string | null | undefined;
    phase: TvTalkPhase;
    onTalk: () => void;
};

export function TvSidePanel({ lang, phase, onTalk }: Props) {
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
        : phase === "thinking" ? s.thinking
        : phase === "speaking" ? tvStatusWord(s.speaking)
        : s.talk;

    return (
        <View style={{ flex: 1, overflow: "hidden", backgroundColor: "#120e1a" }}>
            <Image source={SCENE} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }} />
            {/* Column: webcam circle (only when plugged in) in the space above, Talk circle at the
                bottom — both TV_CIRCLE wide so they match (owner 20 Dec: "both round, same size"). */}
            <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", paddingBottom: "6%" }}>
                <View style={{ flex: 1, alignSelf: "stretch", alignItems: "center", justifyContent: "center", paddingHorizontal: "7%" }}>
                    <TvSelfView lang={lang} />
                </View>
                <View style={{ width: TV_CIRCLE, height: TV_CIRCLE, alignItems: "center", justifyContent: "center" }}>
                <View
                    pointerEvents="none"
                    style={{
                        position: "absolute", top: 0, left: 0, width: TV_CIRCLE, height: TV_CIRCLE, borderRadius: TV_CIRCLE / 2,
                        backgroundColor: SKY, opacity: glowOpacity, transform: [{ scale: glowScale }],
                    }}
                />
                <Pressable
                    hasTVPreferredFocus
                    focusable
                    accessibilityRole="button"
                    accessibilityLabel={s.talk}
                    onPress={onTalk}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    style={{
                        width: 120, height: 120, borderRadius: 60, backgroundColor: live ? "#f472b6" : SKY,
                        alignItems: "center", justifyContent: "center",
                        borderWidth: focused ? 5 : 0, borderColor: "#ffffff",
                        transform: [{ scale: focused ? 1.08 : 1 }],
                        elevation: focused ? 16 : 4,
                    }}
                >
                    <Ionicons name={live ? "checkmark" : "mic"} size={54} color="#ffffff" />
                </Pressable>
                </View>
                <Text style={{ marginTop: 12, paddingHorizontal: 24, fontSize: 26, fontWeight: "600", color: "#ffffff", textAlign: "center" }}>{label}</Text>
            </View>
        </View>
    );
}
