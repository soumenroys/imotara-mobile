// The right-hand third of the TV chat screen — layout "B", chosen by the owner
// on 20 Dec 2026 (board #290): a calm night picture with one big "Talk" button.
//
// The Talk button takes the remote's focus when the screen opens
// (hasTVPreferredFocus), so the first OK press always means "talk" — on the
// owner's TV the phone layout let focus land on the Settings tab instead.
// Focus is always VISIBLE: a bright ring + glow + slight grow.
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getVoiceFirstStrings } from "../../lib/voiceFirst";
import type { VoiceInputState } from "../../hooks/useVoiceInput";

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
    const breathe = useRef(new Animated.Value(0)).current;

    // Slow "breathing" glow behind the button; faster while listening.
    useEffect(() => {
        const ms = phase === "listening" ? 700 : 2600;
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(breathe, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
                Animated.timing(breathe, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [breathe, phase]);

    const glowScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
    const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.55] });

    const label =
        phase === "listening" ? tvStatusWord(s.listening)
        : phase === "thinking" ? s.thinking
        : phase === "speaking" ? tvStatusWord(s.speaking)
        : s.talk;

    return (
        <View style={{ flex: 1, overflow: "hidden", backgroundColor: "#120e1a" }}>
            <Image source={SCENE} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }} />
            <View style={{ position: "absolute", left: 0, right: 0, bottom: "16%", alignItems: "center" }}>
                <Animated.View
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
                        width: 120, height: 120, borderRadius: 60, backgroundColor: phase === "listening" ? "#f472b6" : SKY,
                        alignItems: "center", justifyContent: "center",
                        borderWidth: focused ? 5 : 0, borderColor: "#ffffff",
                        transform: [{ scale: focused ? 1.08 : 1 }],
                        elevation: focused ? 16 : 4,
                    }}
                >
                    <Ionicons name={phase === "listening" ? "stop" : "mic"} size={54} color="#ffffff" />
                </Pressable>
                <Text style={{ marginTop: 18, fontSize: 26, fontWeight: "600", color: "#ffffff", textAlign: "center" }}>{label}</Text>
            </View>
        </View>
    );
}
