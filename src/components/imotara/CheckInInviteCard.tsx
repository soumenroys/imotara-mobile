// src/components/imotara/CheckInInviteCard.tsx
// The one-time "Shall I check in with you tomorrow?" card ⇒ notifications/checkInInvite.
//
// ⛔ The OS permission prompt appears ONLY when a time is tapped — never by
//    itself. "Not now" and "Choose a time" both retire the card for good.

import React, { useEffect, useState } from "react";
import { I18nManager, Text, TouchableOpacity, View } from "react-native";
import { isRtlLang } from "../../lib/lang/rtlLangs";
import { acceptInvite, formatHour, getInviteStrings, INVITE_HOURS, INVITE_MINUTES, setInviteState } from "../../notifications/checkInInvite";
import { tallyFunnel } from "../../lib/analytics/visitTally";
import { onLastSessionSaved, readLastSession, type PhoneLastSession } from "../../lib/welcome/lastSession";
import { inviteTopicLine } from "../../lib/welcome/inviteTopicLine";
import type { SessionTopic } from "../../lib/welcome/welcomeBackTopic";

type Colors = { surface: string; textPrimary: string; textSecondary: string };

export default function CheckInInviteCard(props: {
    lang?: string;
    /** #299: the conversation this invite belongs to — its topic shows as "About: …" (never after a crisis). */
    threadId?: string;
    colors: Colors;
    onDone: (toast: { text: string; kind: "info" | "error" }) => void;
    onChooseTime: () => void;
}) {
    const s = getInviteStrings(props.lang);
    const rtl = isRtlLang(props.lang ?? "");
    const [busy, setBusy] = useState(false);
    // #16 (25 Nov 2026): anonymous step counts, same moments as the web card.
    useEffect(() => { void tallyFunnel("invite_shown"); }, []);
    // #299: the topic of THIS conversation, from the closed list; a crisis signal clears it for good.
    const [topic, setTopic] = useState<SessionTopic | null>(null);
    useEffect(() => {
        if (!props.threadId) return;
        const take = (s: PhoneLastSession | null) => {
            if (!s || s.threadId !== props.threadId) return;
            setTopic(s.crisis ? null : s.topic);
        };
        void readLastSession().then(take);
        return onLastSessionSaved(take);
    }, [props.threadId]);
    const topicLine = inviteTopicLine(props.lang, topic);

    const pick = async (hour: number, minute = 0) => {
        if (busy) return;
        setBusy(true);
        try {
            const r = await acceptInvite(hour, minute);
            if (r.ok) { void tallyFunnel("invite_accepted"); props.onDone({ text: s.done(formatHour(hour, props.lang, minute)), kind: "info" }); }
            else {
                // ⛔ Declined or unavailable: retire the card rather than ask again.
                await setInviteState("declined");
                void tallyFunnel("invite_declined");
                props.onDone({ text: s.blocked, kind: "error" });
            }
        } finally {
            setBusy(false);
        }
    };

    const chip = (label: string, onPress: () => void, primary = false) => (
        <TouchableOpacity
            key={label}
            disabled={busy}
            onPress={onPress}
            accessibilityRole="button"
            style={{
                borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, marginTop: 8,
                marginEnd: 8, backgroundColor: primary ? "#7c3aed" : "transparent",
                borderWidth: primary ? 0 : 1, borderColor: "rgba(139,92,246,0.35)", opacity: busy ? 0.5 : 1,
            }}
        >
            <Text style={{ fontSize: 12, fontWeight: "600", color: primary ? "#ffffff" : props.colors.textPrimary }}>{label}</Text>
        </TouchableOpacity>
    );

    return (
        <View style={{ marginHorizontal: 16, marginVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "rgba(139,92,246,0.30)", backgroundColor: props.colors.surface, padding: 16 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: props.colors.textPrimary, writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }}>
                🌙 {s.q}
            </Text>
            {topicLine ? (
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#8b5cf6", marginTop: 4, writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }}>
                    {topicLine}
                </Text>
            ) : null}
            <Text style={{ fontSize: 12, color: props.colors.textSecondary, lineHeight: 18, marginTop: 6, writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }}>
                {s.sub}
            </Text>
            <View style={{ flexDirection: rtl !== I18nManager.isRTL ? "row-reverse" : "row", flexWrap: "wrap" }}>{/* no double flip in an app already laid out right-to-left */}
                {chip(`🌙 ${formatHour(INVITE_HOURS.evening, props.lang, INVITE_MINUTES.evening)}`, () => void pick(INVITE_HOURS.evening, INVITE_MINUTES.evening), true)}
                {chip(`☀️ ${formatHour(INVITE_HOURS.morning, props.lang, INVITE_MINUTES.morning)}`, () => void pick(INVITE_HOURS.morning, INVITE_MINUTES.morning))}
                {chip(s.choose, () => { void setInviteState("declined"); props.onChooseTime(); })}
                {chip(s.later, () => { void setInviteState("declined"); void tallyFunnel("invite_declined"); props.onDone({ text: "", kind: "info" }); })}
            </View>
        </View>
    );
}
