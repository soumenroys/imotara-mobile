// src/components/imotara/PlanSupportQuickPanel.tsx
import { useTokensOn } from "../../payments/useTokensOn";
import { TokensScreen } from "./TokensHost";
import { openEmailSignIn } from "../../auth/emailSignInBus";
import React, { useRef, useEffect, useState } from "react";
import {
    Animated, Easing, Modal, View, Text, TouchableOpacity,
  ScrollView, Switch, PanResponder, Dimensions, Linking, Platform
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors, useTheme } from "../../theme/ThemeContext";
import IOSTipJar from "./IOSTipJar";
import UpgradeSheet from "./UpgradeSheet";
import { DONATION_PRESETS, fetchDonationPresets } from "../../payments/donations";
import { normaliseTier, prettyTier, type LicenseTier } from "../../licensing/featureGates";
import { orgBillingTypeMeta } from "../../lib/imotara/orgBilling";
import { tvNotFocusable } from "../../lib/tv/tvFocus";
import { appAlert } from "../../lib/tv/appAlert";
// #372 (owner 02 Jan 2027): the panel follows the ONE Imotara language — same words as Settings.
import SETTINGS_EN from "../../lib/lang/screenText/settings/en.json";
import { useScreenText, fmt } from "../../lib/lang/screenText";

type DonationItem = { id: string; label: string; amount: number };
const DONATE_PRESETS = DONATION_PRESETS as readonly DonationItem[];

const PANEL_WIDTH = Math.min(Dimensions.get("window").width * 0.90, 420);

function getApiBaseUrl(): string {
  const v =
    process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL ||
    process.env.EXPO_PUBLIC_API_BASE_URL ||
    process.env.EXPO_PUBLIC_BACKEND_URL ||
    "";
  return v.endsWith("/") ? v.slice(0, -1) : v;
}

type Props = {
  visible: boolean;
  onClose: () => void;
  licenseTier: LicenseTier | string | null | undefined;
  licenseExpiresAt: string | null | undefined;
  emotionInsightsEnabled: boolean;
  setEmotionInsightsEnabled: (v: boolean) => void;
  refreshLicense: () => Promise<void>;
  setLicenseTier: (tier: LicenseTier) => void;
  // Org-issued licenses aren't something the member can personally upgrade —
  // used to hide the Upgrade card and show a "Managed by" note instead.
  orgId?: string | null;
  orgName?: string | null;
  orgRole?: string | null;
  orgBillingType?: string | null;
};

// ── small layout helpers ──────────────────────────────────────────────────────
function SectionTitle({ label, colors }: { label: string; colors: any }) {
  return (
    <Text style={{ fontSize: 11, fontWeight: "700", color: colors.textSecondary,
      textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>
      {label}
    </Text>
  );
}

function Card({ children, colors, style }: { children: React.ReactNode; colors: any; style?: any }) {
  return (
    <View style={[{ backgroundColor: colors.surface, borderRadius: 14, padding: 14,
      borderWidth: 1, borderColor: colors.border, marginBottom: 12 }, style]}>
      {children}
    </View>
  );
}

// ── main component ────────────────────────────────────────────────────────────
export function PlanSupportQuickPanel({
  visible, onClose,
  licenseTier, licenseExpiresAt,
  emotionInsightsEnabled, setEmotionInsightsEnabled,
  refreshLicense, setLicenseTier,
  orgId, orgName, orgRole, orgBillingType,
}: Props) {
  const tokensOnNow = useTokensOn(); // #361 step 28
  const { t } = useScreenText("settings", SETTINGS_EN);
  const colors = useColors();
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const slideAnim = useRef(new Animated.Value(PANEL_WIDTH)).current;
  const [showUpgrade, setShowUpgrade] = useState(false);
  // #372 (owner 01 Jan 2027): Tokens opens INSIDE this panel's window — never a second window on top
  // (iPhone refused it; the invisible window froze every tap). Back returns to the panel.
  const [showTokens, setShowTokens] = useState(false);
  useEffect(() => { if (!visible) setShowTokens(false); }, [visible]);
  const [donating, setDonating] = useState(false);
  // #38 (8 Nov 2026): the amounts for THIS donor's country, as Settings shows
  // them (fetchDonationPresets, mobile bf43f28). This panel kept India's fixed
  // ladder, so a donor abroad tapped ₹49 here and the /donate checkout — banded
  // by country since web c039082 — asked for a different number. Still INR.
  // ⚠️ iOS never reaches this — donations there are Apple's tip jar.
  const [donatePresets, setDonatePresets] = useState<readonly DonationItem[]>(DONATE_PRESETS);
  useEffect(() => {
    if (Platform.OS === "ios") return;
    let cancelled = false;
    fetchDonationPresets(getApiBaseUrl())
      .then((p) => { if (!cancelled) setDonatePresets(p as readonly DonationItem[]); })
      .catch(() => {});   // the helper already falls back to the local ladder
    return () => { cancelled = true; };
  }, []);

  // Snappy animation — 100 ms in, 120 ms out
  useEffect(() => {
    if (visible) {
      Animated.timing(slideAnim, {
        toValue: 0, duration: 100,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(slideAnim, {
        toValue: PANEL_WIDTH, duration: 120,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  // Swipe-right anywhere on the panel to close
  const closePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gs) =>
        gs.dx > 20 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.3,
      onPanResponderGrant: () => { onClose(); },
      onPanResponderMove: () => {},
      onPanResponderRelease: () => {},
    })
  ).current;

  const handleDonate = async (preset: DonationItem) => {
    if (donating) return;
    setDonating(true);
    try {
      const base = getApiBaseUrl();
      await Linking.openURL(`${base}/donate`);
    } catch {
      appAlert(t.error, t.donateOpenFailed);
    } finally {
      setDonating(false);
    }
  };

  const tierLabel = prettyTier(licenseTier);
  const isFree = String(licenseTier ?? "FREE").toUpperCase() === "FREE";

  return (
    <Modal supportedOrientations={["portrait", "landscape"]} visible={visible} transparent animationType="none" onRequestClose={() => (showTokens ? setShowTokens(false) : onClose())}>
      {/* Backdrop */}
      <TouchableOpacity
        {...tvNotFocusable}
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "rgba(0,0,0,0.38)" }}
        activeOpacity={1}
        onPress={onClose}
      />

      {/* Panel — slides in from right */}
      <Animated.View
        style={{
          position: "absolute", top: 0, bottom: 0, right: 0,
          width: PANEL_WIDTH,
          backgroundColor: colors.background,
          borderLeftWidth: 1,
          borderLeftColor: colors.border,
          transform: [{ translateX: slideAnim }],
          shadowColor: "#000",
          shadowOffset: { width: -4, height: 0 },
          shadowOpacity: 0.18,
          shadowRadius: 12,
          elevation: 10,
        }}
        {...closePan.panHandlers}
      >
        {/* Header */}
        <View style={{
          paddingTop: insets.top + 12,
          paddingHorizontal: 18,
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.textPrimary }}>
            {t.panelPlanTitle}
          </Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={{ fontSize: 22, color: colors.textSecondary, lineHeight: 26 }}>×</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* ── Your Plan ── */}
          <SectionTitle label={t.sectionPlan} colors={colors} />
          <Card colors={colors}>
            <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 2 }}>
              {t.currentPlanLabel}
            </Text>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.textPrimary, marginBottom: 6 }}>
              {tierLabel}
            </Text>

            {orgName ? (() => {
              const { icon, label } = orgBillingTypeMeta(orgBillingType);
              return (
                <View style={{ marginTop: 2, marginBottom: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, paddingHorizontal: 10, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ fontSize: 11, color: colors.primary }}>{icon}</Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>
                    {t.managedBy.split("{org}")[0]}
                    <Text style={{ fontWeight: "700", color: colors.textPrimary }}>{orgName}</Text>
                    {t.managedBy.split("{org}")[1] ?? ""}
                    {label ? <Text style={{ color: colors.textSecondary }}> · {label}</Text> : null}
                    {orgRole ? <Text style={{ color: colors.textSecondary }}> · {orgRole}</Text> : null}
                  </Text>
                </View>
              );
            })() : null}
            {licenseExpiresAt ? (
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                {new Date(licenseExpiresAt).getTime() > Date.now()
                  ? fmt(t.planRenews, { date: new Date(licenseExpiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) })
                  : fmt(t.planExpired, { date: new Date(licenseExpiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) })}
              </Text>
            ) : isFree ? (
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                {t.planFreeHint}
              </Text>
            ) : null}
          </Card>

          {/* ── Upgrade — hidden for org members, their plan is managed by their org ── */}
          {!orgId && (
            <>
              <SectionTitle label={t.sectionUpgrade} colors={colors} />
              <Card colors={colors}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary, marginBottom: 4 }}>
                  {t.upgradeTitle}
                </Text>
                <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 12 }}>
                  {t.upgradeBody}
                </Text>
                <TouchableOpacity
                  onPress={() => { if (tokensOnNow) setShowTokens(true); else setShowUpgrade(true); }}
                  style={{
                    alignSelf: "flex-start",
                    paddingHorizontal: 16, paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: "rgba(99,102,241,0.2)",
                    borderWidth: 1, borderColor: "rgba(99,102,241,0.4)",
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>
                    {t.upgradeViewPlans}
                  </Text>
                </TouchableOpacity>
              </Card>
            </>
          )}

          {/* ── Emotion Insights ── */}
          <SectionTitle label={t.sectionInsights} colors={colors} />
          <Card colors={colors}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textPrimary }}>
                {t.emotionInsightsTitle}
              </Text>
              <Switch
                value={emotionInsightsEnabled}
                onValueChange={setEmotionInsightsEnabled}
                trackColor={{ false: isDark ? "#4b5563" : "#94a3b8", true: colors.primary }}
                thumbColor="#f9fafb"
              />
            </View>
            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
              {t.emotionInsightsBody}
            </Text>
          </Card>

          {/* ── Support ── (#361 step 28: not on the TV while tokens are on) */}
          {!(Platform.isTV && tokensOnNow) && <SectionTitle label={t.supportTitle.replace(/\s*🇮🇳/u, "")} colors={colors} />}
          {!(Platform.isTV && tokensOnNow) && <Card colors={colors}>
            <Text style={{ fontSize: 14, fontWeight: "500", color: colors.textPrimary, marginBottom: 6 }}>
              {t.supportTitle}
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>
              {t.supportBody}
            </Text>

            {Platform.OS === "ios" ? (
              <IOSTipJar />
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                {donatePresets.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => handleDonate(p)}
                    disabled={donating}
                    style={{
                      paddingHorizontal: 12, paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1, borderColor: colors.primary,
                      backgroundColor: "rgba(56,189,248,0.12)",
                      marginRight: 8, marginBottom: 8,
                      opacity: donating ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textPrimary }}>
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </Card>}
        </ScrollView>

        {/* Upgrade sheet — layered on top of the panel */}
        {showUpgrade && (
          <UpgradeSheet
            visible
            onClose={() => setShowUpgrade(false)}
            onBackToChat={onClose}
            currentTier={licenseTier ?? null}
            onPurchaseComplete={async () => {
              setShowUpgrade(false);
              await refreshLicense().catch(() => {});
              try {
                const raw = await AsyncStorage.getItem("imotara_license_tier_v1");
                if (raw) setLicenseTier(normaliseTier(raw));
              } catch { /* fail-open */ }
            }}
          />
        )}
      </Animated.View>

      {/* Tokens — inside this same window, over the whole screen */}
      {showTokens ? (
        <View testID="plan-panel-tokens" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          <TokensScreen
            onClose={() => setShowTokens(false)}
            onEmailSignIn={() => {
              setShowTokens(false); onClose();
              setTimeout(() => { openEmailSignIn(); }, Platform.OS === "ios" ? 700 : 0);
            }}
          />
        </View>
      ) : null}
    </Modal>
  );
}
