// #290 Mode C — the "voice first" TV screen (owner 20 Dec 2026: mock-up C as a second mode, B stays default).
// Full-screen night picture · the latest reply big in the middle · "You said: …" above it ·
// the forest spirit Talk circle at the bottom · ◀ whole chat (screen B) · History / Settings ·
// crisis numbers for the person's country always at the bottom, and the full crisis card when the
// last message needs it (never hidden in this mode).
import React from "react";
import { I18nManager, Image, Text, View } from "react-native";
import type { CountryCrisisResources } from "../../lib/safety/crisisResources";
import { tvVoiceFirstWords } from "../../lib/tv/tvWords";
import { getVoiceFirstStrings } from "../../lib/voiceFirst";
import { TV_URDU_LINE, tvUrduStyle, useTvUrduFontReady } from "../../lib/tv/tvUrduFont";
import { TvPillButton, TvTalkButton, type TvTalkPhase } from "./TvSidePanel";

const SCENE_WIDE = require("../../../assets/tv/scene_wide.jpg");

/** The middle text box (dp, on a 960×540 TV screen): between the top bar and the spirit. */
export const TV_REPLY_BOX = { top: 96, bottom: 262, side: "15%" as const, width: 672, height: 182 };

/** Biggest reply size (and line count) that fits the room left in the box. CJK letters are
 *  about twice as wide. Pure — exported for tests. Too long even at 18 ⇒ ellipsis (◀ whole chat has it all). */
export function tvReplyFit(text: string, heightDp: number, widthDp: number = TV_REPLY_BOX.width, lineFactor: number = 1.3): { size: number; lines: number } {
    const wide = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text);
    // #290 22-lang check (20 Dec): Tamil / Malayalam words are long, so line wrapping wastes more of
    // each line — the Tamil greeting was cut with "…" at 42. Count those scripts as longer.
    const longWords = /[\u0b80-\u0bff\u0d00-\u0d7f]/.test(text);
    const n = text.length * (longWords ? 1.35 : 1.1);
    for (const size of [42, 36, 30, 26, 22, 20]) {
        const lines = Math.floor(heightDp / (size * lineFactor));
        const perLine = Math.floor(widthDp / (size * (wide ? 1.0 : 0.56)));
        if (lines >= 1 && Math.ceil(n / perLine) <= lines) return { size, lines };
    }
    return { size: 18, lines: Math.max(1, Math.floor(heightDp / (18 * lineFactor))) };
}

/** "Emergency 112 · Tele-MANAS 14416" — the first number of each line (country-aware). Pure. */
export function tvCrisisLine(r: CountryCrisisResources): string {
    const first = (c: string) => c.split("/")[0].trim();
    const parts: string[] = [];
    if (r.emergency) parts.push(`${r.emergency.label} ${first(r.emergency.contact)}`);
    const p = r.primary[0];
    if (p) parts.push(`${p.label} ${p.url ? p.contact : first(p.contact)}`);
    return parts.join(" · ");
}

export type TvCrisis = { title: string; footer: string; resources: CountryCrisisResources };

type Props = {
    lang: string | null | undefined;
    phase: TvTalkPhase;
    youSaid: string | null;
    reply: string | null;
    crisis: TvCrisis | null;
    resources: CountryCrisisResources;
    onTalk: () => void;
    onWholeChat: () => void;
    onHistory: () => void;
    onSettings: () => void;
    /** 🔑 OWNER 20 Dec 2026 (critical): the 🔔 tips — incl. 'why Imotara is different' (#214) — on TV too. Shown only while something waits. */
    bell?: { label: string; onPress: () => void } | null;
};

export function TvVoiceFirst({ lang, phase, youSaid, reply, crisis, resources, onTalk, onWholeChat, onHistory, onSettings, bell }: Props) {
    const w = tvVoiceFirstWords(lang);
    const s = getVoiceFirstStrings(lang);
    const waiting = phase === "thinking";
    const big = waiting ? s.thinking : reply ?? "";
    const dir = I18nManager.isRTL ? "rtl" : "ltr";
    // room for the reply = the box minus the "You said" line and the crisis card
    useTvUrduFontReady();
    const urdu = !waiting && tvUrduStyle(big, 20, lang) !== null; // Nastaliq ⇒ taller lines
    const lineFactor = urdu ? TV_URDU_LINE : 1.3;
    const room = TV_REPLY_BOX.height - (youSaid ? (tvUrduStyle(youSaid, 20, lang) ? 48 : 36) : 0) - (crisis ? 124 : 0);
    const fit = waiting ? { size: 34, lines: 1 } : tvReplyFit(big, room, TV_REPLY_BOX.width, lineFactor);

    return (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#1b1640" }}>
            <Image source={SCENE_WIDE} resizeMode="cover" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />

            {/* top bar */}
            <View style={{ position: "absolute", top: 28, left: 48, right: 48, flexDirection: "row", alignItems: "center" }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: "#38bdf8", marginRight: 12 }} />
                <Text style={{ fontSize: 30, fontWeight: "700", color: "#ffffff", flex: 1 }}>Imotara</Text>
                {bell ? <TvPillButton label={bell.label} icon="notifications-outline" onPress={bell.onPress} style={{ marginRight: 14 }} /> : null}
                <TvPillButton label={w.history} icon="time-outline" onPress={onHistory} style={{ marginRight: 14 }} />
                <TvPillButton label={w.settings} icon="settings-outline" onPress={onSettings} />
            </View>

            {/* ◀ whole chat */}
            <TvPillButton label={"◀  " + w.wholeChat} onPress={onWholeChat} style={{ position: "absolute", left: 40, top: "62%" }} />

            {/* the conversation, big */}
            <View style={{ position: "absolute", top: TV_REPLY_BOX.top, left: TV_REPLY_BOX.side, right: TV_REPLY_BOX.side, bottom: TV_REPLY_BOX.bottom, alignItems: "center", justifyContent: "center" }}>
                {youSaid ? (
                    <Text numberOfLines={1} style={[{ fontSize: 20, color: "rgba(255,255,255,0.72)", textAlign: "center", marginBottom: 12, writingDirection: dir }, tvUrduStyle(youSaid, 20, lang)]}>
                        {w.youSaid}: “{youSaid}”
                    </Text>
                ) : null}
                {big ? (
                    <Text
                        numberOfLines={fit.lines}
                        ellipsizeMode="tail"
                        // safety net: if the estimate is still too big, shrink a little instead of cutting (not for Nastaliq — fixed tall lines)
                        adjustsFontSizeToFit={!urdu}
                        minimumFontScale={0.75}
                        style={[{ fontSize: fit.size, lineHeight: fit.size * lineFactor, fontWeight: "700", color: waiting ? "rgba(255,255,255,0.7)" : "#ffffff", textAlign: "center", writingDirection: dir }, urdu ? tvUrduStyle(big, fit.size, lang) : null]}
                    >
                        {big}
                    </Text>
                ) : null}
                {crisis ? (
                    <View style={{ marginTop: 12, paddingVertical: 10, paddingHorizontal: 26, borderRadius: 18, backgroundColor: "rgba(251,191,36,0.16)", borderWidth: 2, borderColor: "rgba(251,191,36,0.7)", alignItems: "center" }}>
                        <Text numberOfLines={1} style={{ fontSize: 20, fontWeight: "700", color: "#fde68a", textAlign: "center", writingDirection: dir }}>💛 {crisis.title}</Text>
                        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 22, fontWeight: "700", color: "#ffffff", marginTop: 4, textAlign: "center" }}>☎ {tvCrisisLine(crisis.resources)}</Text>
                        <Text numberOfLines={1} style={{ fontSize: 16, color: "#fde68a", marginTop: 4, textAlign: "center", writingDirection: dir }}>{crisis.footer}</Text>
                    </View>
                ) : null}
            </View>

            {/* the spirit — holds the remote's focus */}
            <View style={{ position: "absolute", left: 0, right: 0, bottom: 56, alignItems: "center" }}>
                <TvTalkButton lang={lang} phase={phase} onTalk={onTalk} />
            </View>

            {/* help, always */}
            <Text style={{ position: "absolute", left: 48, bottom: 30, fontSize: 18, color: "#fbbf24" }}>☎ {tvCrisisLine(resources)}</Text>
        </View>
    );
}
