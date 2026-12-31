// #310: before EVERY doctor session — the short note, plus the one-time
// agreement when this account has not agreed to the current version.
// The website's booking route checks the agreement too (code doctor_ack_required).
import React, { useEffect, useState } from "react";
import { Modal, View, Text, TouchableOpacity, ActivityIndicator, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { buildApiUrl } from "../../../config/api";
import { fetchWithTimeout } from "../../../lib/fetchWithTimeout";
import { DOCTOR_USER_ACK_VERSION, DOCTOR_USER_AGREEMENT, DOCTOR_USER_NOTE, countryLabel } from "./doctorTexts";

export default function DoctorGateModal({
    visible, doctorName, licenceCountry, crossBorder, accessToken, colors, onContinue, onClose,
}: {
    visible: boolean; doctorName: string; licenceCountry?: string | null; crossBorder?: boolean;
    accessToken: string | null; colors: any; onContinue: () => void; onClose: () => void;
}) {
    const [agreed, setAgreed] = useState<boolean | null>(null);
    const [ticked, setTicked] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!visible) return;
        setAgreed(null); setTicked(false); setError(""); setSaving(false);
        fetchWithTimeout(buildApiUrl("/api/connect/doctor-ack"), { headers: { Authorization: `Bearer ${accessToken ?? ""}` } }, 12_000)
            .then((r) => r.json())
            .then((d) => setAgreed(d?.agreed === true))
            .catch(() => setAgreed(false));
    }, [visible, accessToken]);

    async function handleContinue() {
        setError("");
        if (agreed) { onContinue(); return; }
        if (!ticked) { setError("Please tick the box to agree."); return; }
        setSaving(true);
        try {
            const r = await fetchWithTimeout(buildApiUrl("/api/connect/doctor-ack"), {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken ?? ""}` },
                body: JSON.stringify({ version: DOCTOR_USER_ACK_VERSION }),
            }, 12_000);
            const d = await r.json().catch(() => null);
            if (!d?.ok) { setError(d?.error ?? "Please try again."); setSaving(false); return; }
            setSaving(false);
            onContinue();
        } catch {
            setError("Network error. Please try again."); setSaving(false);
        }
    }

    const where = countryLabel(licenceCountry);
    return (
        <Modal supportedOrientations={["portrait", "landscape"]} visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.6)", padding: 20 }}>
                <View style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 20, maxHeight: "85%" }}>
                    <ScrollView>
                        <Text style={{ fontSize: 17, fontWeight: "700", color: colors.textPrimary }}>🩺 Before you talk to {doctorName}</Text>
                        {!!where && (
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
                                Licensed in {where}{crossBorder ? " — another country from yours" : ""}.
                            </Text>
                        )}
                        <View style={{ marginTop: 12, borderRadius: 12, borderWidth: 1, borderColor: "rgba(56,189,248,0.3)", backgroundColor: "rgba(56,189,248,0.10)", padding: 12 }}>
                            <Text style={{ fontSize: 14, lineHeight: 20, color: colors.textPrimary }}>{DOCTOR_USER_NOTE}</Text>
                        </View>
                        {agreed === null ? (
                            <ActivityIndicator style={{ marginTop: 16 }} color={colors.primary} />
                        ) : !agreed && (
                            <View style={{ marginTop: 14 }}>
                                <Text style={{ fontSize: 11, fontWeight: "700", letterSpacing: 1, color: colors.textSecondary }}>ONCE ONLY</Text>
                                {DOCTOR_USER_AGREEMENT.map((t) => (
                                    <Text key={t} style={{ fontSize: 13, lineHeight: 19, color: colors.textPrimary, marginTop: 6 }}>• {t}</Text>
                                ))}
                                <TouchableOpacity onPress={() => setTicked(!ticked)} accessibilityRole="checkbox" accessibilityState={{ checked: ticked }}
                                    style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 }}>
                                    <Ionicons name={ticked ? "checkbox" : "square-outline"} size={22} color={ticked ? colors.primary : colors.textSecondary} />
                                    <Text style={{ fontSize: 14, color: colors.textPrimary }}>I have read and agree</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                        {!!error && <Text style={{ fontSize: 12, color: "#ef4444", marginTop: 10 }}>{error}</Text>}
                    </ScrollView>
                    <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
                        <TouchableOpacity onPress={onClose} accessibilityRole="button"
                            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 }}>
                            <Text style={{ color: colors.textPrimary, fontSize: 14 }}>Not now</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={handleContinue} disabled={agreed === null || saving} accessibilityRole="button"
                            style={{ backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10, opacity: agreed === null || saving ? 0.5 : 1 }}>
                            {saving ? <ActivityIndicator color={colors.onPrimary} size="small" /> : <Text style={{ color: colors.onPrimary, fontSize: 14, fontWeight: "700" }}>Continue</Text>}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
}
