// #361 step 28 (owner pick F-A, 01 Jan 2027): "Add tokens" on the family page inside the app — the store
// sheet right there (Google Play on Android phone / tablet / TV, the App Store on iPhone / iPad; iPhone can
// add to a family balance for the first time). The pack goes into THIS link's balance: the link id rides
// with the store check (payments/tokenStore.ts), and the server decides. Never a web or rupee payment.
import React from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useScreenText } from "../../../lib/lang/screenText";
import { useColors } from "../../../theme/ThemeContext";
import { TOKENS_EN } from "../../../payments/tokenStatus";
import { outcomeMessage, useTokenBuying } from "../../../payments/useTokenBuying";
import { onTokenBuyOutcome } from "../../../payments/tokenStore";
import { appAlert } from "../../../lib/tv/appAlert";
import TokenPackPicker from "../../../components/imotara/TokenPackPicker";
import { tokensChanged } from "../../../payments/tokensBus";

export default function FamilyTokensSheet({ linkId, onDone }: { linkId: string; onDone: () => void }) {
    const { t } = useScreenText("tokens", TOKENS_EN);
    const buying = useTokenBuying(t, { familyLinkId: linkId });
    const doneRef = React.useRef(onDone); doneRef.current = onDone;
    React.useEffect(() => onTokenBuyOutcome((o) => {
        if (o.kind !== "added") return;
        const m = outcomeMessage(o, t, true);
        if (m) appAlert(m.title, m.body);
        tokensChanged();
        doneRef.current();
    }), [t]);
    const tv = Platform.isTV;
    const c = useColors();
    return (
        <View testID="family-tokens-sheet" style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 0, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: tv ? "center" : "flex-end", alignItems: "center" }}>
            <View style={{ width: tv ? "60%" : "100%", maxWidth: 720, backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderRadius: tv ? 20 : undefined, padding: 20, paddingBottom: 28, gap: 12 }}>
                <Text style={{ color: c.textPrimary, fontSize: tv ? 24 : 17, fontWeight: "700" }}>{t.familyAddTitle}</Text>
                <TokenPackPicker t={t} prices={buying.prices} selected={buying.selected} onSelect={buying.setSelected}
                    onBuy={() => { void buying.buy(); }} busy={buying.busy} family />
                <Text style={{ color: c.textSecondary, fontSize: tv ? 16 : 12 }}>{Platform.OS === "ios" ? t.chargedApple : t.chargedPlay}</Text>
                <Pressable testID="family-tokens-close" accessibilityRole="button" focusable onPress={onDone}
                    style={({ focused }: any) => ({ alignSelf: "flex-end", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, borderWidth: focused ? 2 : 0, borderColor: c.primary })}>
                    <Text style={{ color: c.primary, fontSize: tv ? 18 : 14, fontWeight: "600" }}>{t.notNow}</Text>
                </Pressable>
            </View>
        </View>
    );
}
