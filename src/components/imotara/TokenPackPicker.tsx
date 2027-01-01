// #361 step 28: the 4 Day-0 packs + one Buy button (mock-ups A, B, F and G). Used by the Tokens screen and
// the family page's "Add tokens" sheet. Prices are the STORE's own text in the person's currency; a pack
// the store does not sell (yet) is not shown. Nothing is bought without a tap on the Buy button.
import React from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import { useColors } from "../../theme/ThemeContext";
import { TOKEN_V2_IDS, type TokenV2Id } from "../../payments/tokenStore";
import { tokenFmt, type TokensText } from "../../payments/tokenStatus";

type Props = {
    t: TokensText;
    prices: Partial<Record<TokenV2Id, string>> | null; // null = still asking the store
    selected: TokenV2Id;
    onSelect: (id: TokenV2Id) => void;
    onBuy: () => void;
    busy: boolean;
    /** Family sheet (mock-up F): "Buy with Google Play · ₹249". */
    family?: boolean;
};

export const packTokens = (id: TokenV2Id) => Number(id.replace("tokens_v2_", ""));

export default function TokenPackPicker({ t, prices, selected, onSelect, onBuy, busy, family }: Props) {
    const c = useColors();
    const tv = Platform.isTV;
    const fs = tv ? 1.6 : 1;
    if (prices === null) {
        return (
            <View style={{ paddingVertical: 18 * fs, alignItems: "center" }}>
                <ActivityIndicator color={c.primary} />
                <Text style={{ color: c.textSecondary, marginTop: 8, fontSize: 13 * fs }}>{t.waitStore}</Text>
            </View>
        );
    }
    const sellable = TOKEN_V2_IDS.filter((id) => !!prices[id]);
    if (sellable.length === 0) {
        return <Text testID="tokens-store-not-ready" style={{ color: c.textSecondary, fontSize: 14 * fs, paddingVertical: 12 }}>{t.storeNotReady}</Text>;
    }
    const sel = sellable.includes(selected) ? selected : sellable[Math.min(1, sellable.length - 1)];
    const price = prices[sel] ?? "";
    const buyLabel = family && Platform.OS === "android"
        ? tokenFmt(t.buyWithPlay, { price })
        : tokenFmt(t.buyPack, { n: packTokens(sel).toLocaleString("en-IN"), price });
    return (
        <View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 * fs }}>
                {sellable.map((id, i) => {
                    const on = id === sel;
                    return (
                        <Pressable
                            key={id}
                            testID={`tokens-pack-${id}`}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                            focusable
                            hasTVPreferredFocus={tv && i === 0}
                            onPress={() => onSelect(id)}
                            onFocus={tv ? () => onSelect(id) : undefined}
                            style={({ focused }: any) => ({
                                flexGrow: 1, flexBasis: tv ? "22%" : "45%",
                                borderRadius: 14, paddingVertical: 12 * fs, alignItems: "center",
                                borderWidth: on || focused ? 2 : 1,
                                borderColor: on || focused ? c.primary : c.border,
                                backgroundColor: on ? c.primaryTint : c.surface,
                            })}
                        >
                            <Text style={{ color: c.textPrimary, fontWeight: "700", fontSize: 20 * fs }}>{packTokens(id).toLocaleString("en-IN")}</Text>
                            <Text style={{ color: c.textSecondary, fontSize: 13 * fs, marginTop: 2 }}>{prices[id]}</Text>
                        </Pressable>
                    );
                })}
            </View>
            {tv ? (
                // TV (mock-up G): OK on a focused pack buys it — one less step with the remote.
                <Pressable testID="tokens-buy" focusable onPress={onBuy} disabled={busy}
                    style={({ focused }: any) => ({ marginTop: 14, borderRadius: 14, paddingVertical: 14, alignItems: "center", backgroundColor: c.primary, opacity: busy ? 0.6 : 1, borderWidth: focused ? 3 : 0, borderColor: c.textPrimary })}>
                    {busy ? <ActivityIndicator color={c.onPrimary} /> : <Text style={{ color: c.onPrimary, fontWeight: "700", fontSize: 22 }}>{buyLabel}</Text>}
                </Pressable>
            ) : (
                <Pressable testID="tokens-buy" accessibilityRole="button" onPress={onBuy} disabled={busy}
                    style={{ marginTop: 12, borderRadius: 14, paddingVertical: 14, alignItems: "center", backgroundColor: c.primary, opacity: busy ? 0.6 : 1 }}>
                    {busy ? <ActivityIndicator color={c.onPrimary} /> : <Text style={{ color: c.onPrimary, fontWeight: "700", fontSize: 16 }}>{buyLabel}</Text>}
                </Pressable>
            )}
            {tv ? <Text style={{ color: c.textSecondary, fontSize: 18, marginTop: 8, textAlign: "center" }}>{t.tvChoose}</Text> : null}
        </View>
    );
}
