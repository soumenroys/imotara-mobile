// src/screens/connect/calls/SessionNotes.tsx
// #282 (owner 22 Dec 2026): session notes in the app — same as the web's
// src/components/connect/SessionNotes.tsx (keep the words in step).
// • NotesConsentBar — before/during the session: each person turns notes on for
//   THEMSELVES; notes run only when both did. The person sees the price first.
// • NotesAfterSession — after it: this person's own summary + the transcript
//   (open / share-save), and the person (not the companion) can delete them.
// Everything here is seen only by the two people in the session.
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Share, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { buildApiUrl } from "../../../config/api";
import { fetchWithTimeout } from "../../../lib/fetchWithTimeout";
import { appAlert } from "../../../lib/tv/appAlert";

export interface NotesFields {
    notes_available?: boolean;
    notes_user_ok?: boolean;
    notes_companion_ok?: boolean;
    notes_status?: string | null;
    notes_charge?: number | null;
    notes_estimate_30min?: number | null;
}

const nfetch = (url: string, init: RequestInit = {}) => fetchWithTimeout(url, init, 12_000);

/** The line under the title (exported for tests). */
export function consentLine(o: { isUser: boolean; mine: boolean; theirs: boolean; isCall: boolean }): string {
    const other = o.isUser ? "your companion" : "the person";
    if (o.mine && o.theirs) {
        return o.isCall
            ? "On — a written summary after the session; spoken words become text (sound is not kept)."
            : "On — a written summary after the session.";
    }
    if (o.mine) return `You said yes · waiting for ${other}.`;
    if (o.theirs) return `${o.isUser ? "Your companion" : "The person"} would like a written summary.`;
    return "A written summary after the session — only if you both say yes.";
}

export function NotesConsentBar({
    sessionId, isUser, mode, notes, onChange, accessToken, colors,
}: {
    sessionId: string;
    isUser: boolean;
    mode: string;
    notes: NotesFields;
    onChange: (n: Partial<NotesFields>) => void;
    accessToken: string | null;
    colors: any;
}) {
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState<string | null>(null);
    const mine = isUser ? notes.notes_user_ok === true : notes.notes_companion_ok === true;
    const theirs = isUser ? notes.notes_companion_ok === true : notes.notes_user_ok === true;
    const available = notes.notes_available === true;

    // While waiting for the other person, look every 5 s as well (covers a missed live update).
    useEffect(() => {
        if (!available || !mine || theirs || !accessToken) return;
        const t = setInterval(async () => {
            try {
                const r = await nfetch(buildApiUrl(`/api/connect/sessions/${sessionId}`), {
                    headers: { Authorization: `Bearer ${accessToken}` },
                });
                const d = await r.json().catch(() => ({}));
                const s = d?.session;
                if (s && typeof s.notes_user_ok === "boolean") onChange({ notes_user_ok: s.notes_user_ok, notes_companion_ok: s.notes_companion_ok });
            } catch { /* try again next time */ }
        }, 5000);
        return () => clearInterval(t);
    }, [available, mine, theirs, sessionId, onChange, accessToken]);

    if (!available) return null;
    const est = notes.notes_estimate_30min;
    const isCall = mode === "audio" || mode === "video";

    async function set(on: boolean) {
        if (!accessToken) return;
        setBusy(true);
        setErr(null);
        // Show the choice at once; put it back if saving fails.
        const ownKey = isUser ? "notes_user_ok" : "notes_companion_ok";
        onChange({ [ownKey]: on });
        let saved = false;
        try {
            const res = await nfetch(buildApiUrl(`/api/connect/sessions/${sessionId}`), {
                method: "PATCH",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
                body: JSON.stringify({ action: "set_notes", on }),
            });
            const d = await res.json().catch(() => ({}));
            if (!res.ok || !d.ok) { setErr(typeof d.error === "string" ? d.error : "Could not change session notes."); return; }
            onChange({ notes_user_ok: d.notes_user_ok, notes_companion_ok: d.notes_companion_ok });
            saved = true;
        } catch {
            setErr("Could not change session notes.");
        } finally {
            if (!saved) onChange({ [ownKey]: !on });
            setBusy(false);
        }
    }

    return (
        <View style={{ borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)", paddingHorizontal: 12, paddingVertical: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="document-text-outline" size={14} color={colors.textPrimary} />
                <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textPrimary }}>Session notes</Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, lineHeight: 15 }}>
                        {consentLine({ isUser, mine, theirs, isCall })}
                    </Text>
                </View>
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={mine ? "Turn session notes off" : "Turn session notes on"}
                    onPress={() => void set(!mine)}
                    disabled={busy}
                    style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: mine ? "rgba(255,255,255,0.1)" : colors.primary, opacity: busy ? 0.5 : 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: mine ? colors.textPrimary : colors.onPrimary }}>{mine ? "Turn off" : "Yes, turn on"}</Text>
                </TouchableOpacity>
            </View>
            {isUser && !mine && est != null && (
                <Text style={{ marginTop: 4, fontSize: 10, color: colors.textSecondary, lineHeight: 14 }}>
                    Paid by you from this balance: about ₹{est} for a 30-minute session (exact amount on your statement). Only you and your companion can see the notes; you can delete them.
                </Text>
            )}
            {!isUser && !mine && (
                <Text style={{ marginTop: 4, fontSize: 10, color: colors.textSecondary, lineHeight: 14 }}>
                    No cost to you. Only you and the person can see the notes; the person can delete them.
                </Text>
            )}
            {err && <Text style={{ marginTop: 4, fontSize: 10, color: colors.danger }}>{err}</Text>}
        </View>
    );
}

interface Line { at: string; who: "me" | "other"; kind: "chat" | "speech"; text: string; translated: string | null }
interface SummaryReply { ok?: boolean; status?: string; summary?: string | null; safety?: boolean; charge?: number | null; transcript?: Line[]; error?: string }

/** Plain-text copy for sharing / saving (exported for tests). */
export function notesText(summary: string | null, lines: Line[], otherName: string): string {
    const head = summary ? `Session notes (written automatically — check them)\n\n${summary}\n\n` : "";
    const body = lines.map((l) => {
        const who = l.who === "me" ? "You" : otherName;
        const when = new Date(l.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        return `[${when}] ${who}${l.kind === "speech" ? " (spoken)" : ""}: ${l.text}${l.translated && l.translated !== l.text ? `\n          (${l.translated})` : ""}`;
    }).join("\n");
    return `${head}Transcript\n\n${body}\n`;
}

export function NotesAfterSession({
    sessionId, isUser, otherLabel, status, onEmergency, onDeleted, accessToken, colors,
}: {
    sessionId: string;
    isUser: boolean;
    otherLabel: string;
    status: string | null | undefined;
    onEmergency: () => void;
    onDeleted: () => void;
    accessToken: string | null;
    colors: any;
}) {
    const [data, setData] = useState<SummaryReply | null>(null);
    const [showTranscript, setShowTranscript] = useState(false);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        if (!accessToken) return;
        try {
            const res = await nfetch(buildApiUrl(`/api/connect/sessions/${sessionId}/summary`), {
                headers: { Authorization: `Bearer ${accessToken}` },
            });
            const d = (await res.json().catch(() => ({}))) as SummaryReply;
            if (res.ok && d.ok) setData(d);
        } catch { /* keep what we have */ }
    }, [sessionId, accessToken]);

    useEffect(() => { if (status && status !== "off") void load(); }, [status, load]);
    // While the summary is being written, look again every 5 s.
    useEffect(() => {
        if (status !== "working") return;
        const t = setInterval(() => void load(), 5000);
        return () => clearInterval(t);
    }, [status, load]);

    if (!status || status === "off") return null;

    const box = { borderRadius: 16, borderWidth: 1, padding: 12, marginBottom: 8 } as const;

    if (status === "deleted") {
        return (
            <View style={[box, { borderColor: "rgba(255,255,255,0.08)", backgroundColor: "rgba(255,255,255,0.04)" }]}>
                <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: "center" }}>Session notes were deleted.</Text>
            </View>
        );
    }

    const summary = data?.summary ?? null;
    const lines = data?.transcript ?? [];
    const otherName = isUser ? otherLabel : "Person";

    async function share() {
        try {
            await Share.share({ message: notesText(summary, lines, otherName), title: "Session notes" });
        } catch { /* the person closed the sheet */ }
    }

    function askDelete() {
        appAlert(
            "Delete session notes?",
            "Delete the summary and the spoken text for good? This cannot be undone.",
            [
                { text: "Keep", style: "cancel" },
                { text: "Delete", style: "destructive", onPress: () => { void remove(); } },
            ],
        );
    }

    async function remove() {
        if (!accessToken) return;
        setBusy(true);
        try {
            const res = await nfetch(buildApiUrl(`/api/connect/sessions/${sessionId}/summary`), {
                method: "DELETE",
                headers: { Authorization: `Bearer ${accessToken}` },
            });
            const d = await res.json().catch(() => ({}));
            if (res.ok && d.ok) { setData(null); onDeleted(); }
            else appAlert("Session notes", "Could not delete them. Please try again.");
        } catch {
            appAlert("Session notes", "Could not delete them. Please check your connection and try again.");
        } finally {
            setBusy(false);
        }
    }

    const pill = { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: "rgba(255,255,255,0.08)" } as const;

    return (
        <View style={[box, { borderColor: "rgba(139,92,246,0.25)", backgroundColor: "rgba(139,92,246,0.06)" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <Ionicons name="document-text-outline" size={14} color={colors.accent} />
                <Text style={{ fontSize: 12, fontWeight: "700", color: colors.accent }}>Session notes</Text>
            </View>

            {status === "working" && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <ActivityIndicator size="small" color={colors.textSecondary} />
                    <Text style={{ fontSize: 12, color: colors.textSecondary }}>Writing your summary… this takes about a minute.</Text>
                </View>
            )}
            {status === "failed" && <Text style={{ fontSize: 12, color: colors.textSecondary }}>The summary could not be written this time. Nothing was charged for it.</Text>}
            {status === "empty" && <Text style={{ fontSize: 12, color: colors.textSecondary }}>Nothing was said or written to summarise. Nothing was charged for it.</Text>}

            {summary && (
                <>
                    <Text style={{ fontSize: 9, letterSpacing: 0.8, textTransform: "uppercase", color: colors.textSecondary, marginBottom: 4 }}>Written automatically — please check it</Text>
                    <Text selectable style={{ fontSize: 13, lineHeight: 19, color: colors.textPrimary }}>{summary}</Text>
                    {data?.safety && isUser && (
                        <View style={{ marginTop: 10, borderRadius: 12, padding: 10, backgroundColor: "rgba(244,63,94,0.12)" }}>
                            <Text style={{ fontSize: 12, color: colors.danger }}>
                                If you are not safe right now, please reach out for help.{" "}
                                <Text onPress={onEmergency} style={{ fontWeight: "700", textDecorationLine: "underline" }}>Emergency help</Text>
                            </Text>
                        </View>
                    )}
                    {data?.safety && !isUser && (
                        <View style={{ marginTop: 10, borderRadius: 12, padding: 10, backgroundColor: "rgba(245,158,11,0.12)" }}>
                            <Text style={{ fontSize: 12, color: colors.warning }}>
                                Something in this session may need care. Please check in with the person and share emergency help if needed.
                            </Text>
                        </View>
                    )}
                    {isUser && data?.charge != null && data.charge > 0 && (
                        <Text style={{ marginTop: 6, fontSize: 10, color: colors.textSecondary }}>Session notes: ₹{Number(data.charge).toFixed(2)} (from your balance)</Text>
                    )}
                </>
            )}

            {lines.length > 0 && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                    <TouchableOpacity accessibilityRole="button" onPress={() => setShowTranscript((v) => !v)} style={pill}>
                        <Ionicons name={showTranscript ? "chevron-up" : "chevron-down"} size={12} color={colors.textPrimary} />
                        <Text style={{ fontSize: 12, color: colors.textPrimary }}>{showTranscript ? "Hide transcript" : "Show transcript"}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity accessibilityRole="button" onPress={() => void share()} style={pill}>
                        <Ionicons name="share-outline" size={12} color={colors.textPrimary} />
                        <Text style={{ fontSize: 12, color: colors.textPrimary }}>Save / share</Text>
                    </TouchableOpacity>
                    {isUser && (
                        <TouchableOpacity accessibilityRole="button" onPress={askDelete} disabled={busy} style={[pill, { opacity: busy ? 0.5 : 1 }]}>
                            <Ionicons name="trash-outline" size={12} color={colors.danger} />
                            <Text style={{ fontSize: 12, color: colors.danger }}>Delete notes</Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            {showTranscript && (
                <ScrollView nestedScrollEnabled style={{ maxHeight: 320, marginTop: 10, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.3)", padding: 10 }}>
                    {lines.map((l, i) => (
                        <Text key={i} selectable style={{ fontSize: 12, color: colors.textPrimary, marginBottom: 6, lineHeight: 17 }}>
                            <Text style={{ fontWeight: "700", color: colors.textSecondary }}>{l.who === "me" ? "You" : otherName}{l.kind === "speech" ? " 🎙" : ""}: </Text>
                            {l.text}
                            {l.translated && l.translated !== l.text ? `\n    ${l.translated}` : ""}
                        </Text>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}
