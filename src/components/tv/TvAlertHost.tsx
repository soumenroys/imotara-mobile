// #325: TV only — shows appAlert() questions with the main button focused for the remote.
// Colours come from the app theme (light/dark); the focused button gets a clear outline.
import React, { useEffect, useState } from "react";
import { Modal, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "../../theme/ThemeContext";
import { backButtonIndex, focusButtonIndex, mainButtonIndex, subscribeTvAlerts, type TvAlert } from "../../lib/tv/appAlert";

export default function TvAlertHost() {
    const colors = useColors();
    const [queue, setQueue] = useState<TvAlert[]>([]);
    const [focused, setFocused] = useState<number | null>(null);
    useEffect(() => subscribeTvAlerts((a) => setQueue((q) => [...q, a])), []);
    const cur = queue[0];
    if (!cur) return null;
    const close = () => { setFocused(null); setQueue((q) => q.slice(1)); };
    const press = (i: number) => { const b = cur.buttons[i]; close(); b?.onPress?.(b.text); };
    const main = mainButtonIndex(cur.buttons);
    const first = focusButtonIndex(cur.buttons);
    const onBack = () => {
        const i = backButtonIndex(cur.buttons);
        if (i !== null) press(i);
        else if (cur.options?.cancelable) { close(); cur.options.onDismiss?.(); }
    };
    return (
        <Modal supportedOrientations={["portrait", "landscape"]} key={cur.id} visible transparent animationType="fade" onRequestClose={onBack}>
            <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" }}>
                <View accessibilityRole="alert" style={{ width: "60%", maxWidth: 720, backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 28, gap: 14 }}>
                    <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: "600" }}>{cur.title}</Text>
                    {cur.message ? <Text style={{ color: colors.textSecondary, fontSize: 18, lineHeight: 26 }}>{cur.message}</Text> : null}
                    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 12, marginTop: 8 }}>
                        {cur.buttons.map((b, i) => {
                            const isMain = i === main;
                            const tone = b.style === "destructive" ? colors.danger : colors.primary;
                            return (
                                <TouchableOpacity key={`${i}-${b.text ?? ""}`} accessibilityRole="button"
                                    hasTVPreferredFocus={i === first}
                                    onFocus={() => setFocused(i)} onBlur={() => setFocused((f) => (f === i ? null : f))}
                                    onPress={() => press(i)}
                                    style={{ paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12,
                                        backgroundColor: isMain ? colors.primaryTint : colors.surfaceSoft,
                                        borderWidth: 3, borderColor: focused === i ? tone : "transparent" }}>
                                    <Text style={{ color: isMain ? tone : colors.textPrimary, fontSize: 18, fontWeight: "600" }}>{b.text ?? "OK"}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            </View>
        </Modal>
    );
}
