// #371 (owner 01 Jan 2027, picked look A "one live line"): wherever the app loads or works, one calm line with
// a soft pulsing dot says what is happening right now, so it never looks stuck. Same words as the website
// (src/lib/lang/screenText/status/*.json = the website's pageText/status, 22 languages).
import React, { useEffect, useRef, useState } from "react";
import { Animated, Text, View } from "react-native";
import STATUS_EN from "../../lib/lang/screenText/status/en.json";
import { useScreenText } from "../../lib/lang/screenText";
import { useTheme } from "../../theme/ThemeContext";
import { shouldLoopDecoration } from "../../lib/a11y/reduceMotion";

export type StatusText = typeof STATUS_EN;

export function useStatusText(): StatusText {
    return useScreenText("status", STATUS_EN).t;
}

/**
 * While `active`, the first step shows at once and each next one after `everyMs` — it stops on the last
 * (never loops), because the last step is the one that takes longest. Inactive ⇒ null.
 */
export function useSteps(active: boolean, steps: string[], everyMs = 1500): string | null {
    const [i, setI] = useState(0);
    const key = steps.join("|");
    useEffect(() => {
        if (!active || steps.length < 2) return;
        const id = setInterval(() => setI((n) => (n + 1 < steps.length ? n + 1 : n)), everyMs);
        return () => { clearInterval(id); setI(0); }; // next time it starts from the first step
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [active, key, everyMs]);
    return active ? steps[Math.min(i, steps.length - 1)] ?? null : null;
}

export default function StatusLine({ text, testID = "status-line", style }: { text: string | null; testID?: string; style?: any }) {
    const { reduceMotion, isDark } = useTheme() as any;
    const pulse = useRef(new Animated.Value(1)).current;
    useEffect(() => {
        if (!text || !shouldLoopDecoration(reduceMotion)) { pulse.setValue(1); return; }
        const loop = Animated.loop(Animated.sequence([
            Animated.timing(pulse, { toValue: 0.3, duration: 700, useNativeDriver: true }),
            Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        ]));
        loop.start();
        return () => loop.stop();
    }, [pulse, text, reduceMotion]);
    if (!text) return null;
    return (
        <View
            testID={testID}
            accessible
            accessibilityRole="text"
            accessibilityLiveRegion="polite"
            accessibilityLabel={text}
            style={[{
                alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 8,
                paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
                borderColor: "rgba(129,140,248,0.35)", backgroundColor: "rgba(99,102,241,0.10)",
            }, style]}
        >
            <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#818cf8", opacity: pulse }} />
            <Text style={{ fontSize: 13, color: isDark === false ? "#4338ca" : "#c7d2fe" }}>{text}</Text>
        </View>
    );
}

/** A screen still getting ready (instead of a bare spinner): the same line with one fixed step. */
export function StatusFallback({ k, testID = "status-fallback" }: { k: keyof StatusText; testID?: string }) {
    const t = useStatusText();
    return <StatusLine text={t[k]} testID={testID} />;
}
