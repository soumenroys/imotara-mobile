// src/components/imotara/ExitQuestionCard.tsx
// #191 (owner, 28 Nov 2026): one gentle question, once per device ⇒ lib/exitQuestion.
// Tap one choice — counted anonymously (never the words, never who). Same look as the check-in invite.

import React, { useEffect } from "react";
import { I18nManager, Text, TouchableOpacity, View } from "react-native";
import { isRtlLang } from "../../lib/lang/rtlLangs";
import { EXIT_CHOICES, type ExitChoice, getExitStrings } from "../../lib/exitQuestion";
import { tallyFunnel } from "../../lib/analytics/visitTally";

type Colors = { surface: string; textPrimary: string; textSecondary: string };
const STEP: Record<ExitChoice, "exitq_better_replies" | "exitq_voice" | "exitq_memory" | "exitq_checkin" | "exitq_other"> = {
    better_replies: "exitq_better_replies", voice: "exitq_voice", memory: "exitq_memory", checkin: "exitq_checkin", other: "exitq_other",
};

export default function ExitQuestionCard(props: { lang?: string; colors: Colors; onDone: (thanks: string | null) => void }) {
    const s = getExitStrings(props.lang);
    const rtl = isRtlLang(props.lang ?? "");
    // Reverse the chip row only when the language differs from the app's own layout direction —
    // an app already laid out right-to-left (Arabic/Hebrew/Urdu chosen) must not be flipped twice.
    const rowReversed = rtl !== I18nManager.isRTL;
    useEffect(() => { void tallyFunnel("exitq_shown"); }, []);
    const chip = (label: string, onPress: () => void, quiet = false) => (
        <TouchableOpacity
            key={label}
            onPress={onPress}
            accessibilityRole="button"
            style={{
                borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, marginTop: 8, marginEnd: 8,
                borderWidth: quiet ? 0 : 1, borderColor: "rgba(139,92,246,0.35)",
            }}
        >
            <Text style={{ fontSize: 12, fontWeight: "600", color: quiet ? props.colors.textSecondary : props.colors.textPrimary }}>{label}</Text>
        </TouchableOpacity>
    );
    return (
        <View style={{ marginHorizontal: 16, marginVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "rgba(139,92,246,0.30)", backgroundColor: props.colors.surface, padding: 16 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: props.colors.textPrimary, writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }}>
                💬 {s.q}
            </Text>
            <View style={{ flexDirection: rowReversed ? "row-reverse" : "row", flexWrap: "wrap" }}>
                {EXIT_CHOICES.map((c) => chip(s.choices[c], () => { void tallyFunnel(STEP[c]); props.onDone(s.thanks); }))}
                {chip(s.notNow, () => { void tallyFunnel("exitq_not_now"); props.onDone(null); }, true)}
            </View>
        </View>
    );
}
