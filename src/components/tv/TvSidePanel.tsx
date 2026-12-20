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
import type { TvVoiceStage, VoiceInputState } from "../../hooks/useVoiceInput";
import { tvGetReady, tvKeepTalking, tvSpeakNow } from "../../lib/tv/tvGetReady";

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
    /** While listening: wait → speak → hearing (from useTvVoiceInput). */
    stage?: TvVoiceStage | null;
    onTalk: () => void;
};

export function TvSidePanel({ lang, phase, stage, onTalk }: Props) {
    const s = getVoiceFirstStrings(lang);
    const [focused, setFocused] = useState(false);
    // A STILL glow (owner's TV, 20 Dec 2026): the breathing animation kept the TV's drawing thread busy
    // non-stop (~27% CPU, 96% late frames on a 0.9 GB TV) and the remote's voice bridge then dropped the
    // person's speech ("dropped audio samples") ⇒ nothing heard. Listening = brighter, bigger glow, no motion.
    // Guided listening: amber "wait" → green "speak now" → pink "keep talking… OK when done".
    const listening = phase === "listening";
    const waiting = listening && (stage ?? "wait") === "wait";
    const speakNow = listening && stage === "speak";
    const live = listening && stage === "hearing";

    const glowScale = live || speakNow ? 1.18 : 1;
    const glowOpacity = live || speakNow ? 0.55 : waiting ? 0.4 : 0.3;

    const label =
        waiting ? tvGetReady(lang)
        : speakNow ? tvSpeakNow(lang)
        : live ? tvKeepTalking(lang)
        : phase === "thinking" ? s.thinking
        : phase === "speaking" ? tvStatusWord(s.speaking)
        : s.talk;

    return (
        <View style={{ flex: 1, overflow: "hidden", backgroundColor: "#120e1a" }}>
            <Image source={SCENE} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }} />
            <View style={{ position: "absolute", left: 0, right: 0, bottom: "16%", alignItems: "center" }}>
                <View
                    pointerEvents="none"
                    style={{
                        position: "absolute", top: -40, width: 200, height: 200, borderRadius: 100,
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
                        width: 120, height: 120, borderRadius: 60, backgroundColor: live ? "#f472b6" : speakNow ? "#22c55e" : waiting ? "#f59e0b" : SKY,
                        alignItems: "center", justifyContent: "center",
                        borderWidth: focused ? 5 : 0, borderColor: "#ffffff",
                        transform: [{ scale: focused ? 1.08 : 1 }],
                        elevation: focused ? 16 : 4,
                    }}
                >
                    <Ionicons name={live ? "checkmark" : waiting ? "hourglass-outline" : "mic"} size={54} color="#ffffff" />
                </Pressable>
                <Text style={{ marginTop: 18, paddingHorizontal: 24, fontSize: speakNow ? 34 : 26, fontWeight: speakNow ? "800" : "600", color: "#ffffff", textAlign: "center" }}>{label}</Text>
            </View>
        </View>
    );
}
