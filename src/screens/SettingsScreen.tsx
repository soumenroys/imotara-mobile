// src/screens/SettingsScreen.tsx
import { onPersonalDataChanged } from "../lib/personalData";
import { mergeServerProfile } from "../lib/profileMerge";
import { openEmailSignIn } from "../auth/emailSignInBus";
import React, { useCallback, useRef } from "react";
import { useCloudBackup } from "../lib/cloudBackup";
import { concreteLang } from "../api/aiClient";
import { Toast, type ToastHandle } from "../components/ui/Toast";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import Constants from "expo-constants";
import IOSTipJar from "../components/imotara/IOSTipJar";
import UpgradeSheet from "../components/imotara/UpgradeSheet";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { openPage } from "../lib/tv/openPage";
import * as FileSystem from "expo-file-system/legacy";
import { appAlert } from "../lib/tv/appAlert";
// Dynamic require so DevLauncher builds (without expo-sharing linked) don't crash at import time
let Sharing: typeof import("expo-sharing") | null = null;
try { Sharing = require("expo-sharing"); } catch { /* not available in dev builds */ }
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setHapticIntensity as applyHapticIntensity } from "../lib/haptics";


import {
    View,
    Text,
    Switch,
    ScrollView,
    TouchableOpacity,
    TextInput,
    KeyboardAvoidingView,
    Platform,
    Linking,
    LayoutAnimation,
    Image,
    Share,
    Modal,
    ActivityIndicator
} from "react-native";

import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import { SETTINGS_CATALOG } from "../data/settingsCatalog";
import { useHistoryStore } from "../state/HistoryContext";
import type { HistoryItem as HistoryRecord } from "../state/HistoryContext";
import { useSettings } from "../state/SettingsContext";
import { nextStepAvailable, nextStepEnabled, setNextStepEnabled } from "../lib/nextStep";
import { nextStepStrings } from "../lib/nextStepStrings";
import { useAuth } from "../auth/AuthContext";
import SettingsSearch from "../components/imotara/SettingsSearch";
import { useTheme, ACCENT_COLORS, type Accent, type FontSize } from "../theme/ThemeContext";
import {
    scheduleCheckInReminder,
    scheduleCheckInReminderWithReason,
    cancelCheckInReminder,
    cancelInactivityReminder,
    setCompanionNameForReminders,
    isMinorAgeForReminders,
    isCheckInReminderEnabled,
    getSnoozedUntil,
    snoozeCheckInReminder,
    resumeCheckInReminder,
    disableCheckInReminder,
    SNOOZE_DAYS,
    getSavedReminderTime,
    getSavedNotifPrefs,
    saveNotifPrefs,
    DEFAULT_HOUR,
    DEFAULT_MINUTE,
    DEFAULT_INACTIVITY_HOURS,
} from "../notifications/checkInReminder";
import {
    loadMemories,
    clearMemories,
    removeMemory,
    updateMemory,
    addMemory,
    type MemoryItem,
} from "../state/companionMemory";
import { fetchRemoteHistory } from "../api/historyClient";
import AppSeparator from "../components/ui/AppSeparator";
import AppSurface from "../components/ui/AppSurface";
import AppButton from "../components/ui/AppButton";
import { DEBUG_UI_ENABLED } from "../config/debug";
import { BUSINESS, formattedAddress } from "../config/businessIdentity";
import { HowItWorksModal } from "../components/imotara/HowItWorksModal";
import { speakMessage, speakPreview, stopSpeaking } from "../lib/tts/mobileTTS";


// ✅ Licensing types (foundation only)
import { normaliseTier, prettyTier, type LicenseTier } from "../licensing/featureGates";
import { gate } from "../licensing/featureGates";

// ✅ Donation presets + formatting (re-used)
import { DONATION_PRESETS, formatINRFromPaise, fetchDonationPresets } from "../payments/donations";
import { orgBillingTypeMeta } from "../lib/imotara/orgBilling";
import { setCrisisCountryOverride } from "../lib/safety/resolveCrisisCountry";
import { tvNotFocusable } from "../lib/tv/tvFocus";
import { openTvPhoneSignIn, TV_SIGNIN_FOCUS } from "../lib/tv/tvPhoneSignInBus";
import { setTvScreenMode, useTvScreenMode } from "../lib/tv/tvScreenMode";
import { tvVoiceFirstWords } from "../lib/tv/tvWords";
import { tvUrduStyle } from "../lib/tv/tvUrduFont";
import { nativeName } from "../navigation/menuStrings";
import { fmt, useScreenText } from "../lib/lang/screenText";
import EN_SETTINGS from "../lib/lang/screenText/settings/en.json";
import { useTokensOn } from "../payments/useTokensOn";
import { TOKENS_EN } from "../payments/tokenStatus";
import { openTokens } from "../payments/tokensBus";

/**
 * ✅ TS FIX:
 * In some TS setups, DONATION_PRESETS may be inferred too narrowly and p becomes `never`.
 * We cast to a UI-safe structural type to keep typing stable without changing runtime behavior.
 */
type DonationUIItem = { id: string; label: string; amount: number };
const DONATION_UI_PRESETS = DONATION_PRESETS as readonly DonationUIItem[];

function getApiBaseUrl(): string {
    // Try a few common Expo env names (safe fallbacks).
    const v =
        process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL ||
        process.env.EXPO_PUBLIC_API_BASE_URL ||
        process.env.EXPO_PUBLIC_BACKEND_URL ||
        "";

    // Normalize trailing slash
    return v.endsWith("/") ? v.slice(0, -1) : v;
}

// #364: the screen's words live in lib/lang/screenText/settings/<lang>.json (en.json = source).
type SettingsWord = keyof typeof EN_SETTINGS;

/** One translatable sentence with styled parts: rich("Signed in as {email}", { email: <Text …/> }). */
function rich(s: string, parts: Record<string, React.ReactNode>): React.ReactNode {
    const out: React.ReactNode[] = [];
    let last = 0;
    s.replace(/\{(\w+)\}/g, (m: string, k: string, i: number) => {
        if (!(k in parts)) return m;
        if (i > last) out.push(s.slice(last, i));
        out.push(parts[k]);
        last = i + m.length;
        return m;
    });
    if (last < s.length) out.push(s.slice(last));
    return React.createElement(React.Fragment, null, ...out);
}

// The relationship picker further down renders these as chips. Kept here as
// well so the chat-backdrop row can name the active one; settingsRelationships
// .test.ts checks the two stay in step.
const RELATIONSHIP_LABELS: Record<string, SettingsWord> = {
    prefer_not: "relPreferNot",
    mentor: "relMentor",
    elder: "relElder",
    friend: "relFriend",
    coach: "relCoach",
    sibling: "relSibling",
    junior_buddy: "relJuniorBuddy",
    parent_like: "relParentLike",
    partner_like: "relPartnerLike",
};

// Accent colour names shown under the swatches (same order as ACCENT_COLORS).
const ACCENT_NAME_KEYS: Record<Accent, SettingsWord> = {
    twilight: "accentTwilight",
    indigo: "accentIndigo",
    teal: "accentTeal",
    rose: "accentRose",
    amber: "accentAmber",
    emerald: "accentEmerald",
};

const AVATAR_AGES = [6, 16, 26, 36, 46, 56, 66, 76, 86, 96];

const AGE_RANGE_TO_AVATAR: Record<string, number> = {
    prefer_not: 26, under_13: 6, "13_17": 16, "18_24": 26,
    "25_34": 26, "35_44": 36, "45_54": 46, "55_64": 56, "65_plus": 66,
};

const AVATAR_AGE_LABEL: Record<number, string> = {
    16: "13–17", 26: "18–34", 36: "35–44",
    46: "45–54", 56: "55–64", 66: "65–75", 76: "76–85", 86: "86–95", 96: "96+",
};

// Static require map — bundler needs literal paths at build time
const AVATAR_IMAGES: Record<string, Record<number, any>> = {
    male: {
        6: require("../../assets/avatars/male/6.jpg"),
        16: require("../../assets/avatars/male/16.jpg"),
        26: require("../../assets/avatars/male/26.jpg"),
        36: require("../../assets/avatars/male/36.jpg"),
        46: require("../../assets/avatars/male/46.jpg"),
        56: require("../../assets/avatars/male/56.jpg"),
        66: require("../../assets/avatars/male/66.jpg"),
        76: require("../../assets/avatars/male/76.jpg"),
        86: require("../../assets/avatars/male/86.jpg"),
        96: require("../../assets/avatars/male/96.jpg"),
    },
    female: {
        6: require("../../assets/avatars/female/6.jpg"),
        16: require("../../assets/avatars/female/16.jpg"),
        26: require("../../assets/avatars/female/26.jpg"),
        36: require("../../assets/avatars/female/36.jpg"),
        46: require("../../assets/avatars/female/46.jpg"),
        56: require("../../assets/avatars/female/56.jpg"),
        66: require("../../assets/avatars/female/66.jpg"),
        76: require("../../assets/avatars/female/76.jpg"),
        86: require("../../assets/avatars/female/86.jpg"),
        96: require("../../assets/avatars/female/96.jpg"),
    },
};

function AvatarSlider({
    gender,
    ageValue,
    onChange,
    name,
    enabled: companionEnabled = true,
    colors,
}: {
    gender: string | undefined;
    ageValue: number;
    onChange: (age: number) => void;
    name?: string;
    enabled?: boolean;
    colors: any;
}) {
    const { t } = useScreenText("settings", EN_SETTINGS);
    const avatarEnabled = (gender === "male" || gender === "female") && companionEnabled;
    const idx = AVATAR_AGES.indexOf(ageValue);
    const safeIdx = idx === -1 ? 2 : idx;
    const safeAge = AVATAR_AGES[safeIdx];

    return (
        <View style={{ marginTop: 14, marginBottom: 14 }}>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 8 }}>
                {t.avatarAppearance}
            </Text>
            {avatarEnabled ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    {/* Selected avatar image + name */}
                    <View style={{ alignItems: "center", gap: 4 }}>
                        <View
                            style={{
                                width: 64,
                                height: 64,
                                borderRadius: 16,
                                overflow: "hidden",
                                borderWidth: 1,
                                borderColor: "rgba(255,255,255,0.1)",
                                backgroundColor: colors.surfaceSoft,
                            }}
                        >
                            <Image
                                source={AVATAR_IMAGES[gender!]?.[safeAge]}
                                style={{ width: 64, height: 64 }}
                                resizeMode="cover"
                            />
                        </View>
                        {name ? (
                            <Text
                                numberOfLines={1}
                                style={{
                                    fontSize: 11,
                                    fontWeight: "600",
                                    color: colors.textSecondary,
                                    maxWidth: 64,
                                }}
                            >
                                {name}
                            </Text>
                        ) : null}
                    </View>

                    {/* Thumbnail strip */}
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={{ flex: 1 }}
                        contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
                    >
                        {AVATAR_AGES.map((age, i) => {
                            const active = i === safeIdx;
                            return (
                                <TouchableOpacity
                                    key={age}
                                    onPress={() => onChange(age)}
                                    style={{
                                        alignItems: "center",
                                        gap: 3,
                                    }}
                                >
                                    <View
                                        style={{
                                            width: 44,
                                            height: 44,
                                            borderRadius: 10,
                                            overflow: "hidden",
                                            borderWidth: active ? 2 : 1,
                                            borderColor: active ? colors.primary : "rgba(255,255,255,0.1)",
                                        }}
                                    >
                                        <Image
                                            source={AVATAR_IMAGES[gender!]?.[age]}
                                            style={{ width: 44, height: 44 }}
                                            resizeMode="cover"
                                        />
                                    </View>
                                    <Text
                                        style={{
                                            fontSize: 9,
                                            color: active ? colors.primary : colors.textSecondary,
                                            fontWeight: active ? "700" : "400",
                                        }}
                                    >
                                        {age === 6 ? t.ageUnder13 : AVATAR_AGE_LABEL[age]}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>
            ) : (
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                    {rich(t.avatarChooseHint, {
                        male: <Text style={{ fontWeight: "700", color: colors.textPrimary }}>{t.male}</Text>,
                        female: <Text style={{ fontWeight: "700", color: colors.textPrimary }}>{t.female}</Text>,
                    })}
                </Text>
            )}
        </View>
    );
}

// ── SettingsScreen shell ─────────────────────────────────────────────────────
// Splits the heavy content into a child component so we can defer its mount
// until after the tab-switch animation completes. Without this, 140+ hook
// initialisations + dozens of concurrent AsyncStorage reads fire on mount,
// causing blank frames during tab switches.
// useFocusEffect + setTimeout is reliable in production Hermes builds unlike
// InteractionManager.runAfterInteractions which fires immediately on fast devices.
export default function SettingsScreen() {
    const { colors: colors_early, isDark } = useTheme();
    const [screenReady, setScreenReady] = React.useState(false);
    const prevIsDarkRef = React.useRef(isDark);
    const themeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    // Tab-switch blank screen fix.
    // Problem: even after our delay, React still needs to mount 140 hooks in
    // SettingsScreenContent, and during that mounting phase the screen is blank
    // before the first paint commits.
    // Fix: double requestAnimationFrame inside the timeout ensures the spinner
    // is fully painted to screen (2 frames committed) BEFORE React starts the
    // heavy mount. RAF1 = schedule render of spinner. RAF2 = spinner committed.
    // Then setScreenReady(true) triggers the heavy mount with a clean first frame.
    useFocusEffect(
        useCallback(() => {
            setScreenReady(false);
            let cancelled = false;
            const timer = setTimeout(() => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        if (!cancelled) setScreenReady(true);
                    });
                });
            }, 300);
            return () => {
                cancelled = true;
                clearTimeout(timer);
            };
        }, [])
    );

    // Theme-change blank screen fix: same double-RAF pattern.
    React.useEffect(() => {
        if (prevIsDarkRef.current === isDark) return;
        prevIsDarkRef.current = isDark;
        if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
        setScreenReady(false);
        themeTimerRef.current = setTimeout(() => {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    setScreenReady(true);
                });
            });
        }, 350);
        return () => {
            if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
        };
    }, [isDark]);

    if (!screenReady) {
        return (
            <View style={{ flex: 1, backgroundColor: colors_early.background, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator size="small" color={colors_early.primary} />
            </View>
        );
    }

    return <SettingsScreenContent />;
}

function SettingsScreenContent() {
    const { t, lang: uiLang } = useScreenText("settings", EN_SETTINGS);
    const { accessToken, signOut, signInWithGoogle, user } = useAuth();
    // #335 (web parity, owner 27 Dec 2026): "Suggest a next step under replies" — on by default; the row
    // shows only where the server says the next step is on for this account (same rule as the website).
    const nextStepGuest = (useAuth() as unknown as { anonymousAccessToken?: string | null }).anonymousAccessToken ?? null;
    const [nextStepShown, setNextStepShown] = React.useState(false);
    const [nextStepOn, setNextStepOn] = React.useState(true);
    React.useEffect(() => {
        let live = true;
        void nextStepEnabled().then((on) => { if (live) setNextStepOn(on); });
        void nextStepAvailable(accessToken || nextStepGuest).then((ok) => { if (live) setNextStepShown(ok); });
        return () => { live = false; };
    }, [accessToken, nextStepGuest]);
    // #134: Apple sits beside Google in the sign-in card (Settings offered Google only).
    const { signInWithApple, appleSignInAvailable } = useAuth();
    const navigation = useNavigation<any>();
    const route = useRoute<any>();

    // Keep compatibility with your current store shape, but allow optional newer fields
    const store = useHistoryStore() as any;

    const {
        history,
        clearHistory,
        deleteFromHistory,
        pushHistoryToRemote,
        mergeRemoteHistory,
        // Optional newer helpers (if present)
        runSync,
        syncNow,
        isSyncing: storeIsSyncing,

        // ✅ Optional licensing fields (if present in HistoryContext)
        licenseTier,
        displayLicenseTier,
        setLicenseTier,
    } = store;

    const {
        emotionInsightsEnabled,
        setEmotionInsightsEnabled,
        companionPanelEnabled,
        setCompanionPanelEnabled,
        planPanelEnabled,
        setPlanPanelEnabled,
        teenMode,
        setTeenMode,
        childSafeMode,
        setChildSafeMode,
        showSyncBadge,
        setShowSyncBadge,
        showConnect,
        setShowConnect,
        companionReactionsEnabled,
        setCompanionReactionsEnabled,
        featureTipsEnabled,
        setFeatureTipsEnabled,
        lastSyncAt,
        lastSyncStatus,
        setLastSyncAt,
        setLastSyncStatus,
        autoSyncDelaySeconds,
        setAutoSyncDelaySeconds,

        // ✅ New
        analysisMode,
        setAnalysisMode,
        toneContext,
        setToneContext,

        // ✅ Cross-device chat link key (optional)
        chatLinkKey,
        setChatLinkKey,

        licenseExpiresAt,
        refreshLicense,
        orgId,
        orgName,
        orgRole,
        orgBillingType,
    } = useSettings();

    const { themePref, setThemePref, isDark, colors, accent, setAccent, fontSize, setFontSize } = useTheme();
    const tvScreenMode = useTvScreenMode();

    // The name to use wherever THE COMPANION is the subject of a sentence on this
    // screen. Same derivation as ChatScreen's, deliberately — one companion, one
    // name, whichever screen you are on.
    // ⚠️ Not for brand strings. "Support Imotara", "How to use Imotara" and
    // "Imotara Mobile" are the PRODUCT and must never be renamed.
    const effectiveCompanionName = toneContext?.companion?.name?.trim() || "Imotara";

    const toastRef = useRef<ToastHandle>(null);
    const notify = (message: string, kind: "error" | "info" | "success" = "error") =>
        toastRef.current?.show(message, kind);

    const messageCount = (history as HistoryRecord[]).length;

    // ✅ Fix implicit-any error by typing callback param
    const unsyncedCount = (history as HistoryRecord[]).filter(
        (h: HistoryRecord) => !h.isSynced
    ).length;

    // ✅ Account backup gate (soft gating)
    const cloudGate = gate("CLOUD_SYNC", licenseTier);

    // ✅ Keep real gating for production, but allow DEBUG builds to test sync reliability
    // #94: 'Back up now' needs the opt-in switch on and a real account.
    const [cloudBackupOn, setCloudBackupOn] = useCloudBackup();
    const canCloudSync = (cloudBackupOn && !!accessToken) || DEBUG_UI_ENABLED;
    // ⛔ Cloud REPLIES are a different thing from cloud BACKUP — they stay on the
    // plan gate (owner: replies never default to on-device). Found in the
    // 14 Nov simulator test: tying Analysis Mode to backup locked 'Online' for all.
    const canUseCloudReplies = cloudGate.enabled || DEBUG_UI_ENABLED;

    // ✅ TS-safe reason: only exists when enabled === false
    const cloudGateReason = !cloudGate.enabled ? cloudGate.reason : undefined;

    // ── Feature gates (Imotara Plus tier controls) ────────────────────────────
    const ttsAdvancedGate     = gate("TTS_ADVANCED",      licenseTier);
    const searchModeGate      = gate("SEARCH_MODE",       licenseTier);
    const replyCadenceGate    = gate("REPLY_CADENCE",     licenseTier);
    const companionLetterGate = gate("COMPANION_LETTER",  licenseTier);
    const growthArcGate       = gate("GROWTH_ARC",        licenseTier);
    const childSafeModeGate   = gate("CHILD_SAFE_MODE",   licenseTier);
    const multiProfileGate    = gate("MULTI_PROFILE",     licenseTier);
    // ─────────────────────────────────────────────────────────────────────────

    // ✅ QA hardening: avoid setState after leaving screen
    const mountedRef = React.useRef(true);
    React.useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    // ✅ QA hardening: prevent double-taps on async tools
    const busyRef = React.useRef<{
        testRemote: boolean;
        pushOnly: boolean;
        syncNow: boolean;
        donate: boolean;
    }>({ testRemote: false, pushOnly: false, syncNow: false, donate: false });

    // Per-button donate loading state (null = idle, otherwise the preset id being processed)
    const [donatingId, setDonatingId] = React.useState<string | null>(null);

    // ─── Profile sync (Supabase cross-device) ────────────────────────────────
    // Capture initial toneContext to decide whether to pull from server on mount.
    // Updated on sign-out so a subsequent sign-in (different user, same device session)
    // gets the fresh empty defaults instead of the previous user's stale name.
    const initialToneRef = React.useRef(toneContext);
    React.useEffect(() => {
        if (!accessToken) initialToneRef.current = toneContext;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [accessToken]);

    // Pull: on sign-in, fetch profile from server and merge with local (server fills empty fields)
    // ── Individual wellbeing reporting consent (org members only) ────────────
    //
    // Owner's spec: ONE checkbox, ON while the account is on an organisational
    // licence and OFF otherwise. Off means the org admin sees NO user-specific
    // data for this person — but they are STILL counted in the organisation's
    // aggregate. Opting out is exclusion from identification, not from the
    // numbers, and the copy below has to say so or the control is misleading.
    //
    // `applicable` is decided by the server, the only place that knows whether
    // there is an active EDU/NGO membership. We render nothing when it is
    // false: a personal user should never see a control implying that somebody
    // could be watching them.
    // 🔴 Android donation presets must match the checkout they open.
    //
    // The button opens {base}/donate, which has been banded by country since
    // web c039082 — but this screen rendered India's flat ladder to everyone,
    // so a donor abroad saw ₹49/₹99/₹199 and then landed on different numbers.
    // Still INR: banding decides how many rupees to ask, not which currency.
    // ⚠️ iOS never reaches this — donations there are Apple's tip jar.
    const [donationPresets, setDonationPresets] = React.useState(DONATION_UI_PRESETS);

    React.useEffect(() => {
        if (Platform.OS === "ios") return;
        let cancelled = false;
        fetchDonationPresets(getApiBaseUrl())
            .then((p) => { if (!cancelled) setDonationPresets(p as typeof DONATION_UI_PRESETS); })
            .catch(() => {});   // the helper already falls back; this is belt-and-braces
        return () => { cancelled = true; };
    }, []);

    const [reportConsentApplicable, setReportConsentApplicable] = React.useState(false);
    const [reportConsent, setReportConsent] = React.useState(false);
    const [reportConsentOrg, setReportConsentOrg] = React.useState<string | null>(null);
    const [reportConsentSaving, setReportConsentSaving] = React.useState(false);

    React.useEffect(() => {
        if (!accessToken) { setReportConsentApplicable(false); return; }
        const base = getApiBaseUrl();
        if (!base) return;
        let cancelled = false;
        fetchWithTimeout(`${base}/api/org/report-consent`, {
            headers: { Authorization: `Bearer ${accessToken}` },
        }, 12_000)
            .then((r) => (r.ok ? r.json() : null))
            .then((j) => {
                if (cancelled || !j) return;
                setReportConsentApplicable(!!j.applicable);
                setReportConsent(!!j.consent);
                setReportConsentOrg(j.orgName ?? null);
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [accessToken]);

    const toggleReportConsent = useCallback(async (next: boolean) => {
        const base = getApiBaseUrl();
        if (!base || !accessToken) return;
        setReportConsent(next);          // optimistic
        setReportConsentSaving(true);
        try {
            const r = await fetchWithTimeout(`${base}/api/org/report-consent`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
                body: JSON.stringify({ consent: next }),
            }, 12_000);
            // Revert rather than leave the UI claiming a privacy choice that
            // was never saved.
            if (!r.ok) setReportConsent(!next);
        } catch {
            setReportConsent(!next);
        } finally {
            setReportConsentSaving(false);
        }
    }, [accessToken]);

    React.useEffect(() => {
        if (!accessToken) return;
        const base = getApiBaseUrl();
        if (!base) return;
        fetchWithTimeout(`${base}/api/profile/sync`, { headers: { Authorization: `Bearer ${accessToken}` } }, 12_000)
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
                if (!mountedRef.current) return;
                const srv = data?.toneContext;
                if (!srv) return;
                // Merge: local value wins if non-empty, server fills empty fields ⇒ lib/profileMerge
                setToneContext(mergeServerProfile(toneContext, srv) as any);
            })
            .catch(() => {}); // silent — sync is best-effort
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [accessToken]);

    // Push: when toneContext changes and user is logged in, sync to server (debounced 2s)
    React.useEffect(() => {
        if (!accessToken) return;
        const base = getApiBaseUrl();
        if (!base) return;
        const timer = setTimeout(() => {
            if (!mountedRef.current) return;
            fetchWithTimeout(`${base}/api/profile/sync`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
                body: JSON.stringify(toneContext ?? {}),
            }, 12_000).catch(() => {
                if (mountedRef.current) {
                    showLinkStatus(t.linkSaveFailed);
                }
            });
        }, 2000);
        return () => clearTimeout(timer);
    }, [toneContext, accessToken]);
    // ─────────────────────────────────────────────────────────────────────────

    // ✅ Daily check-in reminder
    const [reminderEnabled, setReminderEnabled] = React.useState(false);
    // Pause / turn off. Owner decision 2026-10-13 (option a): Free may pause
    // 3 or 5 days; paid tiers may turn reminders off for good.
    const [snoozedUntil, setSnoozedUntil] = React.useState<Date | null>(null);

    React.useEffect(() => {
        getSnoozedUntil().then(setSnoozedUntil).catch(() => {});
    }, []);

    const handleSnooze = async (days: 3 | 5) => {
        const until = await snoozeCheckInReminder(days);
        setSnoozedUntil(until);
    };

    // ⚠️ PAID CONTROL. Mirrors the web "Turn off" button; free tiers are offered
    // pause only. gate() is the same helper every other tier control uses, so
    // this cannot drift from the licensing model.
    const canDisableReminders = licenseTier !== "free";

    const handleDisableReminders = async () => {
        await disableCheckInReminder();
        setReminderEnabled(false);
        setSnoozedUntil(null);
    };

    const handleResume = async () => {
        await resumeCheckInReminder();
        setSnoozedUntil(null);
        // Put the reminder back now rather than waiting for the next app open.
        if (reminderEnabled) {
            await scheduleCheckInReminder(reminderHour, reminderMinute, notifSound, notifBadge)
                .catch(() => {});
        }
    };
    const [reminderLoading, setReminderLoading] = React.useState(false);
    const [reminderHour, setReminderHour] = React.useState(DEFAULT_HOUR);
    const [reminderMinute, setReminderMinute] = React.useState(DEFAULT_MINUTE);
    // N-3: notification sound + badge
    const [notifSound, setNotifSound] = React.useState(false);
    const [notifBadge, setNotifBadge] = React.useState(false);
    // N-2: inactivity threshold
    const [inactivityHours, setInactivityHours] = React.useState(DEFAULT_INACTIVITY_HOURS);
    const INACTIVITY_OPTIONS = [24, 48, 72, 168] as const;
    const inactivityLabel = (h: number) => h === 168 ? fmt(t.daysN, { n: 7 }) : h === 24 ? t.dayOne : fmt(t.hoursN, { n: h });

    React.useEffect(() => {
        isCheckInReminderEnabled().then(setReminderEnabled).catch(() => {});
        getSavedReminderTime().then(({ hour, minute }) => {
            setReminderHour(hour);
            setReminderMinute(minute);
        }).catch(() => {});
        getSavedNotifPrefs().then(({ sound, badge, inactivityHours: ih }) => {
            setNotifSound(sound);
            setNotifBadge(badge);
            setInactivityHours(ih);
        }).catch(() => {});
    }, []);

    const handleReminderToggle = async (value: boolean) => {
        if (reminderLoading) return;
        setReminderLoading(true);
        try {
            if (value) {
                const result = await scheduleCheckInReminderWithReason(reminderHour, reminderMinute, notifSound, notifBadge);
                if (!mountedRef.current) return;
                if (result.ok) {
                    setReminderEnabled(true);
                } else if (result.reason === "permission") {
                    appAlert(
                        t.reminderPermTitle,
                        t.reminderPermBody,
                        [
                            { text: t.notNow, style: "cancel" },
                            { text: t.openSettings, onPress: () => Linking.openSettings() },
                        ]
                    );
                } else if (result.reason === "unavailable") {
                    appAlert(
                        t.reminderUnavailableTitle,
                        t.reminderUnavailableBody
                    );
                } else {
                    // ⚠️ This is the branch that used to say "Permission needed"
                    // and offer Open Settings. Permission is granted here — the
                    // scheduling itself failed. Sending anyone to device
                    // settings for it wastes their time (it wasted an hour of
                    // the owner's). See ReminderFailureReason.
                    appAlert(
                        t.reminderFailedTitle,
                        t.reminderFailedBody
                    );
                }
            } else {
                await cancelCheckInReminder();
                // Off means off — a "we miss you" nudge armed during an earlier
                // chat must not fire two days after reminders were disabled.
                await cancelInactivityReminder();
                if (mountedRef.current) setReminderEnabled(false);
            }
        } catch {
            // non-fatal
        } finally {
            if (mountedRef.current) setReminderLoading(false);
        }
    };

    const handleReminderTimeChange = async (hour: number, minute: number) => {
        setReminderHour(hour);
        setReminderMinute(minute);
        if (reminderEnabled) {
            await scheduleCheckInReminder(hour, minute, notifSound, notifBadge).catch(() => {});
        }
    };

    const handleNotifSoundToggle = async (value: boolean) => {
        setNotifSound(value);
        await saveNotifPrefs({ sound: value });
        if (reminderEnabled) {
            await scheduleCheckInReminder(reminderHour, reminderMinute, value, notifBadge).catch(() => {});
        }
    };

    const handleNotifBadgeToggle = async (value: boolean) => {
        setNotifBadge(value);
        await saveNotifPrefs({ badge: value });
        if (reminderEnabled) {
            await scheduleCheckInReminder(reminderHour, reminderMinute, notifSound, value).catch(() => {});
        }
    };

    const handleInactivityChange = async (hours: number) => {
        setInactivityHours(hours);
        await saveNotifPrefs({ inactivityHours: hours });
    };

    // Emotional fingerprint — computed from history, memoized
    const emotionalFingerprint = React.useMemo(() => {
        const now = Date.now();
        const dayMs = 86_400_000;
        const relevant = (history as HistoryRecord[]).filter((h) => h.from === "user" && h.emotion && h.emotion !== "neutral");
        if (relevant.length < 3) return null;
        const last30 = relevant.filter((h) => (h.timestamp ?? 0) >= now - 30 * dayMs);
        const freq: Record<string, number> = {};
        for (const h of last30) freq[h.emotion!] = (freq[h.emotion!] ?? 0) + 1;
        const total = Object.values(freq).reduce((s, n) => s + n, 0);
        const topEmotions = Object.entries(freq)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4)
            .map(([e, c]) => ({ emotion: e, pct: total > 0 ? Math.round((c / total) * 100) : 0 }));
        const last3 = relevant.filter((h) => (h.timestamp ?? 0) >= now - 3 * dayMs);
        const prev4 = relevant.filter((h) => { const ts = h.timestamp ?? 0; return ts >= now - 7 * dayMs && ts < now - 3 * dayMs; });
        let trend: "lighter" | "heavier" | "steady" | null = null;
        if (last3.length >= 2 && prev4.length >= 2) {
            const avg = (arr: HistoryRecord[]) => arr.reduce((s, h) => s + ((h as any).intensity ?? 0.5), 0) / arr.length;
            const diff = avg(last3) - avg(prev4);
            trend = diff < -0.08 ? "lighter" : diff > 0.08 ? "heavier" : "steady";
        }
        return { topEmotions, trend, totalRecords: relevant.length };
    }, [history]);

    // Companion memory
    const [memories, setMemories] = React.useState<MemoryItem[]>([]);
    const [deletingMemoryId, setDeletingMemoryId] = React.useState<string | null>(null);
    const [editingMemoryId, setEditingMemoryId] = React.useState<string | null>(null);
    const [editingMemoryText, setEditingMemoryText] = React.useState("");
    const [addingMemory, setAddingMemory] = React.useState(false);
    const [newMemoryText, setNewMemoryText] = React.useState("");
    const [memoryInputFocused, setMemoryInputFocused] = React.useState(false);
    const [editMemoryInputFocused, setEditMemoryInputFocused] = React.useState(false);
    const MEMORY_MAX_LENGTH = 500;
    React.useEffect(() => {
        // #94 "keep, but hide": reload when the person changes (sign-in / sign-out).
        const load = () => { loadMemories().then(setMemories).catch(() => {}); };
        load();
        return onPersonalDataChanged(load);
    }, []);

    // Feedback / bug report
    const [feedbackType, setFeedbackType] = React.useState<"feedback" | "bug">("feedback");
    const [feedbackText, setFeedbackText] = React.useState("");
    const [feedbackStatus, setFeedbackStatus] = React.useState<string | null>(null);
    const feedbackStatusTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
    React.useEffect(() => () => { if (feedbackStatusTimerRef.current) clearTimeout(feedbackStatusTimerRef.current); }, []);

    // Account deletion
    const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);
    const handleRemoveMemory = (id: string) => {
        setDeletingMemoryId(id);
        removeMemory(id)
            .then(() => setMemories((prev) => prev.filter((m) => m.id !== id)))
            .catch(() => {})
            .finally(() => setDeletingMemoryId(null));
    };
    const handleStartEditMemory = (m: MemoryItem) => {
        setEditingMemoryId(m.id);
        setEditingMemoryText(m.text);
    };
    const handleSaveEditMemory = (id: string) => {
        const trimmed = editingMemoryText.trim();
        if (!trimmed) { setEditingMemoryId(null); return; }
        updateMemory(id, trimmed)
            .then(() => setMemories((prev) => prev.map((m) => m.id === id ? { ...m, text: trimmed } : m)))
            .catch(() => {});
        setEditingMemoryId(null);
        setEditingMemoryText("");
    };
    const handleClearMemories = () => {
        appAlert(
            t.memClearTitle,
            fmt(t.memClearBody, { name: effectiveCompanionName }),
            [
                { text: t.cancel, style: "cancel" },
                {
                    text: t.clear,
                    style: "destructive",
                    onPress: () => {
                        clearMemories().then(() => setMemories([])).catch(() => {});
                    },
                },
            ]
        );
    };

    const handleAddMemory = () => {
        const trimmed = newMemoryText.trim();
        if (!trimmed) { setAddingMemory(false); return; }
        addMemory({ text: trimmed, source: "manual" })
            .then(() => loadMemories())
            .then(setMemories)
            .catch(() => {});
        setNewMemoryText("");
        setAddingMemory(false);
    };

    // NF-3: Family snapshot share
    const [familySnapUrl, setFamilySnapUrl] = React.useState<string | null>(null);

    async function generateFamilySnapshotMobile() {
        try {
            const EMOTION_MAP: Record<string, string> = {
                joy: "joy", happiness: "joy", happy: "joy", hopeful: "hopeful",
                sadness: "sadness", sad: "sadness", grief: "grief",
                anxiety: "anxiety", anxious: "anxiety", stressed: "stressed",
                anger: "anger", angry: "anger", fear: "fear", neutral: "neutral",
            };
            const history: any[] = store.history ?? [];
            const now = Date.now();
            const week: string[] = Array.from({ length: 7 }, (_, i) => {
                const dayStart = now - (6 - i) * 86_400_000;
                const dayEnd = dayStart + 86_400_000;
                const dayMsgs = history.filter((m: any) => m.timestamp >= dayStart && m.timestamp < dayEnd && m.from === "user");
                const withEmotion = dayMsgs.find((m: any) => m.emotion || m.moodHint);
                const raw = withEmotion?.emotion ?? withEmotion?.moodHint ?? "neutral";
                return EMOTION_MAP[raw.toLowerCase()] ?? "neutral";
            });
            const freq: Record<string, number> = {};
            for (const e of week) freq[e] = (freq[e] ?? 0) + 1;
            const dominant = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "neutral";
            const challengeRaw = await AsyncStorage.getItem("imotara.challenge30.v1").catch(() => null);
            const challengeData = challengeRaw ? JSON.parse(challengeRaw) : {};
            const reflectionDays = Array.isArray(challengeData.completedDays) ? challengeData.completedDays.filter((d: number) => d < 7).length : 0;
            const snap = {
                displayName: (toneContext?.user?.name ?? ""),
                week,
                dominant,
                reflectionDays,
                generatedAt: new Date().toISOString().slice(0, 10),
            };
            const encoded = btoa(encodeURIComponent(JSON.stringify(snap)));
            // ⛔ BUSINESS.siteUrl, never the API base and never a hardcoded host.
            // This link gets SHARED — it has to be imotara.com on the other
            // person's screen. See the note on siteUrl in config/businessIdentity.
            const url = `${BUSINESS.siteUrl}/family/view?snap=${encoded}`;
            setFamilySnapUrl(url);
            return url;
        } catch {
            return null;
        }
    }

    async function shareFamilySnapshot() {
        const url = familySnapUrl ?? await generateFamilySnapshotMobile();
        if (!url) return;
        try {
            await Share.share({ message: fmt(t.snapshotShareMessage, { url }), url });
        } catch { /* user cancelled */ }
    }

    // ── Accordion section open/closed state ─────────────────────────────────
    const [showUpgradeSheet, setShowUpgradeSheet] = React.useState(false);
    // #361 step 28: tokens on ⇒ "Tokens" instead of Plus plans; TV shows no donate / manage subscription.
    const tokensOnNow = useTokensOn();
    const { t: tokT } = useScreenText("tokens", TOKENS_EN);
    const [sectionAccount, setSectionAccount] = React.useState(false);
    const [sectionAppearance, setSectionAppearance] = React.useState(false);
    const [sectionCompanion, setSectionCompanion] = React.useState(false);
    const [sectionPrivacy, setSectionPrivacy] = React.useState(false);
    const [sectionSupport, setSectionSupport] = React.useState(true);
    const [sectionAdvancedMobile, setSectionAdvancedMobile] = React.useState(false);
    const [sectionMindset, setSectionMindset] = React.useState(false);

    const settingsScrollRef = React.useRef<import("react-native").ScrollViewInstance>(null);
    // Refs for each section header View — used with measure() for absolute positioning.
    const sectionRefs = React.useRef<Record<string, import("react-native").HostInstance | null>>({});
    // Current scroll offset — needed to compute target scroll Y from screen coordinates.
    const scrollOffsetY = React.useRef(0);

    // Single settings that can be scrolled to exactly (not just their section) — the
    // chat's "Choose a time" and Settings search land ON the reminder, not on the
    // top of Experience (Dec release check, 26 Nov 2026). Add an id here by wrapping
    // the card in <View ref={itemRef("<catalog id>")} collapsable={false}>.
    const itemRefs = React.useRef<Record<string, import("react-native").HostInstance | null>>({});
    const itemRef = React.useCallback((id: string) => (el: import("react-native").HostInstance | null) => { itemRefs.current[id] = el; }, []);

    const handleSearchSelect = React.useCallback((sectionKey: string, settingId?: string) => {
        const sectionMap: Record<string, React.Dispatch<React.SetStateAction<boolean>>> = {
            companion: setSectionCompanion,
            experience: setSectionAppearance,
            privacy: setSectionPrivacy,
            mindset: setSectionMindset,
            advanced: setSectionAdvancedMobile,
            account: setSectionAccount,
            support: setSectionSupport,
        };
        const setter = sectionMap[sectionKey];
        if (setter) setter(true);

        // After accordion opens, use measure() to get absolute screen Y of both the
        // section header and the ScrollView, then compute exact scroll target.
        // Formula: targetY = scrollOffset + (sectionScreenY - scrollViewScreenY) - padding
        // measure() gives absolute screen coords and works on both Old and New Architecture.
        setTimeout(() => {
            const sectionRef = (settingId ? itemRefs.current[settingId] : null) ?? sectionRefs.current[sectionKey];
            const scrollView = settingsScrollRef.current;
            if (!sectionRef || !scrollView) return;

            sectionRef.measure((_x, _y, _w, _h, _pageX, sectionScreenY) => {
                (scrollView as any).measure(
                    (_sx: number, _sy: number, _sw: number, _sh: number, _spX: number, scrollViewScreenY: number) => {
                        const targetY = scrollOffsetY.current + (sectionScreenY - scrollViewScreenY) - 16;
                        scrollView.scrollTo({ y: Math.max(0, targetY), animated: true });
                    }
                );
            });
        }, 350);
    }, []);

    // navigation.navigate("Settings", { focus: "<catalog id>" }) opens that setting.
    const focusId: string | undefined = route?.params?.focus;
    // Owner 20 Dec 2026 (TV first, then "web and phone too"): after signing in from Settings
    // (Google, Apple, email, phone QR on a TV) the app stayed on Settings — confusing ⇒ go to the
    // chat. Only while Settings is the screen in front, only on the signed-out → signed-in change
    // (the sign-in buttons show for !accessToken). Same rule on the web (afterSignInTarget).
    const wasSignedOut = React.useRef(!accessToken);
    React.useEffect(() => {
        const wasOut = wasSignedOut.current;
        wasSignedOut.current = !accessToken;
        if (!wasOut || !accessToken) return;
        if (navigation.isFocused?.() === false) return;
        navigation.navigate("Chat");
    }, [accessToken, navigation]);

    // #290 TV: chat ••• → "Sign in" opens Settings with focus "tv_signin" ⇒ scroll to and FOCUS
    // "Sign in with your phone" (it sat off-screen below 'Your plan', nothing focused — owner 20 Dec).
    const [tvSignInFocus, setTvSignInFocus] = React.useState(false);
    React.useEffect(() => {
        if (!focusId) return;
        if (Platform.isTV && focusId === TV_SIGNIN_FOCUS) {
            setTvSignInFocus(true);
            setTimeout(() => setTvSignInFocus(false), 2000); // one-off: a later visit is not pulled there
            handleSearchSelect("plan", TV_SIGNIN_FOCUS);
            navigation.setParams?.({ focus: undefined });
            return;
        }
        const entry = SETTINGS_CATALOG.find((e) => e.id === focusId);
        if (entry) handleSearchSelect(entry.sectionKey, entry.id);
        navigation.setParams?.({ focus: undefined }); // once — a later tab tap opens at the top
    }, [focusId, handleSearchSelect, navigation]);

    // ── Mindset Analysis Toggles ─────────────────────────────────────────────
    const MOOD_CHART_KEY = "imotara.mood.chart.show.v1";
    const [moodChartEnabled, setMoodChartEnabled] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(MOOD_CHART_KEY).then((v) => setMoodChartEnabled(v !== "0")).catch(() => {}); }, []);
    const handleMoodChartToggle = async (val: boolean) => { setMoodChartEnabled(val); await AsyncStorage.setItem(MOOD_CHART_KEY, val ? "1" : "0").catch(() => {}); };

    const MINDSET_PREFS_KEY = "imotara:mindset.analysis.prefs.v1";
    type MindsetPrefs = { today: boolean; week7: boolean; days30: boolean; allTime: boolean };
    const [mindsetPrefs, setMindsetPrefs] = React.useState<MindsetPrefs>({ today: false, week7: false, days30: false, allTime: false });
    React.useEffect(() => {
        AsyncStorage.getItem(MINDSET_PREFS_KEY).then((raw) => {
            if (raw) setMindsetPrefs((p) => ({ ...p, ...JSON.parse(raw) }));
        }).catch(() => {});
    }, []);
    const handleMindsetToggle = async (key: keyof MindsetPrefs) => {
        const next = { ...mindsetPrefs, [key]: !mindsetPrefs[key] };
        setMindsetPrefs(next);
        await AsyncStorage.setItem(MINDSET_PREFS_KEY, JSON.stringify(next)).catch(() => {});
    };

    // A-5: Storage summary (loaded once when component mounts)
    const [storageSummary, setStorageSummary] = React.useState<{
        emotionCount: number;
        totalKB: number;
    } | null>(null);

    React.useEffect(() => {
        (async () => {
            try {
                const emotionRaw = await AsyncStorage.getItem("imotara:history:v1").catch(() => null);
                const emotionArr: unknown[] = (() => {
                    try { return JSON.parse(emotionRaw ?? "[]"); } catch { return []; }
                })();
                // Approximate total KB from the main stored blobs
                const keys = [
                    "imotara:history:v1",
                    "imotara_settings_v1",
                    "imotara.challenge30.v1",
                ];
                let totalBytes = 0;
                for (const k of keys) {
                    const v = await AsyncStorage.getItem(k).catch(() => null);
                    if (v) totalBytes += v.length;
                }
                setStorageSummary({
                    emotionCount: emotionArr.length,
                    totalKB: Math.round(totalBytes / 1024),
                });
            } catch {
                // non-fatal
            }
        })();
    }, []);

    // C-3: Show timestamps toggle (mobile) — default ON
    const SHOW_TIMESTAMPS_KEY = "imotara.chat.showTimestamps.v1";
    const [showChatTimestamps, setShowChatTimestamps] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(SHOW_TIMESTAMPS_KEY)
            .then((v) => setShowChatTimestamps(v === null ? true : v === "1"))
            .catch(() => {});
    }, []);
    const handleShowTimestampsToggle = async (val: boolean) => {
        setShowChatTimestamps(val);
        await AsyncStorage.setItem(SHOW_TIMESTAMPS_KEY, val ? "1" : "0").catch(() => {});
    };

    // M-2: Auto-cleanup (mobile)
    const AUTO_CLEANUP_KEY = "imotara.history.autoCleanupDays.v1";
    const [autoCleanupDays, setAutoCleanupDays] = React.useState(0);
    const AUTO_CLEANUP_OPTIONS = [0, 30, 60, 90] as const;
    React.useEffect(() => {
        AsyncStorage.getItem(AUTO_CLEANUP_KEY).then((v) => {
            const n = parseInt(v ?? "0", 10);
            setAutoCleanupDays(isFinite(n) ? n : 0);
        }).catch(() => {});
    }, []);
    const handleAutoCleanupChange = async (days: number) => {
        setAutoCleanupDays(days);
        await AsyncStorage.setItem(AUTO_CLEANUP_KEY, String(days)).catch(() => {});
        if (days > 0) {
            try {
                const raw = await AsyncStorage.getItem("imotara:history:v1").catch(() => null);
                if (!raw) return;
                const arr: { timestamp?: number }[] = JSON.parse(raw);
                const cutoff = Date.now() - days * 86_400_000;
                const kept = arr.filter((r) => (r.timestamp ?? Date.now()) >= cutoff);
                await AsyncStorage.setItem("imotara:history:v1", JSON.stringify(kept)).catch(() => {});
            } catch { /* non-fatal */ }
        }
    };

    // O-1: Feature discovery reset
    const [discoveryResetMsg, setDiscoveryResetMsg] = React.useState<string | null>(null);
    const handleDiscoveryReset = async () => {
        // Both keys cleared for migration compatibility (old key: imotara.discovery.v1)
        await Promise.all([
            AsyncStorage.removeItem("imotara.onboarding.discovery.v1").catch(() => {}),
            AsyncStorage.removeItem("imotara.discovery.v1").catch(() => {}),
        ]);
        setDiscoveryResetMsg(t.discoveryResetDone);
    };

    // O-2: Restart onboarding
    const ONBOARDING_DONE_KEY = "imotara.onboarding.done.v1";
    const [onboardingResetMsg, setOnboardingResetMsg] = React.useState<string | null>(null);
    const handleRestartOnboarding = () => {
        appAlert(
            t.onboardingRestartTitle,
            t.onboardingRestartBody,
            [
                { text: t.cancel, style: "cancel" },
                {
                    text: t.restart, style: "destructive",
                    onPress: async () => {
                        // ⛔ NOT removeItem: an empty key now means "first open" (#97a),
                        // which applies defaults instead of showing the setup.
                        await AsyncStorage.setItem(ONBOARDING_DONE_KEY, "restart").catch(() => {});
                        setOnboardingResetMsg(t.onboardingRestartDone);
                    },
                },
            ]
        );
    };

    // H-2: Haptic intensity
    const HAPTIC_INTENSITY_KEY = "imotara.haptic.intensity.v1";
    const [hapticIntensity, setHapticIntensity] = React.useState<"off" | "light" | "strong">("light");
    React.useEffect(() => {
        AsyncStorage.getItem(HAPTIC_INTENSITY_KEY).then((v) => {
            if (v === "off" || v === "light" || v === "strong") setHapticIntensity(v);
        }).catch(() => {});
    }, []);
    const handleHapticIntensityChange = async (val: "off" | "light" | "strong") => {
        setHapticIntensity(val);
        // Apply it now, not just on disk. The stored value was only read when
        // ChatScreen mounted, so changing this setting and going straight back
        // to a chat already open did nothing until the app was restarted.
        applyHapticIntensity(val);
        await AsyncStorage.setItem(HAPTIC_INTENSITY_KEY, val).catch(() => {});
    };

    // Reduced motion
    const REDUCED_MOTION_KEY = "imotara.reduced.motion.v1";
    const [reducedMotion, setReducedMotion] = React.useState(false);
    React.useEffect(() => { AsyncStorage.getItem(REDUCED_MOTION_KEY).then((v) => setReducedMotion(v === "1")).catch(() => {}); }, []);
    const handleReducedMotionToggle = async (val: boolean) => { setReducedMotion(val); await AsyncStorage.setItem(REDUCED_MOTION_KEY, val ? "1" : "0").catch(() => {}); };

    // V-1: Voice max duration
    const VOICE_MAX_DURATION_KEY = "imotara.voice.maxDuration.v1";
    const [voiceMaxDuration, setVoiceMaxDuration] = React.useState(60);
    const VOICE_DURATION_OPTIONS = [30, 60, 120, 300] as const;
    React.useEffect(() => {
        AsyncStorage.getItem(VOICE_MAX_DURATION_KEY).then((v) => {
            const n = parseInt(v ?? "60", 10);
            setVoiceMaxDuration(isFinite(n) ? n : 60);
        }).catch(() => {});
    }, []);
    const handleVoiceDurationChange = async (secs: number) => {
        setVoiceMaxDuration(secs);
        await AsyncStorage.setItem(VOICE_MAX_DURATION_KEY, String(secs)).catch(() => {});
    };
    const voiceDurationLabel = (s: number) => s < 60 ? fmt(t.secondsShort, { n: s }) : fmt(t.minutesShort, { n: s / 60 });

    // V-2: Recording quality
    const VOICE_QUALITY_KEY = "imotara.voice.quality.v1";
    const [voiceQuality, setVoiceQuality] = React.useState<"high" | "low">("high");
    React.useEffect(() => {
        AsyncStorage.getItem(VOICE_QUALITY_KEY).then((v) => {
            if (v === "low" || v === "high") setVoiceQuality(v);
        }).catch(() => {});
    }, []);
    const handleVoiceQualityChange = async (val: "high" | "low") => {
        setVoiceQuality(val);
        await AsyncStorage.setItem(VOICE_QUALITY_KEY, val).catch(() => {});
    };

    // V-3: Online transcription toggle
    const VOICE_CLOUD_KEY = "imotara.voice.cloudTranscription.v1";
    const [voiceCloudTranscription, setVoiceCloudTranscription] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(VOICE_CLOUD_KEY).then((v) => {
            setVoiceCloudTranscription(v !== "0");
        }).catch(() => {});
    }, []);
    const handleVoiceCloudToggle = async (val: boolean) => {
        setVoiceCloudTranscription(val);
        await AsyncStorage.setItem(VOICE_CLOUD_KEY, val ? "1" : "0").catch(() => {});
    };

    // V-4: Voice transcription confirmation
    const HANDSFREE_KEY = "imotara:handsfree.v1";
    const [handsfree, setHandsfree] = React.useState(false);
    React.useEffect(() => {
        AsyncStorage.getItem(HANDSFREE_KEY).then((v) => setHandsfree(v === "1")).catch(() => {});
    }, []);
    const handleHandsfreeToggle = async (val: boolean) => {
        setHandsfree(val);
        await AsyncStorage.setItem(HANDSFREE_KEY, val ? "1" : "0").catch(() => {});
    };

    const VOICE_CONFIRM_KEY = "imotara.voice.confirmTranscription.v1";
    const [voiceConfirm, setVoiceConfirm] = React.useState(false);
    React.useEffect(() => {
        AsyncStorage.getItem(VOICE_CONFIRM_KEY).then((v) => {
            setVoiceConfirm(v === "1");
        }).catch(() => {});
    }, []);
    const handleVoiceConfirmToggle = async (val: boolean) => {
        setVoiceConfirm(val);
        await AsyncStorage.setItem(VOICE_CONFIRM_KEY, val ? "1" : "0").catch(() => {});
    };

    const VOICE_AUTOSEND_KEY = "imotara.voice.autoSend.v1";
    const [voiceAutoSend, setVoiceAutoSend] = React.useState(false);
    React.useEffect(() => {
        AsyncStorage.getItem(VOICE_AUTOSEND_KEY).then((v) => {
            setVoiceAutoSend(v === "1");
        }).catch(() => {});
    }, []);
    const handleVoiceAutoSendToggle = async (val: boolean) => {
        setVoiceAutoSend(val);
        await AsyncStorage.setItem(VOICE_AUTOSEND_KEY, val ? "1" : "0").catch(() => {});
    };

    const REL_BACKDROP_KEY = "imotara.chat.relationshipBackdrop.v1";
    const [relationshipBackdrop, setRelationshipBackdrop] = React.useState(false);
    React.useEffect(() => {
        AsyncStorage.getItem(REL_BACKDROP_KEY).then((v) => {
            setRelationshipBackdrop(v === "1");
        }).catch(() => {});
    }, []);
    const handleRelationshipBackdropToggle = async (val: boolean) => {
        setRelationshipBackdrop(val);
        await AsyncStorage.setItem(REL_BACKDROP_KEY, val ? "1" : "0").catch(() => {});
    };

    // T-1: TTS rate + pitch
    const TTS_RATE_KEY = "imotara.tts.rate.v1";
    const TTS_PITCH_KEY = "imotara.tts.pitch.v1";
    const [ttsRate, setTtsRate] = React.useState(0.95);
    const [ttsPitch, setTtsPitch] = React.useState(1.0);
    React.useEffect(() => {
        AsyncStorage.getItem(TTS_RATE_KEY).then((v) => {
            const r = parseFloat(v ?? "0.95");
            if (isFinite(r)) setTtsRate(r);
        }).catch(() => {});
        AsyncStorage.getItem(TTS_PITCH_KEY).then((v) => {
            const p = parseFloat(v ?? "1.0");
            if (isFinite(p)) setTtsPitch(p);
        }).catch(() => {});
    }, []);
    const handleTtsRateChange = async (val: number) => {
        const clamped = Math.round(val * 20) / 20; // snap to 0.05 steps
        setTtsRate(clamped);
        await AsyncStorage.setItem(TTS_RATE_KEY, String(clamped)).catch(() => {});
    };
    const handleTtsPitchChange = async (val: number) => {
        const clamped = Math.round(val * 20) / 20;
        setTtsPitch(clamped);
        await AsyncStorage.setItem(TTS_PITCH_KEY, String(clamped)).catch(() => {});
    };

    // M-1: Memory max items
    const MEMORY_MAX_ITEMS_KEY = "imotara.memory.maxItems.v1";
    const [memoryMaxItems, setMemoryMaxItems] = React.useState(12);
    const MEMORY_MAX_OPTIONS = [6, 12, 20, 30] as const;
    React.useEffect(() => {
        AsyncStorage.getItem(MEMORY_MAX_ITEMS_KEY).then((v) => {
            const n = parseInt(v ?? "12", 10);
            setMemoryMaxItems(isFinite(n) ? n : 12);
        }).catch(() => {});
    }, []);
    const handleMemoryMaxItemsChange = async (n: number) => {
        setMemoryMaxItems(n);
        await AsyncStorage.setItem(MEMORY_MAX_ITEMS_KEY, String(n)).catch(() => {});
    };

    // M-3: Online status poll interval
    const STATUS_POLL_KEY = "imotara.status.pollInterval.v1";
    const [statusPollInterval, setStatusPollInterval] = React.useState(15);
    const STATUS_POLL_OPTIONS = [10, 15, 30, 60] as const;
    React.useEffect(() => {
        AsyncStorage.getItem(STATUS_POLL_KEY).then((v) => {
            const n = parseInt(v ?? "15", 10);
            setStatusPollInterval(isFinite(n) ? n : 15);
        }).catch(() => {});
    }, []);
    const handleStatusPollChange = async (secs: number) => {
        setStatusPollInterval(secs);
        await AsyncStorage.setItem(STATUS_POLL_KEY, String(secs)).catch(() => {});
    };

    // Chat behaviour toggles
    const SEARCH_MODE_KEY = "imotara.search.mode.v1";
    const [searchMode, setSearchMode] = React.useState<"fuzzy" | "exact">("fuzzy");
    React.useEffect(() => { AsyncStorage.getItem(SEARCH_MODE_KEY).then((v) => setSearchMode(v === "exact" ? "exact" : "fuzzy")).catch(() => {}); }, []);
    const handleSearchModeToggle = async (val: boolean) => {
        const mode: "fuzzy" | "exact" = val ? "exact" : "fuzzy";
        setSearchMode(mode);
        await AsyncStorage.setItem(SEARCH_MODE_KEY, mode).catch(() => {});
    };

    const GROW_NUDGE_PERM_KEY = "imotara.grow.nudge.perm.v1";
    const [growNudgePerm, setGrowNudgePerm] = React.useState(false);
    React.useEffect(() => {
        AsyncStorage.getItem(GROW_NUDGE_PERM_KEY).then((v) => setGrowNudgePerm(v === "1")).catch(() => {});
    }, []);
    const handleGrowNudgePermToggle = async (val: boolean) => {
        setGrowNudgePerm(val);
        await AsyncStorage.setItem(GROW_NUDGE_PERM_KEY, val ? "1" : "0").catch(() => {});
    };

    const SENTIMENT_CHIPS_KEY = "imotara.sentiment.chips.enabled.v1";
    const [sentimentChipsEnabled, setSentimentChipsEnabled] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(SENTIMENT_CHIPS_KEY).then((v) => setSentimentChipsEnabled(v !== "0")).catch(() => {});
    }, []);
    const handleSentimentChipsToggle = async (val: boolean) => {
        setSentimentChipsEnabled(val);
        await AsyncStorage.setItem(SENTIMENT_CHIPS_KEY, val ? "1" : "0").catch(() => {});
    };

    const WEEKLY_RECAP_KEY = "imotara.weekly.recap.enabled.v1";
    const [weeklyRecapEnabled, setWeeklyRecapEnabled] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(WEEKLY_RECAP_KEY).then((v) => setWeeklyRecapEnabled(v !== "0")).catch(() => {});
    }, []);
    const handleWeeklyRecapToggle = async (val: boolean) => {
        setWeeklyRecapEnabled(val);
        await AsyncStorage.setItem(WEEKLY_RECAP_KEY, val ? "1" : "0").catch(() => {});
    };

    const MESSAGE_UNDO_KEY = "imotara.undo.enabled.v1";
    const [undoEnabled, setUndoEnabled] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(MESSAGE_UNDO_KEY).then((v) => setUndoEnabled(v === "1")).catch(() => {});
    }, []);
    const handleUndoEnabledToggle = async (val: boolean) => {
        setUndoEnabled(val);
        await AsyncStorage.setItem(MESSAGE_UNDO_KEY, val ? "1" : "0").catch(() => {});
    };

    const DAILY_CHECKIN_SHOW_KEY = "imotara.daily.checkin.show.v1";
    const [dailyCheckinShow, setDailyCheckinShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(DAILY_CHECKIN_SHOW_KEY).then((v) => setDailyCheckinShow(v !== "0")).catch(() => {}); }, []);
    const handleDailyCheckinShowToggle = async (val: boolean) => { setDailyCheckinShow(val); await AsyncStorage.setItem(DAILY_CHECKIN_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    const COLLECTIVE_PULSE_SHOW_KEY = "imotara.collective.pulse.show.v1";
    const [collectivePulseShow, setCollectivePulseShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(COLLECTIVE_PULSE_SHOW_KEY).then((v) => setCollectivePulseShow(v !== "0")).catch(() => {}); }, []);
    const handleCollectivePulseShowToggle = async (val: boolean) => { setCollectivePulseShow(val); await AsyncStorage.setItem(COLLECTIVE_PULSE_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    const TONE_REFLECTION_SHOW_KEY = "imotara.tone.reflection.show.v1";
    const [toneReflectionShow, setToneReflectionShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(TONE_REFLECTION_SHOW_KEY).then((v) => setToneReflectionShow(v !== "0")).catch(() => {}); }, []);
    const handleToneReflectionShowToggle = async (val: boolean) => { setToneReflectionShow(val); await AsyncStorage.setItem(TONE_REFLECTION_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    // Feature discovery cards (Trends/Companion/Offline/etc. tips in Chat) — distinct
    // from the hourly "Feature tips" capsule in Trends (featureTipsEnabled below).
    const DISCOVERY_CARDS_SHOW_KEY = "imotara.onboarding.discovery.enabled.v1";
    const [discoveryCardsShow, setDiscoveryCardsShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(DISCOVERY_CARDS_SHOW_KEY).then((v) => setDiscoveryCardsShow(v !== "0")).catch(() => {}); }, []);
    const handleDiscoveryCardsShowToggle = async (val: boolean) => { setDiscoveryCardsShow(val); await AsyncStorage.setItem(DISCOVERY_CARDS_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    const RETURN_GREETING_SHOW_KEY = "imotara.return.greeting.show.v1";
    const [returnGreetingShow, setReturnGreetingShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(RETURN_GREETING_SHOW_KEY).then((v) => setReturnGreetingShow(v !== "0")).catch(() => {}); }, []);
    const handleReturnGreetingShowToggle = async (val: boolean) => { setReturnGreetingShow(val); await AsyncStorage.setItem(RETURN_GREETING_SHOW_KEY, val ? "1" : "0").catch(() => {}); };
    const RETURN_GREETING_HOURS_KEY = "imotara.return.greeting.hours.v1";
    const RETURN_GREETING_HOUR_OPTIONS = [6, 12, 24, 48] as const;
    const [returnGreetingHours, setReturnGreetingHours] = React.useState(24);
    React.useEffect(() => { AsyncStorage.getItem(RETURN_GREETING_HOURS_KEY).then((v) => { const n = parseInt(v ?? "24", 10); if (RETURN_GREETING_HOUR_OPTIONS.includes(n as 6 | 12 | 24 | 48)) setReturnGreetingHours(n); }).catch(() => {}); }, []);
    const handleReturnGreetingHoursChange = async (h: number) => { setReturnGreetingHours(h); await AsyncStorage.setItem(RETURN_GREETING_HOURS_KEY, String(h)).catch(() => {}); };

    const MOOD_GLIMPSE_SHOW_KEY = "imotara.mood.glimpse.show.v1";
    const [moodGlimpseShow, setMoodGlimpseShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(MOOD_GLIMPSE_SHOW_KEY).then((v) => setMoodGlimpseShow(v !== "0")).catch(() => {}); }, []);
    const handleMoodGlimpseShowToggle = async (val: boolean) => { setMoodGlimpseShow(val); await AsyncStorage.setItem(MOOD_GLIMPSE_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    const MILESTONE_SHOW_KEY = "imotara.milestone.show.v1";
    const [milestoneShow, setMilestoneShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(MILESTONE_SHOW_KEY).then((v) => setMilestoneShow(v !== "0")).catch(() => {}); }, []);
    const handleMilestoneShowToggle = async (val: boolean) => { setMilestoneShow(val); await AsyncStorage.setItem(MILESTONE_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    const UNSENT_HINT_SHOW_KEY = "imotara.unsent.hint.show.v1";
    const [unsentHintShow, setUnsentHintShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(UNSENT_HINT_SHOW_KEY).then((v) => setUnsentHintShow(v !== "0")).catch(() => {}); }, []);
    const handleUnsentHintShowToggle = async (val: boolean) => { setUnsentHintShow(val); await AsyncStorage.setItem(UNSENT_HINT_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    const TRIAL_BANNER_SHOW_KEY = "imotara.trial.banner.show.v1";
    const [trialBannerShow, setTrialBannerShow] = React.useState(true);
    React.useEffect(() => { AsyncStorage.getItem(TRIAL_BANNER_SHOW_KEY).then((v) => setTrialBannerShow(v !== "0")).catch(() => {}); }, []);
    const handleTrialBannerShowToggle = async (val: boolean) => { setTrialBannerShow(val); await AsyncStorage.setItem(TRIAL_BANNER_SHOW_KEY, val ? "1" : "0").catch(() => {}); };

    // G-1: Emotional arc cadence
    const ARC_CADENCE_KEY = "imotara.arc.cadenceDays.v1";
    const [arcCadenceDays, setArcCadenceDays] = React.useState(30);
    const CADENCE_OPTIONS = [7, 14, 30, 60] as const;
    React.useEffect(() => {
        AsyncStorage.getItem(ARC_CADENCE_KEY).then((v) => {
            const n = parseInt(v ?? "30", 10);
            setArcCadenceDays(isFinite(n) ? n : 30);
        }).catch(() => {});
    }, []);
    const handleArcCadenceChange = async (days: number) => {
        setArcCadenceDays(days);
        await AsyncStorage.setItem(ARC_CADENCE_KEY, String(days)).catch(() => {});
    };

    // G-2: Companion letter cadence
    const LETTER_CADENCE_KEY = "imotara.letter.cadenceDays.v1";
    const [letterCadenceDays, setLetterCadenceDays] = React.useState(30);
    React.useEffect(() => {
        AsyncStorage.getItem(LETTER_CADENCE_KEY).then((v) => {
            const n = parseInt(v ?? "30", 10);
            setLetterCadenceDays(isFinite(n) ? n : 30);
        }).catch(() => {});
    }, []);
    const handleLetterCadenceChange = async (days: number) => {
        setLetterCadenceDays(days);
        await AsyncStorage.setItem(LETTER_CADENCE_KEY, String(days)).catch(() => {});
    };

    // G-3: Open-loop thresholds
    const OPENLOOP_MIN_THREADS_KEY = "imotara.openloop.minThreads.v1";
    const OPENLOOP_MIN_AGE_KEY = "imotara.openloop.minAgeDays.v1";
    const [openLoopMinThreads, setOpenLoopMinThreads] = React.useState(3);
    const [openLoopMinAgeDays, setOpenLoopMinAgeDays] = React.useState(14);
    const OPENLOOP_THREAD_OPTIONS = [2, 3, 5] as const;
    const OPENLOOP_AGE_OPTIONS = [7, 14, 21, 30] as const;
    React.useEffect(() => {
        AsyncStorage.getItem(OPENLOOP_MIN_THREADS_KEY).then((v) => {
            const n = parseInt(v ?? "3", 10);
            setOpenLoopMinThreads(isFinite(n) ? n : 3);
        }).catch(() => {});
        AsyncStorage.getItem(OPENLOOP_MIN_AGE_KEY).then((v) => {
            const n = parseInt(v ?? "14", 10);
            setOpenLoopMinAgeDays(isFinite(n) ? n : 14);
        }).catch(() => {});
    }, []);
    const handleOpenLoopThreadsChange = async (n: number) => {
        setOpenLoopMinThreads(n);
        await AsyncStorage.setItem(OPENLOOP_MIN_THREADS_KEY, String(n)).catch(() => {});
    };
    const handleOpenLoopAgeChange = async (days: number) => {
        setOpenLoopMinAgeDays(days);
        await AsyncStorage.setItem(OPENLOOP_MIN_AGE_KEY, String(days)).catch(() => {});
    };

    // C-1: Typing indicator speed
    const TYPING_SPEED_KEY = "imotara.typing.speed.v1";
    const [typingSpeed, setTypingSpeed] = React.useState<"slow" | "normal" | "fast">("normal");
    React.useEffect(() => {
        AsyncStorage.getItem(TYPING_SPEED_KEY).then((v) => {
            if (v === "slow" || v === "normal" || v === "fast") setTypingSpeed(v);
        }).catch(() => {});
    }, []);
    const handleTypingSpeedChange = async (val: "slow" | "normal" | "fast") => {
        setTypingSpeed(val);
        await AsyncStorage.setItem(TYPING_SPEED_KEY, val).catch(() => {});
    };

    // U-2: Reaction icon set
    const REACTIONS_SET_KEY = "imotara.reactions.set.v1";
    const [reactionsSet, setReactionsSet] = React.useState<"default" | "minimal" | "extended">("default");
    React.useEffect(() => {
        AsyncStorage.getItem(REACTIONS_SET_KEY).then((v) => {
            if (v === "minimal" || v === "default" || v === "extended") setReactionsSet(v as "default" | "minimal" | "extended");
        }).catch(() => {});
    }, []);
    const handleReactionsSetChange = async (val: "default" | "minimal" | "extended") => {
        setReactionsSet(val);
        await AsyncStorage.setItem(REACTIONS_SET_KEY, val).catch(() => {});
    };

    // P-1: Adult content guard sensitivity
    const CONTENT_GUARD_KEY = "imotara.content.guard.v1";
    const [contentGuard, setContentGuard] = React.useState<"strict" | "standard" | "relaxed">("standard");
    React.useEffect(() => {
        AsyncStorage.getItem(CONTENT_GUARD_KEY).then((v) => {
            if (v === "strict" || v === "standard" || v === "relaxed") setContentGuard(v as "strict" | "standard" | "relaxed");
        }).catch(() => {});
    }, []);
    const handleContentGuardChange = async (val: "strict" | "standard" | "relaxed") => {
        setContentGuard(val);
        await AsyncStorage.setItem(CONTENT_GUARD_KEY, val).catch(() => {});
    };

    // P-2: Crisis detection threshold
    const CRISIS_THRESHOLD_KEY = "imotara.crisis.threshold.v1";
    const [crisisThreshold, setCrisisThreshold] = React.useState<"sensitive" | "standard" | "conservative">("standard");
    React.useEffect(() => {
        AsyncStorage.getItem(CRISIS_THRESHOLD_KEY).then((v) => {
            if (v === "sensitive" || v === "standard" || v === "conservative") setCrisisThreshold(v as "sensitive" | "standard" | "conservative");
        }).catch(() => {});
    }, []);
    const handleCrisisThresholdChange = async (val: "sensitive" | "standard" | "conservative") => {
        setCrisisThreshold(val);
        await AsyncStorage.setItem(CRISIS_THRESHOLD_KEY, val).catch(() => {});
    };

    // P-3: Crisis country override
    const CRISIS_COUNTRY_KEY = "imotara.crisis.country.v1";
    const CRISIS_COUNTRIES = [
        { code: "auto", label: t.crisisAutoDetect },
        { code: "IN", label: t.countryIndia }, { code: "US", label: t.countryUS },
        { code: "GB", label: t.countryUK }, { code: "AU", label: t.countryAustralia },
        { code: "CA", label: t.countryCanada }, { code: "JP", label: t.countryJapan },
        { code: "KR", label: t.countrySouthKorea }, { code: "SG", label: t.countrySingapore },
        { code: "MY", label: t.countryMalaysia }, { code: "PH", label: t.countryPhilippines },
        { code: "LK", label: t.countrySriLanka }, { code: "PK", label: t.countryPakistan },
        { code: "BD", label: t.countryBangladesh }, { code: "NZ", label: t.countryNewZealand },
        { code: "IE", label: t.countryIreland }, { code: "DE", label: t.countryGermany },
        { code: "FR", label: t.countryFrance }, { code: "NL", label: t.countryNetherlands },
    ];
    const [crisisCountry, setCrisisCountry] = React.useState("auto");
    const [showCrisisCountryModal, setShowCrisisCountryModal] = React.useState(false);
    React.useEffect(() => {
        AsyncStorage.getItem(CRISIS_COUNTRY_KEY).then((v) => { if (v) setCrisisCountry(v); }).catch(() => {});
    }, []);
    const handleCrisisCountryChange = async (code: string) => {
        setCrisisCountry(code);
        setShowCrisisCountryModal(false);
        // 🔴 This used to write to AsyncStorage and nothing else — the key was
        // read by NOBODY, so a person who found this control, set it, and
        // trusted it was still shown the auto-detected numbers. The resolver
        // owns the write now, and the crisis card reads it.
        // ⇒ src/lib/safety/resolveCrisisCountry.ts
        await setCrisisCountryOverride(code);
    };

    // M-6: API timeout
    const API_TIMEOUT_KEY = "imotara.api.timeout.v1";
    const [apiTimeoutSecs, setApiTimeoutSecs] = React.useState(20);
    const API_TIMEOUT_OPTIONS = [10, 20, 30, 60] as const;
    React.useEffect(() => {
        AsyncStorage.getItem(API_TIMEOUT_KEY).then((v) => {
            const n = parseInt(v ?? "20", 10);
            setApiTimeoutSecs(isFinite(n) ? n : 20);
        }).catch(() => {});
    }, []);
    const handleApiTimeoutChange = async (secs: number) => {
        setApiTimeoutSecs(secs);
        await AsyncStorage.setItem(API_TIMEOUT_KEY, String(secs)).catch(() => {});
    };

    // ─── S-1: Breathing default pattern ─────────────────────────────────────
    const BREATHING_PATTERN_KEY = "imotara.breathing.defaultPattern.v1";
    const BREATHING_PATTERN_LABELS = [t.breathBox, t.breath478, t.breathSimple] as const;
    const [breathingDefaultPattern, setBreathingDefaultPattern] = React.useState(0);
    React.useEffect(() => {
        AsyncStorage.getItem(BREATHING_PATTERN_KEY).then((v) => {
            const n = parseInt(v ?? "0", 10);
            setBreathingDefaultPattern([0, 1, 2].includes(n) ? n : 0);
        }).catch(() => {});
    }, []);
    const handleBreathingPatternChange = async (idx: number) => {
        setBreathingDefaultPattern(idx);
        await AsyncStorage.setItem(BREATHING_PATTERN_KEY, String(idx)).catch(() => {});
    };

    // ─── S-5: Companion memory auto-capture ─────────────────────────────────
    const MEMORY_CAPTURE_KEY = "imotara.memory.capture.enabled.v1";
    const [memoryCaptureEnabled, setMemoryCaptureEnabled] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(MEMORY_CAPTURE_KEY).then((v) => setMemoryCaptureEnabled(v !== "0")).catch(() => {});
    }, []);
    const handleMemoryCaptureToggle = async (val: boolean) => {
        setMemoryCaptureEnabled(val);
        await AsyncStorage.setItem(MEMORY_CAPTURE_KEY, val ? "1" : "0").catch(() => {});
    };

    // ─── S-7: TTS auto-read new assistant messages ───────────────────────────
    const TTS_AUTO_READ_KEY = "imotara.tts.autoRead.v1";
    const [ttsAutoRead, setTtsAutoRead] = React.useState(false);
    React.useEffect(() => {
        AsyncStorage.getItem(TTS_AUTO_READ_KEY).then((v) => setTtsAutoRead(v === "1")).catch(() => {});
    }, []);
    const handleTtsAutoReadToggle = async (val: boolean) => {
        setTtsAutoRead(val);
        await AsyncStorage.setItem(TTS_AUTO_READ_KEY, val ? "1" : "0").catch(() => {});
    };

    // ─── S-4: 30-day challenge show/hide ────────────────────────────────────
    const CHALLENGE_SHOW_KEY = "imotara.challenge.show.v1";
    const [challengeShow, setChallengeShow] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(CHALLENGE_SHOW_KEY).then((v) => setChallengeShow(v !== "0")).catch(() => {});
    }, []);
    const handleChallengeShowToggle = async (val: boolean) => {
        setChallengeShow(val);
        await AsyncStorage.setItem(CHALLENGE_SHOW_KEY, val ? "1" : "0").catch(() => {});
    };

    // ─── S-8: Reflection journal settings ───────────────────────────────────
    const JOURNAL_SHOW_KEY = "imotara.journal.show.v1";
    const JOURNAL_MAX_KEY = "imotara.journal.maxEntries.v1";
    const JOURNAL_AUTO_DELETE_KEY = "imotara.journal.autoDeleteDays.v1";
    const JOURNAL_MAX_OPTIONS = [50, 100, 200, 0] as const;
    const JOURNAL_DELETE_OPTIONS = [0, 30, 60, 90] as const;
    const [journalShow, setJournalShow] = React.useState(true);
    const [journalMaxEntries, setJournalMaxEntries] = React.useState(100);
    const [journalAutoDeleteDays, setJournalAutoDeleteDays] = React.useState(0);
    React.useEffect(() => {
        AsyncStorage.getItem(JOURNAL_SHOW_KEY).then((v) => setJournalShow(v !== "0")).catch(() => {});
        AsyncStorage.getItem(JOURNAL_MAX_KEY).then((v) => { const n = parseInt(v ?? "100", 10); if (isFinite(n)) setJournalMaxEntries(n); }).catch(() => {});
        AsyncStorage.getItem(JOURNAL_AUTO_DELETE_KEY).then((v) => { const n = parseInt(v ?? "0", 10); if (isFinite(n)) setJournalAutoDeleteDays(n); }).catch(() => {});
    }, []);
    const handleJournalShowToggle = async (val: boolean) => {
        setJournalShow(val);
        await AsyncStorage.setItem(JOURNAL_SHOW_KEY, val ? "1" : "0").catch(() => {});
    };
    const handleJournalMaxChange = async (n: number) => {
        setJournalMaxEntries(n);
        await AsyncStorage.setItem(JOURNAL_MAX_KEY, String(n)).catch(() => {});
    };
    const handleJournalAutoDeleteChange = async (days: number) => {
        setJournalAutoDeleteDays(days);
        await AsyncStorage.setItem(JOURNAL_AUTO_DELETE_KEY, String(days)).catch(() => {});
    };

    // ─── S-3: On This Day show/hide ─────────────────────────────────────────
    const OTD_SHOW_KEY = "imotara.history.otd.show.v1";
    const [otdShow, setOtdShow] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(OTD_SHOW_KEY).then((v) => setOtdShow(v !== "0")).catch(() => {});
    }, []);
    const handleOtdShowToggle = async (val: boolean) => {
        setOtdShow(val);
        await AsyncStorage.setItem(OTD_SHOW_KEY, val ? "1" : "0").catch(() => {});
    };

    // ─── S-9: Emotional fingerprint show/hide ────────────────────────────────
    const FINGERPRINT_SHOW_KEY = "imotara.fingerprint.show.v1";
    const [fingerprintShow, setFingerprintShow] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem(FINGERPRINT_SHOW_KEY).then((v) => setFingerprintShow(v !== "0")).catch(() => {});
    }, []);
    const handleFingerprintShowToggle = async (val: boolean) => {
        setFingerprintShow(val);
        await AsyncStorage.setItem(FINGERPRINT_SHOW_KEY, val ? "1" : "0").catch(() => {});
    };

    // ─── S-6: Chat thread auto-cleanup ──────────────────────────────────────
    const CHAT_CLEANUP_KEY = "imotara.chat.cleanupDays.v1";
    const CHAT_CLEANUP_OPTIONS = [0, 30, 60, 90] as const;
    const [chatCleanupDays, setChatCleanupDays] = React.useState(0);
    React.useEffect(() => {
        AsyncStorage.getItem(CHAT_CLEANUP_KEY).then((v) => { const n = parseInt(v ?? "0", 10); if (isFinite(n)) setChatCleanupDays(n); }).catch(() => {});
    }, []);
    const handleChatCleanupChange = async (days: number) => {
        setChatCleanupDays(days);
        await AsyncStorage.setItem(CHAT_CLEANUP_KEY, String(days)).catch(() => {});
    };

    function toggleSection(setter: React.Dispatch<React.SetStateAction<boolean>>) {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setter((v) => !v);
    }

    const [showHowItWorks, setShowHowItWorks] = React.useState(false);

    // Local draft for companion name — allows empty intermediate state while typing.
    // Committed to toneContext on blur so normalization (empty → "Imotara") doesn't
    // fire on every keystroke and prevent the user from clearing the field.
    const [companionNameDraft, setCompanionNameDraft] = React.useState(
        toneContext?.companion?.name ?? ""
    );
    React.useEffect(() => {
        setCompanionNameDraft(toneContext?.companion?.name ?? "");
    }, [toneContext?.companion?.name]);

    // ✅ Link key status (UI only)
    const [chatLinkStatus, setChatLinkStatus] = React.useState<string | null>(null);
    const [voicePreviewId, setVoicePreviewId] = React.useState<string | null>(null);

    const linkStatusTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
    const showLinkStatus = (msg: string) => {
        if (linkStatusTimerRef.current) clearTimeout(linkStatusTimerRef.current);
        setChatLinkStatus(msg);
        linkStatusTimerRef.current = setTimeout(() => setChatLinkStatus(null), 3000);
    };

    // Stop TTS and clear timers on unmount
    React.useEffect(() => {
        return () => {
            stopSpeaking();
            if (linkStatusTimerRef.current) clearTimeout(linkStatusTimerRef.current);
        };
    }, []);

    const saveChatLinkKey = () => {
        const v = (chatLinkKey ?? "").trim();
        setChatLinkKey(v);
        showLinkStatus(v ? t.linkKeySaved : t.linkKeyCleared);
    };

    const clearChatLinkKey = () => {
        setChatLinkKey("");
        showLinkStatus(t.linkKeyCleared);
    };

    const handleExportData = async () => {
        try {
            const exportPayload = {
                exportedAt: new Date().toISOString(),
                appVersion: Constants.expoConfig?.version ?? "unknown",
                messages: history.map((item: HistoryRecord) => ({
                    id: item.id,
                    text: item.text,
                    from: item.from,
                    emotion: item.emotion,
                    intensity: item.intensity,
                    timestamp: item.timestamp,
                    isSynced: item.isSynced,
                })),
            };
            const json = JSON.stringify(exportPayload, null, 2);
            const fileName = `imotara-export-${new Date().toISOString().slice(0, 10)}.json`;
            const fileUri = FileSystem.cacheDirectory + fileName;
            await FileSystem.writeAsStringAsync(fileUri, json, { encoding: FileSystem.EncodingType.UTF8 });
            const canShare = Sharing ? await Sharing.isAvailableAsync() : false;
            if (canShare && Sharing) {
                await Sharing.shareAsync(fileUri, { mimeType: "application/json", dialogTitle: t.exportDialogTitle });
            } else {
                notify(t.sharingUnavailable, "info");
            }
        } catch (e) {
            notify(t.exportFailed);
        }
    };

    const handleExportDataCSV = async () => {
        try {
            const header = "id,from,text,emotion,intensity,timestamp,isSynced";
            const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
            const rows = history.map((item: HistoryRecord) =>
                [item.id, item.from, item.text, item.emotion ?? "", item.intensity ?? "", item.timestamp ?? "", item.isSynced ? "true" : "false"]
                    .map(escape).join(",")
            );
            const csv = [header, ...rows].join("\n");
            const fileName = `imotara-export-${new Date().toISOString().slice(0, 10)}.csv`;
            const fileUri = FileSystem.cacheDirectory + fileName;
            await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });
            const canShare = Sharing ? await Sharing.isAvailableAsync() : false;
            if (canShare && Sharing) {
                await Sharing.shareAsync(fileUri, { mimeType: "text/csv", dialogTitle: t.exportCsvDialogTitle });
            } else {
                notify(t.sharingUnavailable, "info");
            }
        } catch {
            notify(t.exportFailed);
        }
    };

    const handleClearRemoteData = () => {
        appAlert(
            t.remoteClearTitle,
            t.remoteClearBody,
            [
                { text: t.cancel, style: "cancel" },
                {
                    text: t.remoteClearConfirm,
                    style: "destructive",
                    onPress: async () => {
                        if (!accessToken) { appAlert(t.notSignedIn, t.remoteClearSignIn); return; }
                        try {
                            const base = getApiBaseUrl();
                            const res = await fetchWithTimeout(`${base}/api/history`, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } }, 15_000);
                            if (res.ok) {
                                appAlert(t.done, t.remoteClearDone);
                            } else {
                                appAlert(t.error, t.remoteClearFailed);
                            }
                        } catch {
                            appAlert(t.error, t.serverUnreachable);
                        }
                    },
                },
            ],
        );
    };

    const handleExportJournal = async () => {
        try {
            const raw = await AsyncStorage.getItem("imotara.journal.v1");
            const entries: any[] = raw ? JSON.parse(raw) : [];
            if (entries.length === 0) { appAlert(t.journalEmptyTitle, t.journalEmptyBody); return; }
            const lines = entries.map((e: any) => {
                const date = e.createdAt ? new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
                return `[${date}] ${e.emotion ? `(${e.emotion}) ` : ""}${e.text ?? ""}`;
            });
            const content = `${fmt(t.journalExportHeader, { date: new Date().toISOString() })}\n${"─".repeat(40)}\n\n${lines.join("\n\n")}`;
            const fileName = `imotara-journal-${new Date().toISOString().slice(0, 10)}.txt`;
            const fileUri = FileSystem.cacheDirectory + fileName;
            await FileSystem.writeAsStringAsync(fileUri, content, { encoding: FileSystem.EncodingType.UTF8 });
            const canShare = Sharing ? await Sharing.isAvailableAsync() : false;
            if (canShare && Sharing) {
                await Sharing.shareAsync(fileUri, { mimeType: "text/plain", dialogTitle: t.exportJournal });
            } else {
                notify(t.sharingUnavailable, "info");
            }
        } catch {
            notify(t.journalExportFailed);
        }
    };

    const handleClearHistory = () => {

        appAlert(
            t.historyClearTitle,
            t.historyClearBody,
            [
                { text: t.cancel, style: "cancel" },
                {
                    text: t.clear,
                    style: "destructive",
                    onPress: () => {
                        clearHistory();
                    },
                },
            ]
        );
    };

    const handleTestRemoteHistory = async () => {
        if (busyRef.current.testRemote) return;
        busyRef.current.testRemote = true;

        try {
            const remote = await fetchRemoteHistory();

            if (!Array.isArray(remote)) {
                appAlert(
                    t.remoteHistoryTitle,
                    t.remoteHistoryBadFormat,
                    [{ text: t.ok }]
                );
                return;
            }

            const mergeResult = mergeRemoteHistory(remote);
            const { totalRemote, normalized, added } = mergeResult;

            const lines: string[] = [];
            lines.push(fmt(t.remoteFetchedRaw, { n: totalRemote }));
            lines.push(fmt(t.remoteRecognized, { n: normalized }));
            if (added === 0) {
                lines.push(
                    t.remoteHistoryNoNew
                );
            } else {
                lines.push(fmt(t.remoteMerged, { n: added }));
            }

            appAlert(t.remoteHistoryTitle, lines.join("\n"), [{ text: t.ok }]);
        } catch (error) {
            console.error("Failed to fetch remote history:", error);
            appAlert(
                t.remoteHistoryErrorTitle,
                t.remoteHistoryErrorBody,
                [{ text: t.ok }]
            );
        } finally {
            busyRef.current.testRemote = false;
        }
    };

    const handlePushLocalHistory = async () => {
        // ✅ Soft gate
        if (!canCloudSync) {
            appAlert(
                t.backupOffTitle,
                accessToken
                    ? t.backupOffSignedIn
                    : t.backupOffSignedOut,
                [{ text: t.ok }]
            );
            return;
        }

        if (busyRef.current.pushOnly) return;
        busyRef.current.pushOnly = true;

        try {
            const result = await pushHistoryToRemote();

            if (!result.ok) {
                appAlert(
                    t.accountBackupTitle,
                    fmt(t.pushFailedBody, { error: result.errorMessage || t.networkRequestFailed }),
                    [{ text: t.ok }]
                );
                return;
            }

            // ✅ Mark this as a successful sync event for the whole app
            const summary = fmt(t.pushOnlySummary, { n: result.pushed, status: result.status ?? t.statusUnknown });
            if (mountedRef.current) {
                setLastSyncAt(Date.now());
                setLastSyncStatus(summary);
            }

            appAlert(
                t.accountBackupTitle,
                fmt(t.pushedWithStatus, { n: result.pushed, status: result.status ?? t.statusUnknown }),
                [{ text: t.ok }]
            );
        } catch (error) {
            console.error("Failed to push remote history:", error);
            appAlert(
                t.accountBackupTitle,
                fmt(t.pushFailedBody, { error: t.networkRequestFailed }),
                [{ text: t.ok }]
            );
        } finally {
            busyRef.current.pushOnly = false;
        }
    };

    // One-tap sync: push local → fetch remote → merge into local
    const handleSyncNow = async () => {
        // ✅ Soft gate
        if (!canCloudSync) {
            appAlert(
                t.backupOffTitle,
                accessToken
                    ? t.backupOffSignedIn
                    : t.backupOffSignedOut,
                [{ text: t.ok }]
            );
            return;
        }

        // ✅ Never silently no-op
        if (busyRef.current.syncNow) {
            if (mountedRef.current) {
                setLastSyncStatus(t.backupInProgress);
            }
            appAlert(t.syncTitle, t.backupAlreadyRunning, [
                { text: t.ok },
            ]);
            return;
        }

        busyRef.current.syncNow = true;

        // ✅ Immediate visible feedback
        if (mountedRef.current) {
            setLastSyncStatus(t.syncing);
        }

        try {
            // Prefer deduped trigger if present; otherwise fall back to pushHistoryToRemote
            const syncFn =
                typeof syncNow === "function"
                    ? syncNow
                    : typeof runSync === "function"
                        ? runSync
                        : pushHistoryToRemote;

            // 1) Push local history
            // Some implementations accept opts; some don't. Call safely.
            const pushResult =
                syncFn === pushHistoryToRemote && (syncFn as any).length === 0
                    ? await (syncFn as any)()
                    : await (syncFn as any)({ reason: "SettingsScreen: Back up now" });

            // 2) Fetch latest remote history
            const remote = await fetchRemoteHistory();

            if (!Array.isArray(remote)) {
                const pushedText = pushResult.ok
                    ? fmt(t.pushedN, { n: pushResult.pushed })
                    : fmt(t.pushFailedShort, { error: pushResult.errorMessage || t.networkBackendError });

                const mergedText =
                    t.remoteBadFormat;

                const summary = `${pushedText} ${mergedText}`;

                if (mountedRef.current) {
                    setLastSyncAt(Date.now());
                    setLastSyncStatus(summary);
                }

                appAlert(t.connectionIssue, `${pushedText}\n\n${mergedText}`, [
                    { text: t.ok },
                ]);
                return;
            }

            // 3) Merge into local (no duplicates, normalized)
            const mergeResult = mergeRemoteHistory(remote);
            const { totalRemote, normalized, added } = mergeResult;

            const pushedText = pushResult.ok
                ? fmt(t.pushedN, { n: pushResult.pushed })
                : fmt(t.pushFailedShort, { error: pushResult.errorMessage || t.networkBackendError });

            let mergedText: string;
            if (totalRemote === 0) {
                mergedText = t.noRemoteItems;
            } else if (normalized === 0) {
                mergedText = fmt(t.mergeNoneValid, { n: totalRemote });
            } else if (added === 0) {
                mergedText = fmt(t.mergeAllKnown, { n: totalRemote, valid: normalized });
            } else {
                mergedText = fmt(t.mergeAdded, { n: totalRemote, valid: normalized, added });
            }

            const summary = `${pushedText} ${mergedText}`;

            // 4) Update last sync info (Lite)
            if (mountedRef.current) {
                setLastSyncAt(Date.now());
                setLastSyncStatus(summary);
            }

            appAlert(t.backupSummary, `${pushedText}\n\n${mergedText}`, [
                { text: t.ok },
            ]);
        } catch (error) {
            console.error("handleSyncNow error:", error);
            if (mountedRef.current) {
                setLastSyncAt(Date.now());
                setLastSyncStatus(
                    t.fullSyncFailedStatus
                );
            }
            appAlert(
                t.connectionIssue,
                t.fullSyncFailedBody,
                [{ text: t.ok }]
            );
        } finally {
            busyRef.current.syncNow = false;
        }
    };

    const handleDonate = async (preset: { id: string; label: string; amount: number }) => {
        if (donatingId) return;
        setDonatingId(preset.id);

        try {
            const base = getApiBaseUrl();
            const donateUrl = `${base}/donate`;
            // Use in-app browser on Android so the user stays in the app context
            // instead of being sent to the system browser.
            await WebBrowser.openBrowserAsync(donateUrl, {
                toolbarColor: "#18181b",
                controlsColor: "#6366f1",
                presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
            });
        } catch {
            notify(t.donateOpenFailed);
        } finally {
            setDonatingId(null);
        }
    };

    const handleFeedbackSubmit = async () => {
        const trimmed = feedbackText.trim();
        if (!trimmed) {
            setFeedbackStatus(t.feedbackEmpty);
            return;
        }
        const subject = encodeURIComponent(
            feedbackType === "bug" ? "[Imotara] Bug Report" : "[Imotara] Feedback"
        );
        const body = encodeURIComponent(trimmed);
        const url = `mailto:social@imotara.com?subject=${subject}&body=${body}`;
        try {
            await Linking.openURL(url);
            setFeedbackText("");
            setFeedbackStatus(t.feedbackEmailOpened);
            if (feedbackStatusTimerRef.current) clearTimeout(feedbackStatusTimerRef.current);
            feedbackStatusTimerRef.current = setTimeout(() => setFeedbackStatus(null), 6000);
        } catch {
            setFeedbackStatus(t.feedbackEmailFailed);
        }
    };

    const handleDeleteAccount = () => {
        // Step 1: confirm intent
        appAlert(
            t.deleteAccount,
            t.deleteAccountConfirmBody,
            [
                { text: t.cancel, style: "cancel" },
                {
                    text: t.deleteMyAccount,
                    style: "destructive",
                    onPress: () => {
                        // Step 2: show success confirmation SYNCHRONOUSLY before any async work.
                        // This guarantees the alert is visible regardless of what happens next.
                        appAlert(
                            t.dataDeletedTitle,
                            t.dataDeletedBody,
                            [{
                                text: t.ok,
                                onPress: () => {
                                    // Step 3: perform deletion after user taps OK
                                    clearHistory();
                                    clearMemories().catch(() => {});
                                    if (accessToken) {
                                        const base = getApiBaseUrl();
                                        if (base) {
                                            fetchWithTimeout(`${base}/api/account/delete`, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } }, 15_000).catch(() => {});
                                        }
                                    }
                                    signOut().catch(() => {});
                                },
                            }]
                        );
                    },
                },
            ]
        );
    };

    const formattedLastSync = lastSyncAt
        ? new Date(lastSyncAt).toLocaleString()
        : t.notSyncedYet;

    function SettingRow({ label, description, children }: { label: string; description?: string; children?: React.ReactNode }) {
        return (
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 }}>
                <View style={{ flex: 1, marginRight: 12 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{label}</Text>
                    {description ? <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{description}</Text> : null}
                </View>
                {children}
            </View>
        );
    }

    function SettingPillGroup<T extends string>({ options, value, onChange }: { options: readonly { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
        return (
            <View style={{ flexDirection: "row", gap: 10 }}>
                {options.map((opt) => {
                    const active = value === opt.value;
                    return (
                        <TouchableOpacity
                            key={opt.value}
                            onPress={() => onChange(opt.value)}
                            style={{
                                flex: 1, paddingVertical: 10, borderRadius: 12,
                                alignItems: "center", justifyContent: "center", borderWidth: 1.5,
                                minHeight: 44,
                                borderColor: active ? colors.primary : colors.border,
                                backgroundColor: active ? colors.primaryTint : "transparent",
                            }}
                        >
                            <Text style={{ fontSize: 13, color: active ? colors.primary : colors.textSecondary, fontWeight: active ? "700" : "400" }}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        );
    }

    function AccordionHeader({ title, open, onPress }: { title: string; open: boolean; onPress: () => void }) {
        return (
            <TouchableOpacity
                onPress={onPress}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={fmt(open ? t.sectionA11yCollapse : t.sectionA11yExpand, { title })}
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingVertical: 12,
                    paddingHorizontal: 4,
                    marginBottom: 4,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                }}
            >
                <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>{title}</Text>
                <Ionicons
                    name={open ? "chevron-up-outline" : "chevron-down-outline"}
                    size={18}
                    color={colors.textSecondary}
                />
            </TouchableOpacity>
        );
    }

    // Utility: set auto-sync delay via preset, clamped to 3–60 seconds
    const setDelayPreset = (seconds: number) => {
        const safe = Math.min(Math.max(seconds, 3), 60);
        setAutoSyncDelaySeconds(safe);
    };

    // If store exposes sync state, reflect it in button disabled state too
    const isAnySyncBusy =
        busyRef.current.pushOnly ||
        busyRef.current.syncNow ||
        !!donatingId ||
        (typeof storeIsSyncing === "boolean" ? storeIsSyncing : false);

    // ✅ Licensing display + optional debug switching
    // 🔴 D2 — displayLicenseTier, NOT licenseTier. After signing out the cached
    // paid tier kept being shown, so a session-less device claimed Plus.
    // Display only: every gate() in this file still reads licenseTier.
    const tierLabel = prettyTier(displayLicenseTier);
    const canSetTier = typeof setLicenseTier === "function";

    const setTierSafe = (tier: LicenseTier) => {
        if (!canSetTier) return;

        // IMPORTANT: This is only a local flag for gating tests.
        // It does not enable billing or store subscriptions.
        setLicenseTier(tier);

        if (mountedRef.current) {
            setLastSyncStatus(
                fmt(t.planChangedLocally, { tier: prettyTier(tier) })
            );
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: colors.background }}
            // Android gets no behavior on purpose: the window already shrinks
            // by the real ime() inset (plugins/withAndroidImeInsets.js).
            // Applying "height" here too would subtract the keyboard twice.
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={Platform.OS === "ios" ? 88 : 0}
        >
            <ScrollView
                ref={settingsScrollRef}
                onScroll={e => { scrollOffsetY.current = e.nativeEvent.contentOffset.y; }}
                scrollEventThrottle={16}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    paddingBottom: 40, // keep bottom buttons above tab bar
                }}
            >
                <Text
                    style={{
                        fontSize: 22,
                        fontWeight: "700",
                        marginBottom: 12,
                        color: colors.textPrimary,
                    }}
                >
                    {t.settingsTitle}
                </Text>

                <Text
                    style={{
                        fontSize: 14,
                        color: colors.textSecondary,
                        marginBottom: 16,
                    }}
                >
                    {t.intro1}
                    {"\n\n"}{t.intro2}
                </Text>

                {/* AI-powered settings search */}
                <SettingsSearch onResultSelect={handleSearchSelect} />

                {/* #290 TV only: which TV screen — chat + picture (B) or voice first (C) */}
                {Platform.isTV ? (() => {
                    const tvW = tvVoiceFirstWords(concreteLang(toneContext?.user?.preferredLang));
                    return (
                        <View style={{ marginBottom: 20 }}>
                            <Text style={[{ fontSize: 15, fontWeight: "600", color: colors.textPrimary, marginBottom: 10 }, tvUrduStyle(tvW.setting, 15)]}>{tvW.setting}</Text>
                            <View style={{ flexDirection: "row", gap: 12 }}>
                                {(["chat", "voice"] as const).map((m) => {
                                    const active = tvScreenMode === m;
                                    return (
                                        <TouchableOpacity
                                            key={m}
                                            onPress={() => { void setTvScreenMode(m); }}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: active }}
                                            style={{
                                                paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999,
                                                borderWidth: 2,
                                                borderColor: active ? colors.primary : colors.border,
                                            }}
                                        >
                                            <Text style={[{ fontSize: 15, color: active ? colors.primary : colors.textSecondary }, tvUrduStyle(tvW.modeChat, 15)]}>
                                                {active ? "✓ " : ""}{m === "chat" ? tvW.modeChat : tvW.modeVoice}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>
                    );
                })() : null}

                {/* How to use Imotara */}
                <TouchableOpacity
                    onPress={() => setShowHowItWorks(true)}
                    style={{ flexDirection: "row", alignItems: "center", marginBottom: 20, gap: 8 }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={t.howToUse}
                >
                    <Ionicons name="information-circle-outline" size={17} color={colors.primary} />
                    <Text style={{ fontSize: 13.5, color: colors.primary }}>{t.howToUse}</Text>
                </TouchableOpacity>

                {/* Privacy Policy & Terms links — required by App Store guideline 5.1.1 */}
                <View style={{ flexDirection: "row", marginBottom: 24, gap: 20 }}>
                    <TouchableOpacity
                        onPress={() => openPage("https://www.imotara.com/privacy")}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Text style={{ fontSize: 13, color: colors.primary, textDecorationLine: "underline" }}>
                            {t.privacyPolicy}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => openPage("https://www.imotara.com/terms")}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Text style={{ fontSize: 13, color: colors.primary, textDecorationLine: "underline" }}>
                            {t.termsOfUse}
                        </Text>
                    </TouchableOpacity>
                </View>



                {/* ── Plan & support section ── */}
                <View ref={el => { sectionRefs.current["support"] = el; }} collapsable={false}>
                <AccordionHeader title={t.sectionPlan} open={sectionSupport} onPress={() => toggleSection(setSectionSupport)} />
                </View>
                {sectionSupport && (
                <View>

                {/* Plan status — current tier + restore button */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                        {rich(t.planCurrent, { plan: <Text style={{ fontWeight: "700", color: colors.textPrimary }}>{tierLabel}</Text> })}
                    </Text>
                    {/* 🔴 WHICH ACCOUNT IS THIS? Owner, 2026-10-10: "imotara should
                        show the emil address in which the user is logged in
                        somewhere. otherwise user will get confused."

                        It is not cosmetic. Signed-in vs anonymous changes the VOICE
                        (the neural voice has a daily quota for anonymous identities),
                        the reply quota and whether anything syncs — and there was
                        nothing on screen saying which state you were in. A whole
                        investigation went into "the speech got worse" before the
                        answer turned out to be "this device is signed out". */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
                        {accessToken && user?.email
                            ? rich(t.signedInAs, { email: <Text style={{ fontWeight: "600", color: colors.textPrimary }}>{user.email}</Text> })
                            : accessToken
                                ? t.signedIn
                                : t.notSignedInDevice}
                    </Text>
                    {/* ── Phase 5: org membership badge (billing-type-aware) ── */}
                    {orgName ? (() => {
                        const { icon, label } = orgBillingTypeMeta(orgBillingType);
                        return (
                            <View style={{ marginTop: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, paddingHorizontal: 10, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 6 }}>
                                <Text style={{ fontSize: 11, color: colors.primary }}>{icon}</Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>
                                    {rich(t.managedBy, { org: <Text style={{ fontWeight: "700", color: colors.textPrimary }}>{orgName}</Text> })}
                                    {label ? <Text style={{ color: colors.textSecondary }}> · {label}</Text> : null}
                                    {orgRole ? <Text style={{ color: colors.textSecondary }}> · {orgRole}</Text> : null}
                                </Text>
                            </View>
                        );
                    })() : null}
                    {licenseExpiresAt ? (
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
                            {new Date(licenseExpiresAt).getTime() > Date.now()
                                ? fmt(t.planRenews, { date: new Date(licenseExpiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) })
                                : fmt(t.planExpired, { date: new Date(licenseExpiresAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) })}
                        </Text>
                    ) : null}
                    {!accessToken ? (
                        <>
                        <View ref={itemRef(TV_SIGNIN_FOCUS)} collapsable={false}>
                        <TouchableOpacity
                            // #290 TV: no Google box on a TV ⇒ sign in on the phone (QR), any way incl. Google.
                            hasTVPreferredFocus={Platform.isTV && tvSignInFocus}
                            onPress={Platform.isTV ? () => openTvPhoneSignIn() : async () => { try { await signInWithGoogle(); } catch { appAlert(t.signInFailed, t.pleaseTryAgain); } }}
                            style={{ marginTop: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primaryTint, paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 6 }}
                        >
                            {/* 🔑 Label starts with "Sign in" on purpose. It used to read "Sign in to
                                restore your plan", which framed the ONLY sign-in affordance in Settings
                                around plan restoration — so someone who never had a plan did not
                                recognise it as the way to sign in at all. An org member joining their
                                NGO or school is exactly that person, and this is the screen they look
                                on. Web has a plain "Sign in" in the header; mobile did not, which made
                                this the parity gap. Restoration is kept in the label because it is
                                still what signing in does for a returning subscriber. */}
                            <Text style={{ fontSize: 13, color: colors.primary, fontWeight: "600", flex: 1 }}>{Platform.isTV ? t.signInWithPhone : tokensOnNow ? t.signInOrRestorePurchases : t.signInOrRestore /* #361 step 33: no plans with tokens */}</Text>
                            <Text style={{ fontSize: 13, color: colors.primary }}>→</Text>
                        </TouchableOpacity>
                        </View>
                        {/* #134 (12 Nov 2026): the button above is Google. Settings offered nothing else —
                            not even Apple — so anyone without Google (or an NGO member invited with a
                            work address) could not sign in here. */}
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                            {Platform.OS === "ios" && appleSignInAvailable ? (
                                <TouchableOpacity
                                    onPress={async () => { try { await signInWithApple(); } catch { appAlert(t.signInFailed, t.pleaseTryAgain); } }}
                                    accessibilityRole="button"
                                    style={{ borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8 }}
                                >
                                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "600" }}>{t.continueWithApple}</Text>
                                </TouchableOpacity>
                            ) : null}
                            <TouchableOpacity
                                onPress={() => openEmailSignIn()}
                                accessibilityRole="button"
                                style={{ borderRadius: 10, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 8 }}
                            >
                                <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "600" }}>{t.useEmailInstead}</Text>
                            </TouchableOpacity>
                        </View>
                        </>
                    ) : String(licenseTier ?? "FREE").toUpperCase() === "FREE" ? (
                        <TouchableOpacity
                            onPress={async () => {
                                await refreshLicense();
                                try {
                                    const stored = await AsyncStorage.getItem("imotara_license_tier_v1");
                                    if (stored && setLicenseTier) setLicenseTier(normaliseTier(stored));
                                } catch {}
                                appAlert(t.planCheckedTitle, String(licenseTier ?? "FREE").toUpperCase() !== "FREE" ? t.planRestored : t.planNotFound);
                            }}
                            style={{ marginTop: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 6 }}
                        >
                            <Text style={{ fontSize: 13, color: colors.textSecondary, flex: 1 }}>{t.planAlreadyPurchased}</Text>
                            <Text style={{ fontSize: 13, color: colors.primary }}>↻</Text>
                        </TouchableOpacity>
                    ) : null}
                </AppSurface>

                {/* D2: Apply for organisation plan — visible to all users */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "600", marginBottom: 4 }}>{t.orgPlanTitle}</Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.orgPlanBody}
                    </Text>
                    <TouchableOpacity
                        onPress={() => Linking.openURL("https://imotara.com/org/new")}
                        style={{ alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: "rgba(99,102,241,0.35)", backgroundColor: "rgba(99,102,241,0.12)" }}
                    >
                        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.primary }}>{t.orgPlanApply}</Text>
                    </TouchableOpacity>
                </AppSurface>

                {/* Join Imotara Movement — a Connect entry point ⇒ only when Show Connect is on
                    (#108, owner 22 Nov: nothing about Connect shows until it is switched on; 28 Nov). */}
                {showConnect && (
                    <AppSurface style={{ marginBottom: 16 }}>
                        <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "600", marginBottom: 4 }}>{t.movementTitle}</Text>
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                            {t.movementBody}
                        </Text>
                        <TouchableOpacity
                            onPress={() => navigation.navigate("Connect", { startRegister: true })}
                            style={{ alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: "rgba(52,211,153,0.35)", backgroundColor: "rgba(52,211,153,0.12)" }}
                        >
                            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.success }}>{t.movementCta}</Text>
                        </TouchableOpacity>
                    </AppSurface>
                )}

                {/* D4: Subscription cancel/manage — visible for paid personal plans */}
                {/* #361 step 28: not on the TV while tokens are on (mock-up G — no "manage subscription" there) */}
                {!orgId && licenseTier && licenseTier !== "FREE" && !(Platform.isTV && tokensOnNow) && (
                    <AppSurface style={{ marginBottom: 16 }}>
                        <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "600", marginBottom: 4 }}>{t.subManageTitle}</Text>
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                            {fmt(t.subManageBody, { store: Platform.OS === "ios" ? "Apple" : "Google Play" })}
                        </Text>
                        <TouchableOpacity
                            onPress={() => {
                                if (Platform.OS === "ios") {
                                    Linking.openURL("itms-apps://subscriptions");
                                } else {
                                    Linking.openURL("https://play.google.com/store/account/subscriptions");
                                }
                            }}
                            style={{ alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft }}
                        >
                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                {Platform.OS === "ios" ? t.subManageAppStore : t.subManageGooglePlay}
                            </Text>
                        </TouchableOpacity>
                    </AppSurface>
                )}

                {/* Upgrade Plan card — hidden when user is on org plan (org manages license) */}
                {/* #361 step 28: tokens on ⇒ this card is "Tokens" and opens the Tokens screen (no Plus is sold). */}
                {!orgId && <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "600", marginBottom: 4 }}>
                        {tokensOnNow ? tokT.title : t.upgradeTitle}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 12 }}>
                        {tokensOnNow ? tokT.alwaysFree : t.upgradeBody}
                    </Text>
                    <TouchableOpacity
                        testID="settings-upgrade-or-tokens"
                        onPress={() => { if (tokensOnNow) void openTokens().then((ok) => { if (!ok) setShowUpgradeSheet(true); }); else setShowUpgradeSheet(true); }}
                        style={{
                            alignSelf: "flex-start",
                            paddingHorizontal: 16,
                            paddingVertical: 8,
                            borderRadius: 12,
                            backgroundColor: "rgba(99,102,241,0.2)",
                            borderWidth: 1,
                            borderColor: "rgba(99,102,241,0.4)",
                        }}
                    >
                        <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>
                            {tokensOnNow ? tokT.addTokens : t.upgradeViewPlans}
                        </Text>
                    </TouchableOpacity>
                </AppSurface>}

                {/* Support / Donation card
                    - iOS: Apple IAP "tip jar" via StoreKit 2 (guideline 3.1.1 compliant)
                    - Android: existing Razorpay preset buttons */}
                {/* #361 step 28: no donate button on the TV while tokens are on (mock-up G) */}
                {!(Platform.isTV && tokensOnNow) && <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.supportTitle}
                    </Text>

                    <Text
                        style={{
                            fontSize: 13,
                            color: colors.textSecondary,
                            marginBottom: 10,
                        }}
                    >
                        {t.supportBody}
                    </Text>

                    {Platform.OS === "ios" ? (
                        /* iOS: Apple IAP tip jar — StoreKit 2, processed by Apple */
                        <IOSTipJar />
                    ) : (
                        /* Android: show Razorpay preset price buttons */
                        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                            {donationPresets.map((p) => {
                                const isBusy = donatingId === p.id;
                                return (
                                <TouchableOpacity
                                    key={p.id}
                                    onPress={() =>
                                        handleDonate({
                                            id: p.id,
                                            label: p.label || formatINRFromPaise(p.amount),
                                            amount: p.amount,
                                        })
                                    }
                                    disabled={!!donatingId}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: colors.primary,
                                        backgroundColor: "rgba(56, 189, 248, 0.12)",
                                        marginRight: 8,
                                        marginBottom: 8,
                                        opacity: donatingId && !isBusy ? 0.5 : 1,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        gap: 6,
                                    }}
                                >
                                    {isBusy && <ActivityIndicator size="small" color={colors.primary} />}
                                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textPrimary }}>
                                        {p.label}
                                    </Text>
                                </TouchableOpacity>
                                );
                            })}
                            <Text
                                style={{
                                    fontSize: 11,
                                    color: colors.textSecondary,
                                    marginTop: 8,
                                    width: "100%",
                                }}
                            >
                                {t.supportPrivacyNote}
                            </Text>
                        </View>
                    )}
                </AppSurface>}

                </View>
                )}

                {/* ── Experience section ── */}
                <View ref={el => { sectionRefs.current["experience"] = el; }} collapsable={false}>
                <AccordionHeader title={t.sectionExperience} open={sectionAppearance} onPress={() => toggleSection(setSectionAppearance)} />
                </View>
                {sectionAppearance && (
                <View>
                {/* Emotion Insights */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.emotionInsightsTitle}</Text>
                        <Switch value={emotionInsightsEnabled} onValueChange={setEmotionInsightsEnabled} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                    </View>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>{t.emotionInsightsBody}</Text>
                </AppSurface>

                {/* Individual wellbeing reporting — only for org members */}
                {reportConsentApplicable && (
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", flex: 1, paddingRight: 12 }}>
                            {t.consentTitle}
                        </Text>
                        <Switch
                            value={reportConsent}
                            disabled={reportConsentSaving}
                            onValueChange={toggleReportConsent}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                        {reportConsentOrg ? fmt(t.consentBodyOrg, { org: reportConsentOrg }) : t.consentBodyGeneric}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
                        {t.consentOffNote}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
                        {t.consentNeverContents}
                    </Text>
                </AppSurface>
                )}

                {/* Quick panel swipe gestures — #368: not on the TV (a remote cannot swipe) */}
                {!Platform.isTV && (
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "600", marginBottom: 2 }}>
                        {t.panelsTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>
                        {t.panelsBody}
                    </Text>

                    {/* Companion panel toggle */}
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "500" }}>
                                {t.panelsCompanionTitle}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                {t.panelsCompanionBody}
                            </Text>
                        </View>
                        <Switch
                            value={companionPanelEnabled}
                            onValueChange={setCompanionPanelEnabled}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    {/* Plan & Support panel toggle */}
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "500" }}>
                                {t.panelsPlanTitle}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                {t.panelsPlanBody}
                            </Text>
                        </View>
                        <Switch
                            value={planPanelEnabled}
                            onValueChange={setPlanPanelEnabled}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </AppSurface>
                )}

                {/* Daily check-in reminder — #344 ⑤ (WA ESHB 2225): hidden under 18; no come-back reminders are sent to them */}
                {!isMinorAgeForReminders(toneContext?.user?.ageTone ?? toneContext?.user?.ageRange) && (
                <View ref={itemRef("checkin_reminder")} collapsable={false}>
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: reminderEnabled ? 12 : 0 }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>
                                {t.checkinTitle}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                {reminderEnabled
                                    ? fmt(t.checkinOnBody, { time: `${String(reminderHour).padStart(2, "0")}:${String(reminderMinute).padStart(2, "0")}` })
                                    : t.checkinOffBody}
                            </Text>
                        </View>
                        <Switch
                            value={reminderEnabled}
                            onValueChange={handleReminderToggle}
                            disabled={reminderLoading}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    {reminderEnabled && (
                        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 8 }}>
                                {t.reminderTime}
                            </Text>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                                {/* Hour stepper */}
                                <View style={{ alignItems: "center", gap: 4 }}>
                                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>{t.hour}</Text>
                                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                        <TouchableOpacity
                                            onPress={() => handleReminderTimeChange((reminderHour + 23) % 24, reminderMinute)}
                                            style={{ padding: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.border }}
                                        >
                                            <Text style={{ color: colors.textPrimary, fontSize: 14 }}>−</Text>
                                        </TouchableOpacity>
                                        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary, minWidth: 24, textAlign: "center" }}>
                                            {String(reminderHour).padStart(2, "0")}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => handleReminderTimeChange((reminderHour + 1) % 24, reminderMinute)}
                                            style={{ padding: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.border }}
                                        >
                                            <Text style={{ color: colors.textPrimary, fontSize: 14 }}>+</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                                <Text style={{ fontSize: 20, fontWeight: "700", color: colors.textSecondary, marginTop: 14 }}>:</Text>
                                {/* Minute stepper */}
                                <View style={{ alignItems: "center", gap: 4 }}>
                                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>{t.minute}</Text>
                                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                        <TouchableOpacity
                                            onPress={() => handleReminderTimeChange(reminderHour, (reminderMinute + 45) % 60)}
                                            style={{ padding: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.border }}
                                        >
                                            <Text style={{ color: colors.textPrimary, fontSize: 14 }}>−</Text>
                                        </TouchableOpacity>
                                        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary, minWidth: 24, textAlign: "center" }}>
                                            {String(reminderMinute).padStart(2, "0")}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => handleReminderTimeChange(reminderHour, (reminderMinute + 15) % 60)}
                                            style={{ padding: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.border }}
                                        >
                                            <Text style={{ color: colors.textPrimary, fontSize: 14 }}>+</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                                <View style={{ flex: 1, alignItems: "flex-end", marginTop: 14 }}>
                                    <Text style={{ fontSize: 10, color: colors.textSecondary, textAlign: "right", lineHeight: 14 }}>
                                        {t.minutesStep}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    )}

                    {/* N-3: Sound + badge toggles */}
                    {reminderEnabled && (
                        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, marginTop: 10, gap: 10 }}>
                            <SettingRow label={t.playSound} description={t.playSoundDesc}>
                                <Switch value={notifSound} onValueChange={handleNotifSoundToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                            </SettingRow>
                            <SettingRow label={t.showBadge} description={t.showBadgeDesc}>
                                <Switch value={notifBadge} onValueChange={handleNotifBadgeToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                            </SettingRow>
                            {/* Pause / turn off.
                                ⚠️ The system notification switch always remains
                                free to everyone — that is what keeps a paywalled
                                in-app off switch defensible, so it is SAID here
                                rather than left implied. */}
                            <View>
                                <Text style={{ fontSize: 13, color: colors.textPrimary, marginBottom: 6 }}>
                                    {snoozedUntil ? t.remindersPaused : t.pauseReminders}
                                </Text>
                                {snoozedUntil ? (
                                    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, flexShrink: 1 }}>
                                            {fmt(t.resumesOn, { date: snoozedUntil.toLocaleDateString(undefined, { day: "numeric", month: "long" }) })}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={handleResume}
                                            style={{
                                                paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12,
                                                borderWidth: 1.5, minHeight: 40, borderColor: colors.primary,
                                                backgroundColor: colors.primaryTint,
                                            }}
                                        >
                                            <Text style={{ fontSize: 12, color: colors.primary }}>{t.resumeNow}</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                                        {SNOOZE_DAYS.map((d) => (
                                            <TouchableOpacity
                                                key={d}
                                                onPress={() => handleSnooze(d)}
                                                style={{
                                                    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12,
                                                    borderWidth: 1.5, minHeight: 40,
                                                    borderColor: colors.border, backgroundColor: "transparent",
                                                }}
                                            >
                                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                                    {fmt(t.pauseDays, { n: d })}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                        {canDisableReminders && (
                                            <TouchableOpacity
                                                onPress={handleDisableReminders}
                                                style={{
                                                    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12,
                                                    borderWidth: 1.5, minHeight: 40,
                                                    borderColor: colors.border, backgroundColor: "transparent",
                                                }}
                                            >
                                                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                                                    {t.turnOff}
                                                </Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                )}
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8, lineHeight: 16 }}>
                                    {t.silenceNote}
                                </Text>
                            </View>

                            {/* N-2: Inactivity threshold */}
                            <View>
                                <Text style={{ fontSize: 13, color: colors.textPrimary, marginBottom: 6 }}>{t.nudgeIfSilent}</Text>
                                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                                    {INACTIVITY_OPTIONS.map((h) => (
                                        <TouchableOpacity
                                            key={h}
                                            onPress={() => handleInactivityChange(h)}
                                            style={{
                                                paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                                borderColor: inactivityHours === h ? colors.primary : colors.border,
                                                backgroundColor: inactivityHours === h ? colors.primaryTint : "transparent",
                                            }}
                                        >
                                            <Text style={{ fontSize: 12, color: inactivityHours === h ? colors.primary : colors.textSecondary }}>
                                                {inactivityLabel(h)}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        </View>
                    )}
                </AppSurface>
                </View>
                )}


                {/* V-1 + V-2 + V-3 + M-1 + M-3: Voice & memory settings */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 14 }}>
                        {t.voiceInputTitle}
                    </Text>

                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>{t.voiceMaxDuration}</Text>
                    <View style={{ flexDirection: "row", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                        {(VOICE_DURATION_OPTIONS as readonly number[]).map((secs) => {
                            const active = voiceMaxDuration === secs;
                            return (
                                <TouchableOpacity
                                    key={secs}
                                    onPress={() => handleVoiceDurationChange(secs)}
                                    style={{
                                        paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary }}>{voiceDurationLabel(secs)}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>{t.voiceQuality}</Text>
                    <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
                        {(["high", "low"] as const).map((val) => {
                            const active = voiceQuality === val;
                            return (
                                <TouchableOpacity
                                    key={val}
                                    onPress={() => handleVoiceQualityChange(val)}
                                    style={{
                                        paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary }}>
                                        {val === "high" ? t.qualityHigh : t.qualityLow}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <SettingRow label={t.voiceOnlineTranscription} description={t.voiceOnlineTranscriptionDesc}>
                        <Switch value={voiceCloudTranscription} onValueChange={handleVoiceCloudToggle} />
                    </SettingRow>

                    <SettingRow label={t.voiceAskBefore} description={t.voiceAskBeforeDesc}>
                        <Switch value={voiceConfirm} onValueChange={handleVoiceConfirmToggle} />
                    </SettingRow>

                    <SettingRow
                        label={t.voiceAutoSend}
                        description={voiceConfirm
                            ? t.voiceAutoSendDescConfirm
                            : t.voiceAutoSendDesc}
                    >
                        <Switch value={voiceAutoSend} onValueChange={handleVoiceAutoSendToggle} />
                    </SettingRow>

                    <View style={{ marginTop: 10, borderRadius: 14, borderWidth: 1, borderColor: "rgba(124,58,237,0.35)", backgroundColor: "rgba(124,58,237,0.08)", paddingHorizontal: 12, paddingVertical: 12 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                            <View style={{ flex: 1, marginRight: 12 }}>
                                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textPrimary }}>{t.handsFreeTitle}</Text>
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{fmt(t.handsFreeBody, { name: effectiveCompanionName })}</Text>
                            </View>
                            <Switch value={handsfree} onValueChange={handleHandsfreeToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </View>
                    </View>
                </AppSurface>


                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 6 }}>
                        {t.appearanceTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {themePref === "system"
                            ? (isDark ? t.appearanceFollowDark : t.appearanceFollowLight)
                            : (themePref === "dark" ? t.appearanceAlwaysDark : t.appearanceAlwaysLight)}
                    </Text>
                    <View
                        style={{ flexDirection: "row", gap: 8 }}
                        accessibilityRole="radiogroup"
                        accessibilityLabel={t.appearanceTitle}
                    >
                        {([
                            { key: "system", label: t.themeSystem, icon: "phone-portrait-outline" },
                            { key: "light",  label: t.themeLight,  icon: "sunny-outline" },
                            { key: "dark",   label: t.themeDark,   icon: "moon-outline" },
                        ] as const).map((opt) => {
                            const selected = themePref === opt.key;
                            return (
                                <TouchableOpacity
                                    key={opt.key}
                                    onPress={() => setThemePref(opt.key)}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected }}
                                    accessibilityLabel={
                                        opt.key === "system"
                                            ? t.appearanceA11ySystem
                                            : (opt.key === "dark" ? t.appearanceA11yDark : t.appearanceA11yLight)
                                    }
                                    style={{
                                        flex: 1,
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        paddingVertical: 10,
                                        borderRadius: 12,
                                        borderWidth: 1,
                                        borderColor: selected ? colors.primary : colors.border,
                                        backgroundColor: selected ? colors.primaryTint : "transparent",
                                        gap: 6,
                                    }}
                                >
                                    <Ionicons
                                        name={opt.icon}
                                        size={15}
                                        color={selected ? colors.primary : colors.textSecondary}
                                    />
                                    <Text
                                        style={{
                                            fontSize: 13,
                                            fontWeight: selected ? "700" : "500",
                                            color: selected ? colors.primary : colors.textSecondary,
                                        }}
                                    >
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>

                {/* Accent colour */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 8 }}>
                        {t.accentTitle}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}>
                        {(Object.entries(ACCENT_COLORS) as [Accent, string][]).map(([key, hex]) => (
                            <TouchableOpacity
                                key={key}
                                onPress={() => setAccent(key)}
                                style={{
                                    width: 32,
                                    height: 32,
                                    borderRadius: 16,
                                    backgroundColor: hex,
                                    borderWidth: accent === key ? 3 : 1.5,
                                    borderColor: accent === key ? colors.textPrimary : (isDark ? "transparent" : "rgba(0,0,0,0.15)"),
                                    shadowColor: hex,
                                    shadowOpacity: accent === key ? 0.7 : 0,
                                    shadowRadius: 6,
                                    elevation: accent === key ? 4 : 0,
                                }}
                            />
                        ))}
                    </View>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6, textTransform: "capitalize" }}>
                        {t[ACCENT_NAME_KEYS[accent]] ?? accent}
                    </Text>
                </AppSurface>

                {/* Chat background follows the companion relationship (D) */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <SettingRow
                        label={t.backdropTitle}
                        description={(() => {
                            const rel = toneContext?.companion?.relationship;
                            if (!relationshipBackdrop) {
                                return t.backdropOffDesc;
                            }
                            if (!rel || rel === "prefer_not") {
                                return t.backdropNoRelDesc;
                            }
                            return fmt(t.backdropFollows, { rel: ((l: string) => (uiLang === "en" ? l.toLowerCase() : l))(RELATIONSHIP_LABELS[rel] ? t[RELATIONSHIP_LABELS[rel]] : rel) }); // #364: lower-case only in English (German nouns stay capitalised)
                        })()}
                    >
                        <Switch value={relationshipBackdrop} onValueChange={handleRelationshipBackdropToggle} />
                    </SettingRow>
                </AppSurface>

                {/* Text size */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 8 }}>
                        {t.textSizeTitle}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {(["sm", "md", "lg"] as FontSize[]).map((sz) => {
                            const labels: Record<FontSize, string> = { sm: "S", md: "M", lg: "L" };
                            const active = fontSize === sz;
                            return (
                                <TouchableOpacity
                                    key={sz}
                                    onPress={() => setFontSize(sz)}
                                    style={{
                                        flex: 1,
                                        paddingVertical: 10,
                                        borderRadius: 12,
                                        alignItems: "center",
                                        borderWidth: 1.5,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{
                                        fontSize: sz === "sm" ? 13 : sz === "lg" ? 18 : 15,
                                        color: active ? colors.primary : colors.textSecondary,
                                        fontWeight: active ? "700" : "400",
                                    }}>
                                        {labels[sz]}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>

                {/* H-2: Haptic intensity */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 8 }}>
                        {t.hapticTitle}
                    </Text>
                    <SettingPillGroup
                        options={[{ label: t.hapticOff, value: "off" }, { label: t.hapticLight, value: "light" }, { label: t.hapticStrong, value: "strong" }] as const}
                        value={hapticIntensity}
                        onChange={handleHapticIntensityChange}
                    />
                </AppSurface>

                {/* Reduced motion */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <SettingRow label={t.reducedMotion} description={t.reducedMotionDesc}>
                        <Switch value={reducedMotion} onValueChange={handleReducedMotionToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                    </SettingRow>
                </AppSurface>

                {/* C-1: Typing indicator speed — gated: Plus+ (REPLY_CADENCE) */}
                {replyCadenceGate.enabled ? (
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 8 }}>
                        {t.typingSpeedTitle}
                    </Text>
                    <SettingPillGroup
                        options={[{ label: t.typingSlow, value: "slow" }, { label: t.typingNormal, value: "normal" }, { label: t.typingFast, value: "fast" }] as const}
                        value={typingSpeed}
                        onChange={handleTypingSpeedChange}
                    />
                </AppSurface>
                ) : (
                <AppSurface style={{ marginBottom: 16, opacity: 0.5 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.typingSpeedTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.availablePlus}</Text>
                        </View>
                        <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.plusPlus}</Text>
                    </View>
                </AppSurface>
                )}

                {/* U-2: Reaction icon set */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.reactionsTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.reactionsDesc}
                    </Text>
                    <SettingPillGroup
                        options={[{ label: t.reactionsMinimal, value: "minimal" }, { label: t.reactionsDefault, value: "default" }, { label: t.reactionsExtended, value: "extended" }] as const}
                        value={reactionsSet}
                        onChange={handleReactionsSetChange}
                    />
                </AppSurface>

                {/* Chat behaviour toggles */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "600", marginBottom: 12 }}>
                        {t.chatBehaviourTitle}
                    </Text>

                    <SettingRow label={t.growNudge} description={t.growNudgeDesc}>
                        <Switch value={growNudgePerm} onValueChange={handleGrowNudgePermToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                    </SettingRow>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.seedChips} description={t.seedChipsDesc}>
                            <Switch value={sentimentChipsEnabled} onValueChange={handleSentimentChipsToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.weeklyRecap} description={t.weeklyRecapDesc}>
                            <Switch value={weeklyRecapEnabled} onValueChange={handleWeeklyRecapToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.undo} description={t.undoDesc}>
                            <Switch value={undoEnabled} onValueChange={handleUndoEnabledToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.dailyCheckin} description={t.dailyCheckinDesc}>
                            <Switch value={dailyCheckinShow} onValueChange={handleDailyCheckinShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.collectivePulse} description={t.collectivePulseDesc}>
                            <Switch value={collectivePulseShow} onValueChange={handleCollectivePulseShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.toneReflection} description={t.toneReflectionDesc}>
                            <Switch value={toneReflectionShow} onValueChange={handleToneReflectionShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.returnGreeting} description={t.returnGreetingDesc}>
                            <Switch value={returnGreetingShow} onValueChange={handleReturnGreetingShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                        {returnGreetingShow && (
                            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>{t.returnGreetingAfter}</Text>
                                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                                    {RETURN_GREETING_HOUR_OPTIONS.map((h) => (
                                        <TouchableOpacity
                                            key={h}
                                            onPress={() => handleReturnGreetingHoursChange(h)}
                                            style={{
                                                paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12,
                                                borderWidth: 1.5, minHeight: 40,
                                                borderColor: returnGreetingHours === h ? colors.primary : colors.border,
                                                backgroundColor: returnGreetingHours === h ? colors.primaryTint : "transparent",
                                            }}
                                        >
                                            <Text style={{ fontSize: 12, color: returnGreetingHours === h ? colors.primary : colors.textSecondary }}>
                                                {fmt(t.hoursShort, { n: h })}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        )}
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.moodGlimpse} description={t.moodGlimpseDesc}>
                            <Switch value={moodGlimpseShow} onValueChange={handleMoodGlimpseShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.milestone} description={t.milestoneDesc}>
                            <Switch value={milestoneShow} onValueChange={handleMilestoneShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.unsentHint} description={t.unsentHintDesc}>
                            <Switch value={unsentHintShow} onValueChange={handleUnsentHintShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.trialBanner} description={t.trialBannerDesc}>
                            <Switch value={trialBannerShow} onValueChange={handleTrialBannerShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    {/* Search mode — gated: Plus+ (SEARCH_MODE) */}
                    {searchModeGate.enabled ? (
                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.exactSearch} description={t.exactSearchDesc}>
                            <Switch value={searchMode === "exact"} onValueChange={handleSearchModeToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>
                    ) : (
                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8, opacity: 0.5 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 13, color: colors.textPrimary }}>{t.exactSearch}</Text>
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{t.availablePlus}</Text>
                            </View>
                            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.plusPlus}</Text>
                        </View>
                    </View>
                    )}

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.memoryCapture} description={t.memoryCaptureDesc}>
                            <Switch value={memoryCaptureEnabled} onValueChange={handleMemoryCaptureToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.autoRead} description={t.autoReadDesc}>
                            <Switch value={ttsAutoRead} onValueChange={handleTtsAutoReadToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>
                </AppSurface>

                {/* Grow & Wellbeing */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "600", marginBottom: 12 }}>
                        {t.growTitle}
                    </Text>

                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>{t.breathingDefault}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                        {BREATHING_PATTERN_LABELS.map((label, idx) => (
                            <TouchableOpacity
                                key={idx}
                                onPress={() => handleBreathingPatternChange(idx)}
                                style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40, borderColor: breathingDefaultPattern === idx ? colors.primary : colors.border, backgroundColor: breathingDefaultPattern === idx ? colors.primaryTint : "transparent" }}
                            >
                                <Text style={{ fontSize: 12, color: breathingDefaultPattern === idx ? colors.primary : colors.textSecondary }}>{label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
                        <SettingRow label={t.challenge} description={t.challengeDesc}>
                            <Switch value={challengeShow} onValueChange={handleChallengeShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.journal} description={t.journalDesc}>
                            <Switch value={journalShow} onValueChange={handleJournalShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                        {journalShow && (
                            <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>{t.journalMax}</Text>
                                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                                    {(JOURNAL_MAX_OPTIONS as readonly number[]).map((n) => (
                                        <TouchableOpacity key={n} onPress={() => handleJournalMaxChange(n)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40, borderColor: journalMaxEntries === n ? colors.primary : colors.border, backgroundColor: journalMaxEntries === n ? colors.primaryTint : "transparent" }}>
                                            <Text style={{ fontSize: 12, color: journalMaxEntries === n ? colors.primary : colors.textSecondary }}>{n === 0 ? t.unlimited : String(n)}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>{t.journalAutoDelete}</Text>
                                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                                    {(JOURNAL_DELETE_OPTIONS as readonly number[]).map((d) => (
                                        <TouchableOpacity key={d} onPress={() => handleJournalAutoDeleteChange(d)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40, borderColor: journalAutoDeleteDays === d ? colors.primary : colors.border, backgroundColor: journalAutoDeleteDays === d ? colors.primaryTint : "transparent" }}>
                                            <Text style={{ fontSize: 12, color: journalAutoDeleteDays === d ? colors.primary : colors.textSecondary }}>{d === 0 ? t.never : fmt(t.daysN, { n: d })}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        )}
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.otd} description={t.otdDesc}>
                            <Switch value={otdShow} onValueChange={handleOtdShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>

                    <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: 8, paddingTop: 8 }}>
                        <SettingRow label={t.fingerprint} description={t.fingerprintDesc}>
                            <Switch value={fingerprintShow} onValueChange={handleFingerprintShowToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>
                </AppSurface>

                </View>
                )}

                {/* ── Your companion section ── */}
                <View ref={el => { sectionRefs.current["companion"] = el; }} collapsable={false}>
                <AccordionHeader title={t.sectionCompanion} open={sectionCompanion} onPress={() => toggleSection(setSectionCompanion)} />
                </View>
                {sectionCompanion && (
                <View>

                {/* ✅ Personal Info */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.personalInfoTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>
                        {t.personalInfoBody}
                    </Text>

                    {/* Name */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>
                        {t.yourName}
                    </Text>
                    <TextInput
                        value={toneContext?.user?.name ?? ""}
                        onChangeText={(t) =>
                            setToneContext({
                                ...(toneContext || {}),
                                user: { ...(toneContext?.user || {}), name: t },
                            })
                        }
                        placeholder={t.yourNamePlaceholder}
                        placeholderTextColor={colors.textSecondary}
                        autoCorrect={false}
                        style={{
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: 12,
                            paddingHorizontal: 12,
                            paddingVertical: 10,
                            fontSize: 14,
                            color: colors.textPrimary,
                            backgroundColor: colors.surfaceSoft,
                            marginBottom: 14,
                        }}
                    />

                    {/* Age range */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>
                        {t.ageRange}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 14 }}>
                        {(
                            [
                                { id: "prefer_not", label: t.preferNotSay },
                                { id: "13_17", label: "13–17" },
                                { id: "18_24", label: "18–24" },
                                { id: "25_34", label: "25–34" },
                                { id: "35_44", label: "35–44" },
                                { id: "45_54", label: "45–54" },
                                { id: "55_64", label: "55–64" },
                                { id: "65_plus", label: "65+" },
                            ] as const
                        ).map((opt) => {
                            const active = ((toneContext?.user?.ageTone ?? toneContext?.user?.ageRange) || "prefer_not") === opt.id;
                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    onPress={() =>
                                        setToneContext({
                                            ...(toneContext || {}),
                                            user: {
                                                ...(toneContext?.user || {}),
                                                ageTone: opt.id as any,
                                                ageRange: opt.id as any,
                                                avatarAge: AGE_RANGE_TO_AVATAR[opt.id] ?? 26,
                                            },
                                        })
                                    }
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.textPrimary : colors.textSecondary }}>
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Gender */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>
                        {t.gender}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 14 }}>
                        {(
                            [
                                { id: "prefer_not", label: t.preferNotSay },
                                { id: "female", label: t.female },
                                { id: "male", label: t.male },
                                { id: "nonbinary", label: t.nonBinary },
                                { id: "other", label: t.other },
                            ] as const
                        ).map((opt) => {
                            const active = (toneContext?.user?.gender || "prefer_not") === opt.id;
                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    onPress={() =>
                                        setToneContext({
                                            ...(toneContext || {}),
                                            user: { ...(toneContext?.user || {}), gender: opt.id as any },
                                        })
                                    }
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.textPrimary : colors.textSecondary }}>
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Avatar appearance */}
                    <AvatarSlider
                        gender={toneContext?.user?.gender}
                        ageValue={toneContext?.user?.avatarAge ?? 26}
                        onChange={(age) =>
                            setToneContext({
                                ...(toneContext || {}),
                                user: { ...(toneContext?.user || {}), avatarAge: age },
                            })
                        }
                        name={toneContext?.user?.name?.trim() || undefined}
                        colors={colors}
                    />

                    {/* Preferred language */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>
                        {t.replyLanguage}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6, opacity: 0.8 }}>
                        {t.replyLanguageHint}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 14 }}>
                        {(
                            [
                                // "auto" is the default. Anything else is a stated
                                // preference and overrides what the message looks like
                                // — see statedPreference() in aiClient.ts.
                                { id: "auto", label: t.langAuto },
                                { id: "en", label: nativeName("en") },
                                { id: "bn", label: nativeName("bn") },
                                { id: "gu", label: nativeName("gu") },
                                { id: "hi", label: nativeName("hi") },
                                { id: "kn", label: nativeName("kn") },
                                { id: "ml", label: nativeName("ml") },
                                { id: "mr", label: nativeName("mr") },
                                { id: "or", label: nativeName("or") },
                                { id: "pa", label: nativeName("pa") },
                                { id: "ta", label: nativeName("ta") },
                                { id: "te", label: nativeName("te") },
                                { id: "ur", label: nativeName("ur") },
                                { id: "ar", label: nativeName("ar") },
                                { id: "zh", label: nativeName("zh") },
                                { id: "fr", label: nativeName("fr") },
                                { id: "de", label: nativeName("de") },
                                { id: "he", label: nativeName("he") },
                                { id: "id", label: nativeName("id") },
                                { id: "ja", label: nativeName("ja") },
                                { id: "pt", label: nativeName("pt") },
                                { id: "ru", label: nativeName("ru") },
                                { id: "es", label: nativeName("es") },
                            ] as const
                        ).map((opt) => {
                            const currentLang = toneContext?.user?.preferredLang ?? "auto";
                            const active = currentLang === opt.id;
                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    onPress={() =>
                                        setToneContext({
                                            ...(toneContext || {}),
                                            user: {
                                                ...(toneContext?.user || {}),
                                                preferredLang: opt.id as any,
                                            },
                                        })
                                    }
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.textPrimary : colors.textSecondary }}>
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                </AppSurface>

                {/* ✅ Expected Companion Tone (tone only) */}

                <AppSurface style={{ marginBottom: 16 }}>
                    <View
                        style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: 6,
                        }}
                    >
                        <Text
                            style={{
                                fontSize: 14,
                                color: colors.textPrimary,
                                fontWeight: "500",
                            }}
                        >
                            {t.toneTitle}
                        </Text>

                        <Switch
                            value={!!toneContext?.companion?.enabled}
                            onValueChange={(v) =>
                                setToneContext({
                                    ...(toneContext || {}),
                                    companion: {
                                        ...(toneContext?.companion || {}),
                                        enabled: !!v,
                                    },
                                })
                            }
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 10 }}>
                        {fmt(t.toneIntro, { name: effectiveCompanionName })}
                    </Text>

                    {/* Companion name */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>
                        {t.companionName}
                    </Text>
                    <TextInput
                        value={companionNameDraft}
                        onChangeText={setCompanionNameDraft}
                        onBlur={() => {
                            setToneContext({
                                ...(toneContext || {}),
                                companion: { ...(toneContext?.companion || {}), name: companionNameDraft },
                            });
                            // The daily check-in has the name baked into an
                            // already-scheduled notification; re-issue it.
                            void setCompanionNameForReminders(companionNameDraft);
                        }}
                        placeholder={t.companionNamePlaceholder}
                        placeholderTextColor={colors.textSecondary}
                        editable={!!toneContext?.companion?.enabled}
                        style={{
                            fontSize: 13,
                            color: colors.textPrimary,
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: 10,
                            paddingHorizontal: 12,
                            paddingVertical: 8,
                            backgroundColor: colors.surfaceSoft,
                            marginBottom: 12,
                            opacity: toneContext?.companion?.enabled ? 1 : 0.5,
                        }}
                    />

                    {/* Relationship */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>
                        {t.relationshipTone}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                        {(
                            [
                                { id: "prefer_not", label: t.relPreferNot },
                                { id: "mentor", label: t.relMentor },
                                { id: "elder", label: t.relElder },
                                { id: "friend", label: t.relFriend },
                                { id: "coach", label: t.relCoach },
                                { id: "sibling", label: t.relSiblingChip },
                                { id: "junior_buddy", label: t.relJuniorBuddyChip },
                                { id: "parent_like", label: t.relParentLikeChip },
                                { id: "partner_like", label: t.relPartnerLikeChip },
                            ] as const
                        ).map((opt) => {
                            const active = (toneContext?.companion?.relationship || "prefer_not") === opt.id;

                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    onPress={() =>
                                        setToneContext({
                                            ...(toneContext || {}),
                                            companion: {
                                                ...(toneContext?.companion || {}),
                                                relationship: opt.id,
                                            },
                                        })
                                    }
                                    disabled={!toneContext?.companion?.enabled}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                        opacity: toneContext?.companion?.enabled ? 1 : 0.5,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: "700",
                                            color: active ? colors.textPrimary : colors.textSecondary,
                                        }}
                                    >
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Age range */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 10, marginBottom: 6 }}>
                        {t.ageTone}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                        {(
                            [
                                { id: "prefer_not", label: t.preferNotSay },
                                { id: "under_13", label: t.ageUnder13 },
                                { id: "13_17", label: "13–17" },
                                { id: "18_24", label: "18–24" },
                                { id: "25_34", label: "25–34" },
                                { id: "35_44", label: "35–44" },
                                { id: "45_54", label: "45–54" },
                                { id: "55_64", label: "55–64" },
                                { id: "65_plus", label: "65+" },
                            ] as const
                        ).map((opt) => {
                            const active =
                                ((toneContext?.companion?.ageTone ?? toneContext?.companion?.ageRange) || "prefer_not") === opt.id;

                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    onPress={() =>
                                        setToneContext({
                                            ...(toneContext || {}),
                                            companion: {
                                                ...(toneContext?.companion || {}),
                                                ageTone: opt.id,
                                                ageRange: opt.id, // legacy compatibility
                                                avatarAge: AGE_RANGE_TO_AVATAR[opt.id] ?? 26,
                                            },
                                        })
                                    }
                                    disabled={!toneContext?.companion?.enabled}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                        opacity: toneContext?.companion?.enabled ? 1 : 0.5,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: "700",
                                            color: active ? colors.textPrimary : colors.textSecondary,
                                        }}
                                    >
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* ⚠️ Tone mismatch hint (additive UI only) */}
                    {(() => {
                        const relationship = toneContext?.companion?.relationship || "prefer_not";
                        const ageTone =
                            (toneContext?.companion?.ageTone ?? toneContext?.companion?.ageRange) || "prefer_not";

                        const mismatch =
                            !!toneContext?.companion?.enabled &&
                            ageTone === "under_13" &&
                            ["mentor", "elder", "parent_like", "partner_like"].includes(relationship);

                        if (!mismatch) return null;

                        const relationshipLabel: Record<string, string> = {
                            mentor: t.relMentor,
                            elder: t.relElder,
                            parent_like: t.relParentLike,
                            partner_like: t.relPartnerLike,
                        };

                        return (
                            <View
                                style={{
                                    marginTop: 10,
                                    padding: 12,
                                    borderRadius: 14,
                                    borderWidth: 1,
                                    borderColor: "rgba(251, 191, 36, 0.55)",
                                    backgroundColor: "rgba(251, 191, 36, 0.12)",
                                }}
                            >
                                <Text style={{ fontSize: 12, color: colors.textPrimary, fontWeight: "700" }}>
                                    {t.headsUp}
                                </Text>

                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6, lineHeight: 16 }}>
                                    {fmt(t.toneMismatch, { rel: relationshipLabel[relationship] || relationship })}
                                </Text>

                                <View style={{ flexDirection: "row", marginTop: 10 }}>
                                    <TouchableOpacity
                                        onPress={() =>
                                            setToneContext({
                                                ...(toneContext || {}),
                                                companion: {
                                                    ...(toneContext?.companion || {}),
                                                    relationship: "junior_buddy",
                                                },
                                            })
                                        }
                                        style={{
                                            paddingHorizontal: 12,
                                            paddingVertical: 8,
                                            borderRadius: 999,
                                            borderWidth: 1,
                                            borderColor: colors.primary,
                                            backgroundColor: "rgba(56, 189, 248, 0.18)",
                                        }}
                                    >
                                        <Text style={{ fontSize: 12, fontWeight: "800", color: colors.textPrimary }}>
                                            {t.fixJuniorBuddy}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        );
                    })()}

                    {/* Gender */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 10, marginBottom: 6 }}>
                        {t.genderTone}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                        {(
                            [
                                { id: "prefer_not", label: t.preferNotSay },
                                { id: "female", label: t.female },
                                { id: "male", label: t.male },
                                { id: "nonbinary", label: t.nonBinary },
                                { id: "other", label: t.other },
                            ] as const
                        ).map((opt) => {
                            const active = (toneContext?.companion?.gender || "prefer_not") === opt.id;

                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    onPress={() =>
                                        setToneContext({
                                            ...(toneContext || {}),
                                            companion: {
                                                ...(toneContext?.companion || {}),
                                                gender: opt.id,
                                            },
                                        })
                                    }
                                    disabled={!toneContext?.companion?.enabled}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                        opacity: toneContext?.companion?.enabled ? 1 : 0.5,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: "700",
                                            color: active ? colors.textPrimary : colors.textSecondary,
                                        }}
                                    >
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Companion voice preview */}
                    <TouchableOpacity
                        onPress={() => {
                            const id = "settings-comp-preview";
                            if (voicePreviewId === id) {
                                stopSpeaking();
                                setVoicePreviewId(null);
                            } else {
                                const gender = toneContext?.companion?.gender;
                                const lang = concreteLang(toneContext?.user?.preferredLang);
                                const name = toneContext?.companion?.name?.trim();
                                setVoicePreviewId(id);
                                speakPreview(gender, lang, name, () => setVoicePreviewId(null), accessToken ?? undefined);
                            }
                        }}
                        disabled={!toneContext?.companion?.enabled}
                        style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                            marginBottom: 14,
                            opacity: toneContext?.companion?.enabled ? 1 : 0.4,
                        }}
                    >
                        <Text style={{ fontSize: 12, color: colors.primary }}>
                            {voicePreviewId === "settings-comp-preview" ? t.voicePreviewStop : t.voicePreview}
                        </Text>
                    </TouchableOpacity>

                    {/* T-1: TTS speed + pitch — gated: Plus+ (TTS_ADVANCED) */}
                    {ttsAdvancedGate.enabled ? (
                    <View style={{ marginBottom: 14 }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t.voiceSpeed}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>{ttsRate.toFixed(2)}×</Text>
                        </View>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                            {([0.5, 0.75, 0.95, 1.1, 1.25, 1.5] as const).map((v) => (
                                <TouchableOpacity
                                    key={v}
                                    onPress={() => handleTtsRateChange(v)}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 44,
                                        borderColor: Math.abs(ttsRate - v) < 0.01 ? colors.primary : colors.border,
                                        backgroundColor: Math.abs(ttsRate - v) < 0.01 ? colors.primaryTint : "transparent",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: Math.abs(ttsRate - v) < 0.01 ? colors.primary : colors.textSecondary }}>
                                        {v}×
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12, marginBottom: 4 }}>
                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t.voicePitch}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>{ttsPitch.toFixed(2)}</Text>
                        </View>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                            {([0.75, 0.9, 1.0, 1.1, 1.25] as const).map((v) => (
                                <TouchableOpacity
                                    key={v}
                                    onPress={() => handleTtsPitchChange(v)}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 44,
                                        borderColor: Math.abs(ttsPitch - v) < 0.01 ? colors.primary : colors.border,
                                        backgroundColor: Math.abs(ttsPitch - v) < 0.01 ? colors.primaryTint : "transparent",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: Math.abs(ttsPitch - v) < 0.01 ? colors.primary : colors.textSecondary }}>
                                        {v}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                    ) : (
                    <View style={{ marginBottom: 14, opacity: 0.5, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "500" }}>{t.voiceSpeedPitch}</Text>
                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{!ttsAdvancedGate.enabled ? ttsAdvancedGate.reason : ""}</Text>
                        </View>
                        <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.plusPlus}</Text>
                    </View>
                    )}

                    {/* Avatar appearance */}
                    <AvatarSlider
                        gender={toneContext?.companion?.gender}
                        ageValue={toneContext?.companion?.avatarAge ?? 26}
                        onChange={(age) =>
                            setToneContext({
                                ...(toneContext || {}),
                                companion: { ...(toneContext?.companion || {}), avatarAge: age },
                            })
                        }
                        name={toneContext?.companion?.name?.trim() || undefined}
                        enabled={toneContext?.companion?.enabled ?? false}
                        colors={colors}
                    />

                    {/* Companion respond */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 10, marginBottom: 6 }}>
                        {t.companionRespond}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>
                        {(
                            [
                                { id: "auto", label: t.respondAuto },
                                { id: "comfort", label: t.respondComfort },
                                { id: "reflect", label: t.respondReflect },
                                { id: "motivate", label: t.respondMotivate },
                                { id: "advise", label: t.respondAdvise },
                            ] as const
                        ).map((opt) => {
                            const currentStyle = toneContext?.user?.responseStyle ?? "auto";
                            const active = currentStyle === opt.id;
                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    onPress={() =>
                                        setToneContext({
                                            ...(toneContext || {}),
                                            user: {
                                                ...(toneContext?.user || {}),
                                                responseStyle: opt.id === "auto" ? undefined : (opt.id as any),
                                            },
                                        })
                                    }
                                    disabled={!toneContext?.companion?.enabled}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                        opacity: toneContext?.companion?.enabled ? 1 : 0.5,
                                    }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.textPrimary : colors.textSecondary }}>
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                    {toneContext?.user?.responseStyle && (
                        <Text style={{ fontSize: 11, color: colors.textSecondary, fontStyle: "italic", marginTop: 4, marginBottom: 4 }}>
                            {toneContext.user.responseStyle === "comfort"  && t.respondSampleComfort}
                            {toneContext.user.responseStyle === "reflect"  && t.respondSampleReflect}
                            {toneContext.user.responseStyle === "motivate" && t.respondSampleMotivate}
                            {toneContext.user.responseStyle === "advise"   && t.respondSampleAdvise}
                        </Text>
                    )}
                </AppSurface>

                {/* G-1: Emotional arc cadence — gated: Imotara Plus (GROWTH_ARC) */}
                {growthArcGate.enabled ? (
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>
                            {t.arcTitle}
                        </Text>
                        {!growthArcGate.enabled && (
                            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.plus}</Text>
                        )}
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.arcDesc}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                        {(CADENCE_OPTIONS as readonly number[]).map((days) => {
                            const active = arcCadenceDays === days;
                            const label = days === 7 ? t.cadence1w : days === 14 ? t.cadence2w : days === 30 ? t.cadenceMonthly : t.cadence2m;
                            return (
                                <TouchableOpacity
                                    key={days}
                                    onPress={() => handleArcCadenceChange(days)}
                                    style={{
                                        paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary }}>{label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>
                ) : (
                <AppSurface style={{ marginBottom: 16, opacity: 0.5 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.arcTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{!growthArcGate.enabled ? growthArcGate.reason : ""}</Text>
                        </View>
                        <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.plus}</Text>
                    </View>
                </AppSurface>
                )}

                {/* G-2: Companion letter cadence — gated: Imotara Plus (COMPANION_LETTER) */}
                {companionLetterGate.enabled ? (
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>
                            {t.letterTitle}
                        </Text>
                        {!companionLetterGate.enabled && (
                            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.plus}</Text>
                        )}
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.letterDesc}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                        {(CADENCE_OPTIONS as readonly number[]).map((days) => {
                            const active = letterCadenceDays === days;
                            const label = days === 7 ? t.cadence1w : days === 14 ? t.cadence2w : days === 30 ? t.cadenceMonthly : t.cadence2m;
                            return (
                                <TouchableOpacity
                                    key={days}
                                    onPress={() => handleLetterCadenceChange(days)}
                                    style={{
                                        paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary }}>{label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>
                ) : (
                <AppSurface style={{ marginBottom: 16, opacity: 0.5 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.letterTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{!companionLetterGate.enabled ? companionLetterGate.reason : ""}</Text>
                        </View>
                        <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.plus}</Text>
                    </View>
                </AppSurface>
                )}

                {/* G-3: Open-loop thresholds */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.openLoopTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.openLoopDesc}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>{t.openLoopConversations}</Text>
                    <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
                        {(OPENLOOP_THREAD_OPTIONS as readonly number[]).map((n) => {
                            const active = openLoopMinThreads === n;
                            return (
                                <TouchableOpacity
                                    key={n}
                                    onPress={() => handleOpenLoopThreadsChange(n)}
                                    style={{
                                        paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary }}>{n}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>{t.openLoopMinAge}</Text>
                    <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                        {(OPENLOOP_AGE_OPTIONS as readonly number[]).map((days) => {
                            const active = openLoopMinAgeDays === days;
                            const label = fmt(t.daysN, { n: days });
                            return (
                                <TouchableOpacity
                                    key={days}
                                    onPress={() => handleOpenLoopAgeChange(days)}
                                    style={{
                                        paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary }}>{label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>


                {/* M-1: Memory max items */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.memoryLimitTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.memoryLimitDesc}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {(MEMORY_MAX_OPTIONS as readonly number[]).map((n) => {
                            const active = memoryMaxItems === n;
                            return (
                                <TouchableOpacity
                                    key={n}
                                    onPress={() => handleMemoryMaxItemsChange(n)}
                                    style={{
                                        flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1.5,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 13, color: active ? colors.primary : colors.textSecondary, fontWeight: active ? "700" : "400" }}>{n}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>

                </View>
                )}

                {/* ── Privacy & safety section ── */}
                <View ref={el => { sectionRefs.current["privacy"] = el; }} collapsable={false}>
                <AccordionHeader title={t.sectionPrivacy} open={sectionPrivacy} onPress={() => toggleSection(setSectionPrivacy)} />
                </View>
                {sectionPrivacy && (
                <View>

                {/* ✅ Analysis Mode (Local / Cloud / Auto) */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.analysisTitle}
                    </Text>

                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.analysisDesc}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                        {(
                            [
                                { id: "auto", label: t.analysisAuto },
                                { id: "cloud", label: t.analysisOnline },
                                { id: "local", label: t.analysisLocal },
                            ] as const
                        ).map((opt) => {
                            const active = analysisMode === opt.id;
                            const cloudLocked = opt.id === "cloud" && !canUseCloudReplies;

                            return (
                                <TouchableOpacity
                                    key={opt.id}
                                    disabled={cloudLocked}
                                    onPress={() => {
                                        if (cloudLocked) {
                                            appAlert(
                                                t.onlineUnavailableTitle,
                                                cloudGateReason || t.onlineWithPremium
                                            );
                                            return;
                                        }
                                        setAnalysisMode(opt.id);
                                    }}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5,
                                        minHeight: 40,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                        marginRight: 8,
                                        marginBottom: 8,
                                        opacity: cloudLocked ? 0.45 : 1,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: "700",
                                            color: active ? colors.textPrimary : colors.textSecondary,
                                        }}
                                    >
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}

                    </View>

                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
                        {t.analysisExplain1}{"\n"}
                        {t.analysisExplain2}
                    </Text>

                    {!canUseCloudReplies ? (
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 8 }}>
                            {fmt(t.cloudUnavailable, { reason: cloudGateReason || t.onlineWithPremium })}
                        </Text>
                    ) : null}

                </AppSurface>


                {/* ✅ Cross-device Link Key (optional) */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.linkDeviceTitle}
                    </Text>

                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.linkDeviceBody}
                    </Text>

                    <TextInput
                        value={chatLinkKey}
                        onChangeText={(t) => {
                            setChatLinkKey(t);
                            setChatLinkStatus(null);
                        }}
                        placeholder={t.linkKeyPlaceholder}
                        placeholderTextColor={colors.textSecondary}
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={{
                            borderWidth: 1,
                            borderColor: colors.border,
                            borderRadius: 12,
                            paddingHorizontal: 12,
                            paddingVertical: 10,
                            color: colors.textPrimary,
                            backgroundColor: colors.surfaceSoft,
                            marginBottom: 10,
                        }}
                    />

                    <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
                        <TouchableOpacity
                            onPress={saveChatLinkKey}
                            style={{
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: colors.border,
                                backgroundColor: colors.surface,
                            }}
                        >
                            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "600" }}>
                                {t.save}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={clearChatLinkKey}
                            style={{
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: colors.border,
                                backgroundColor: colors.surfaceSoft,
                            }}
                        >
                            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: "600" }}>
                                {t.clear}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {chatLinkStatus ? (
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 10 }}>
                            {chatLinkStatus}
                        </Text>
                    ) : null}

                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 10 }}>
                        {t.linkKeyTip}
                    </Text>
                </AppSurface>


                {/* A-5: Data on this device summary */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 8 }}>
                        {t.dataOnDeviceTitle}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 8 }}>
                        {[
                            { label: t.dataChatMessages, value: messageCount },
                            { label: t.dataEmotionEntries, value: storageSummary?.emotionCount ?? "—" },
                            { label: t.dataStorageUsed, value: storageSummary ? fmt(t.kbApprox, { n: storageSummary.totalKB }) : "—" },
                        ].map((item) => (
                            <View
                                key={item.label}
                                style={{
                                    flex: 1,
                                    minWidth: 90,
                                    borderRadius: 12,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    backgroundColor: colors.surfaceSoft,
                                    paddingHorizontal: 10,
                                    paddingVertical: 8,
                                    alignItems: "center",
                                }}
                            >
                                <Text style={{ fontSize: 18, fontWeight: "700", color: colors.textPrimary }}>
                                    {item.value}
                                </Text>
                                <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2, textAlign: "center" }}>
                                    {item.label}
                                </Text>
                            </View>
                        ))}
                    </View>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                        {t.dataLocalOnly}
                    </Text>
                </AppSurface>

                {/* Local history card */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.localHistoryTitle}
                    </Text>
                    <Text
                        style={{
                            fontSize: 13,
                            color: colors.textSecondary,
                            marginBottom: 8,
                        }}
                    >
                        {t.localHistoryBody}
                    </Text>

                    {/* Small local stats */}
                    <Text
                        style={{
                            fontSize: 12,
                            color: colors.textSecondary,
                            marginBottom: 10,
                        }}
                    >
                        {fmt(t.localMessagesOnDevice, { n: messageCount })}
                        {unsyncedCount > 0 ? fmt(t.unsyncedSuffix, { n: unsyncedCount }) : ""}
                    </Text>

                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                        <AppButton
                            title={t.exportJson}
                            onPress={handleExportData}
                            style={{ alignSelf: "flex-start", borderRadius: 999 }}
                        />
                        <AppButton
                            title={t.exportCsv}
                            onPress={handleExportDataCSV}
                            style={{ alignSelf: "flex-start", borderRadius: 999 }}
                        />
                        <AppButton
                            title={t.exportJournal}
                            onPress={handleExportJournal}
                            style={{ alignSelf: "flex-start", borderRadius: 999 }}
                        />
                    </View>

                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        <AppButton
                            title={t.clearLocalHistory}
                            onPress={handleClearHistory}
                            variant="destructive"
                            style={{ alignSelf: "flex-start", borderRadius: 999 }}
                        />
                        <AppButton
                            title={t.clearRemoteData}
                            onPress={handleClearRemoteData}
                            variant="destructive"
                            style={{ alignSelf: "flex-start", borderRadius: 999 }}
                        />
                    </View>

                    {/* Auto-clear old messages */}
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 14, marginBottom: 6 }}>
                        {t.autoClearTitle}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                        {([30, 60, 90] as const).map((days) => (
                            <TouchableOpacity
                                key={days}
                                onPress={() => {
                                    appAlert(
                                        fmt(t.autoClearConfirm, { n: days }),
                                        t.autoClearBody,
                                        [
                                            { text: t.cancel, style: "cancel" },
                                            {
                                                text: t.clear,
                                                style: "destructive",
                                                onPress: () => {
                                                    const cutoff = Date.now() - days * 86_400_000;
                                                    history
                                                        .filter((item: HistoryRecord) => item.isSynced && (item.timestamp ?? 0) < cutoff)
                                                        .forEach((item: HistoryRecord) => deleteFromHistory(item.id));
                                                },
                                            },
                                        ],
                                    );
                                }}
                                style={{
                                    paddingHorizontal: 14,
                                    paddingVertical: 9,
                                    borderRadius: 12,
                                    borderWidth: 1.5, minHeight: 40,
                                    borderColor: colors.border,
                                    backgroundColor: "transparent",
                                }}
                            >
                                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary }}>
                                    {fmt(t.daysN, { n: days })}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </AppSurface>

                {/* Small visual separator */}
                <AppSeparator style={{ marginVertical: 12 }} />

                {/* Background auto-sync card */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.autoSyncTitle}
                    </Text>
                    <Text
                        style={{
                            fontSize: 13,
                            color: colors.textSecondary,
                            marginBottom: 8,
                        }}
                    >
                        {t.autoSyncBody}
                    </Text>

                    <Text
                        style={{
                            fontSize: 12,
                            color: colors.textSecondary,
                            marginBottom: 6,
                        }}
                    >
                        {rich(t.autoSyncCurrentDelay, {
                            delay: (
                                <Text
                                    style={{
                                        fontWeight: "600",
                                        color: colors.textPrimary,
                                    }}
                                >
                                    {fmt(t.secondsShort, { n: autoSyncDelaySeconds })}
                                </Text>
                            ),
                        })}
                    </Text>

                    <View style={{ flexDirection: "row", marginTop: 4 }}>
                        {[5, 8, 15].map((sec, index) => {
                            const isActive = autoSyncDelaySeconds === sec;
                            return (
                                <TouchableOpacity
                                    key={sec}
                                    onPress={() => setDelayPreset(sec)}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 9,
                                        borderRadius: 12,
                                        borderWidth: 1.5, minHeight: 40,
                                        borderColor: isActive
                                            ? colors.primary
                                            : colors.border,
                                        backgroundColor: isActive
                                            ? colors.primaryTint
                                            : "transparent",
                                        marginRight: index < 2 ? 8 : 0,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 12,
                                            fontWeight: "600",
                                            color: isActive
                                                ? colors.textPrimary
                                                : colors.textSecondary,
                                        }}
                                    >
                                        {fmt(t.secondsShort, { n: sec })}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <Text
                        style={{
                            fontSize: 11,
                            color: colors.textSecondary,
                            marginTop: 6,
                        }}
                    >
                        {t.autoSyncNote}
                    </Text>
                </AppSurface>

                {/* Remote card */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.cloudBackupTitle}
                    </Text>
                    <Text
                        style={{
                            fontSize: 13,
                            color: colors.textSecondary,
                            marginBottom: 10,
                        }}
                    >
                        {t.cloudBackupBody}
                    </Text>

                    {/* #94 (owner, 14 Nov 2026): the opt-in switch — real accounts only */}
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                        <Text style={{ fontSize: 14, color: colors.textPrimary, flex: 1, paddingRight: 12 }}>
                            {t.cloudBackupSwitch}
                        </Text>
                        <Switch
                            value={cloudBackupOn && !!accessToken}
                            onValueChange={(v) => { void setCloudBackupOn(v); }}
                            disabled={!accessToken}
                            accessibilityLabel={t.cloudBackupSwitch}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                    {!accessToken && (
                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                            {t.cloudBackupSignIn}
                        </Text>
                    )}

                    {/* Quick snapshot */}
                    <Text
                        style={{
                            fontSize: 12,
                            color: colors.textSecondary,
                            marginBottom: 12,
                        }}
                    >
                        {fmt(t.localMessagesCount, { n: messageCount })}
                        {!canCloudSync
                            ? t.cloudOffSuffix
                            : unsyncedCount > 0
                                ? fmt(t.unsyncedSuffix, { n: unsyncedCount })
                                : t.allSyncedSuffix}
                    </Text>

                    {/* Debug-only tools */}
                    {DEBUG_UI_ENABLED && (
                        <>
                            <AppButton
                                title={
                                    busyRef.current.testRemote
                                        ? t.testingRemote
                                        : t.testRemoteFetch
                                }
                                onPress={handleTestRemoteHistory}
                                disabled={busyRef.current.testRemote}
                                variant="secondary"
                                style={{
                                    alignSelf: "flex-start",
                                    borderRadius: 999,
                                    marginBottom: 8,
                                    opacity: busyRef.current.testRemote ? 0.7 : 1,
                                }}
                            />

                            <AppButton
                                title={
                                    busyRef.current.pushOnly
                                        ? t.pushing
                                        : t.saveHistoryToAccount
                                }
                                onPress={handlePushLocalHistory}
                                disabled={
                                    busyRef.current.pushOnly ||
                                    isAnySyncBusy ||
                                    !canCloudSync
                                }
                                variant="secondary"
                                style={{
                                    alignSelf: "flex-start",
                                    borderRadius: 999,
                                    marginBottom: 8,
                                    opacity:
                                        busyRef.current.pushOnly ||
                                            isAnySyncBusy ||
                                            !canCloudSync
                                            ? 0.7
                                            : 1,
                                }}
                            />
                        </>
                    )}

                    {/* Production-safe one-tap sync stays visible */}
                    <AppButton
                        title={
                            busyRef.current.syncNow || isAnySyncBusy
                                ? t.syncing
                                : t.backupNow
                        }
                        onPress={handleSyncNow}
                        disabled={
                            busyRef.current.syncNow || isAnySyncBusy || !canCloudSync
                        }
                        variant="primary"
                        style={{
                            alignSelf: "flex-start",
                            borderRadius: 999,
                            marginBottom: 10,
                            opacity:
                                busyRef.current.syncNow ||
                                    isAnySyncBusy ||
                                    !canCloudSync
                                    ? 0.7
                                    : 1,
                        }}
                    />

                    {/* Lite sync status */}
                    <View style={{ marginTop: 4 }}>
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                            {fmt(t.lastSync, { when: formattedLastSync })}
                        </Text>
                        {lastSyncStatus && (
                            <Text
                                style={{
                                    fontSize: 11,
                                    color: colors.textSecondary,
                                    marginTop: 2,
                                }}
                            >
                                {lastSyncStatus}
                            </Text>
                        )}

                        {!canCloudSync && (
                            <Text
                                style={{
                                    fontSize: 11,
                                    color: colors.textSecondary,
                                    marginTop: 6,
                                }}
                            >
                                {accessToken
                                    ? t.backupNowNeedsSwitch
                                    : t.backupNowNeedsSignIn}
                            </Text>
                        )}
                    </View>
                </AppSurface>

                {/* P-1: Adult content guard */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.contentSafetyTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.contentSafetyDesc}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {(["strict", "standard", "relaxed"] as const).map((val) => {
                            const active = contentGuard === val;
                            const labels = { strict: t.strict, standard: t.standard, relaxed: t.relaxed };
                            return (
                                <TouchableOpacity
                                    key={val}
                                    onPress={() => handleContentGuardChange(val)}
                                    style={{
                                        flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1.5,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 13, color: active ? colors.primary : colors.textSecondary, fontWeight: active ? "700" : "400" }}>
                                        {labels[val]}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>

                {/* P-2: Crisis detection threshold */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.crisisSensTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.crisisSensDesc}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {(["sensitive", "standard", "conservative"] as const).map((val) => {
                            const active = crisisThreshold === val;
                            const labels = { sensitive: t.sensitive, standard: t.standard, conservative: t.conservative };
                            return (
                                <TouchableOpacity
                                    key={val}
                                    onPress={() => handleCrisisThresholdChange(val)}
                                    style={{
                                        flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1.5,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 12, color: active ? colors.primary : colors.textSecondary, fontWeight: active ? "700" : "400" }}>
                                        {labels[val]}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>

                {/* P-3: Crisis country override */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.crisisCountryTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.crisisCountryDesc}
                    </Text>
                    <TouchableOpacity
                        onPress={() => setShowCrisisCountryModal(true)}
                        style={{
                            flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                            borderRadius: 12, borderWidth: 1, borderColor: colors.border,
                            backgroundColor: colors.surfaceSoft, paddingHorizontal: 14, paddingVertical: 10,
                        }}
                    >
                        <Text style={{ fontSize: 13, color: colors.textPrimary }}>
                            {CRISIS_COUNTRIES.find((c) => c.code === crisisCountry)?.label ?? t.crisisAutoDetect}
                        </Text>
                        <Text style={{ fontSize: 13, color: colors.textSecondary }}>›</Text>
                    </TouchableOpacity>
                    <Modal supportedOrientations={["portrait", "landscape"]}
                        visible={showCrisisCountryModal}
                        transparent
                        animationType="slide"
                        onRequestClose={() => setShowCrisisCountryModal(false)}
                    >
                        <TouchableOpacity
                          {...tvNotFocusable}
                            style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}
                            activeOpacity={1}
                            onPress={() => setShowCrisisCountryModal(false)}
                        >
                            <TouchableOpacity activeOpacity={1} onPress={() => {}} {...tvNotFocusable}>
                                <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 16, paddingBottom: 32, maxHeight: 480 }}>
                                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, textAlign: "center", marginBottom: 12, paddingHorizontal: 16 }}>
                                        {t.crisisCountrySelect}
                                    </Text>
                                    <ScrollView showsVerticalScrollIndicator={false}>
                                        {CRISIS_COUNTRIES.map((c) => {
                                            const active = crisisCountry === c.code;
                                            return (
                                                <TouchableOpacity
                                                    key={c.code}
                                                    onPress={() => handleCrisisCountryChange(c.code)}
                                                    style={{
                                                        paddingVertical: 14, paddingHorizontal: 20,
                                                        flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                                                        borderBottomWidth: 0.5, borderBottomColor: colors.border,
                                                        backgroundColor: active ? `${colors.primary}18` : "transparent",
                                                    }}
                                                >
                                                    <Text style={{ fontSize: 14, color: active ? colors.primary : colors.textPrimary, fontWeight: active ? "600" : "400" }}>
                                                        {c.label}
                                                    </Text>
                                                    {active && <Text style={{ fontSize: 16, color: colors.primary }}>✓</Text>}
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>
                                </View>
                            </TouchableOpacity>
                        </TouchableOpacity>
                    </Modal>
                </AppSurface>

                </View>
                )}

                {/* ── Mindset Analysis section ── */}
                <View ref={el => { sectionRefs.current["mindset"] = el; }} collapsable={false}>
                <AccordionHeader title={t.mindsetTitle} open={sectionMindset} onPress={() => toggleSection(setSectionMindset)} />
                </View>
                {sectionMindset && (
                <View>
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.mindsetTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 14 }}>
                        {t.mindsetDesc}
                    </Text>
                    {([
                        { key: "today",   label: t.mindsetToday,      desc: t.mindsetTodayDesc },
                        { key: "week7",   label: t.mindsetWeek,  desc: t.mindsetWeekDesc },
                        { key: "days30",  label: t.mindsetMonth, desc: t.mindsetMonthDesc },
                        { key: "allTime", label: t.mindsetAll,     desc: t.mindsetAllDesc },
                    ] as { key: keyof MindsetPrefs; label: string; desc: string }[]).map(({ key, label, desc }, idx, arr) => (
                        <View
                            key={key}
                            style={{
                                flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                                paddingVertical: 12,
                                borderTopWidth: idx === 0 ? 0 : 0.5,
                                borderTopColor: "rgba(255,255,255,0.08)",
                            }}
                        >
                            <View style={{ flex: 1, marginRight: 12 }}>
                                <Text style={{ fontSize: 13, color: colors.textPrimary, fontWeight: "500" }}>{label}</Text>
                                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{desc}</Text>
                            </View>
                            <Switch
                                value={mindsetPrefs[key]}
                                onValueChange={() => handleMindsetToggle(key)}
                                trackColor={{ false: colors.border, true: colors.primary }}
                                thumbColor="#ffffff"
                            />
                        </View>
                    ))}

                    <View style={{ borderTopWidth: 0.5, borderTopColor: "rgba(255,255,255,0.08)", marginTop: 8, paddingTop: 12 }}>
                        <SettingRow label={t.moodChart} description={t.moodChartDesc}>
                            <Switch value={moodChartEnabled} onValueChange={handleMoodChartToggle} trackColor={{ false: colors.border, true: colors.primary }} thumbColor="#ffffff" />
                        </SettingRow>
                    </View>
                </AppSurface>
                </View>
                )}

                {/* ── Advanced section ── */}
                <View ref={el => { sectionRefs.current["advanced"] = el; }} collapsable={false}>
                <AccordionHeader title={t.sectionAdvanced} open={sectionAdvancedMobile} onPress={() => toggleSection(setSectionAdvancedMobile)} />
                </View>
                {sectionAdvancedMobile && (
                <View>

                {/* Emotional fingerprint */}
                {fingerprintShow && emotionalFingerprint && (
                    <AppSurface style={{ marginBottom: 16 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                            <View>
                                <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.fpTitle}</Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                    {fmt(t.fpMoments, { n: emotionalFingerprint.totalRecords })}
                                </Text>
                            </View>
                            {emotionalFingerprint.trend && (
                                <View style={{ borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderColor: emotionalFingerprint.trend === "lighter" ? "rgba(52,211,153,0.4)" : emotionalFingerprint.trend === "heavier" ? "rgba(251,146,60,0.4)" : colors.border, backgroundColor: emotionalFingerprint.trend === "lighter" ? "rgba(52,211,153,0.08)" : emotionalFingerprint.trend === "heavier" ? "rgba(251,146,60,0.08)" : "transparent" }}>
                                    <Text style={{ fontSize: 10, color: emotionalFingerprint.trend === "lighter" ? "#34d399" : emotionalFingerprint.trend === "heavier" ? "#fb923c" : colors.textSecondary }}>
                                        {emotionalFingerprint.trend === "lighter" ? t.fpEasing : emotionalFingerprint.trend === "heavier" ? t.fpIntensifying : t.fpSteady}
                                    </Text>
                                </View>
                            )}
                        </View>
                        {emotionalFingerprint.topEmotions.map(({ emotion, pct }) => (
                            <View key={emotion} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 }}>
                                <Text style={{ width: 64, fontSize: 11, color: colors.textSecondary }}>
                                    {emotion.charAt(0).toUpperCase() + emotion.slice(1)}
                                </Text>
                                <View style={{ flex: 1, height: 4, borderRadius: 999, backgroundColor: colors.border }}>
                                    <View style={{ width: `${pct}%`, height: 4, borderRadius: 999, backgroundColor: colors.primary }} />
                                </View>
                                <Text style={{ width: 28, fontSize: 10, color: colors.textSecondary, textAlign: "right" }}>{pct}%</Text>
                            </View>
                        ))}
                    </AppSurface>
                )}


                {/* Companion memory */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: memories.length > 0 ? 10 : 0 }}>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>
                                {t.memTitle}
                            </Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                {memories.length === 0
                                    ? t.memEmpty
                                    : fmt(memories.length === 1 ? t.memCountOne : t.memCount, { n: memories.length })}
                            </Text>
                        </View>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                            <TouchableOpacity onPress={() => { setAddingMemory(true); setNewMemoryText(""); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                <Text style={{ fontSize: 12, color: colors.primary, fontWeight: "600" }}>{t.memAdd}</Text>
                            </TouchableOpacity>
                            {memories.length > 0 && (
                                <TouchableOpacity onPress={handleClearMemories} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    <Text style={{ fontSize: 12, color: colors.danger, fontWeight: "600" }}>{t.clear}</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                    {addingMemory && (
                        <View style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 6 }}>
                            <TextInput
                                value={newMemoryText}
                                onChangeText={setNewMemoryText}
                                autoFocus
                                placeholder={t.memPlaceholder}
                                placeholderTextColor={colors.textSecondary}
                                multiline
                                returnKeyType="default"
                                maxLength={MEMORY_MAX_LENGTH}
                                onFocus={() => setMemoryInputFocused(true)}
                                onBlur={() => setMemoryInputFocused(false)}
                                style={{ fontSize: 12, color: colors.textPrimary, borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, minHeight: 40 }}
                            />
                            {(memoryInputFocused || newMemoryText.length > MEMORY_MAX_LENGTH * 0.8) && (
                                <Text style={{ fontSize: 10, color: colors.textSecondary, textAlign: "right", marginTop: -2 }}>
                                    {newMemoryText.length}/{MEMORY_MAX_LENGTH}
                                </Text>
                            )}
                            <View style={{ flexDirection: "row", gap: 10, justifyContent: "flex-end" }}>
                                <TouchableOpacity onPress={() => setAddingMemory(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{t.cancel}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={handleAddMemory} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.save}</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    {memories.map((m) => (
                        <View
                            key={m.id}
                            style={{
                                paddingVertical: 6,
                                borderTopWidth: 1,
                                borderTopColor: colors.border,
                            }}
                        >
                            {editingMemoryId === m.id ? (
                                <View style={{ gap: 6 }}>
                                    <TextInput
                                        value={editingMemoryText}
                                        onChangeText={setEditingMemoryText}
                                        autoFocus
                                        multiline
                                        returnKeyType="default"
                                        maxLength={MEMORY_MAX_LENGTH}
                                        onFocus={() => setEditMemoryInputFocused(true)}
                                        onBlur={() => setEditMemoryInputFocused(false)}
                                        style={{ fontSize: 12, color: colors.textPrimary, borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6, minHeight: 40 }}
                                    />
                                    {(editMemoryInputFocused || editingMemoryText.length > MEMORY_MAX_LENGTH * 0.8) && (
                                        <Text style={{ fontSize: 10, color: colors.textSecondary, textAlign: "right", marginTop: -2 }}>
                                            {editingMemoryText.length}/{MEMORY_MAX_LENGTH}
                                        </Text>
                                    )}
                                    <View style={{ flexDirection: "row", gap: 10, justifyContent: "flex-end" }}>
                                        <TouchableOpacity onPress={() => setEditingMemoryId(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                            <Text style={{ fontSize: 11, color: colors.textSecondary }}>{t.cancel}</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => handleSaveEditMemory(m.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{t.save}</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ) : (
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                    <Text style={{ fontSize: 11, color: colors.primary, marginTop: 1 }}>●</Text>
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, flex: 1 }}>{m.text}</Text>
                                    <TouchableOpacity
                                        onPress={() => handleStartEditMemory(m)}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        style={{ marginRight: 8 }}
                                    >
                                        <Text style={{ fontSize: 11, color: colors.primary }}>{t.edit}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => handleRemoveMemory(m.id)}
                                        disabled={deletingMemoryId === m.id}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    >
                                        <Text style={{ fontSize: 11, color: deletingMemoryId === m.id ? colors.textSecondary : "rgba(248,113,113,0.8)" }}>
                                            {deletingMemoryId === m.id ? "…" : t.forget}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    ))}
                </AppSurface>


                {/* Teen Insights Mode card */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View
                        style={{
                            flexDirection: "row",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: 6,
                        }}
                    >
                        <Text
                            style={{
                                fontSize: 14,
                                color: colors.textPrimary,
                                fontWeight: "500",
                            }}
                        >
                            {t.teenTitle}
                        </Text>
                        <Switch
                            value={teenMode}
                            onValueChange={setTeenMode}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>

                    <Text
                        style={{
                            fontSize: 13,
                            color: colors.textSecondary,
                            marginBottom: 4,
                        }}
                    >
                        {t.teenDesc}
                    </Text>
                </AppSurface>

                {/* Child-safe mode — gated: Family/EDU/Enterprise */}
                <AppSurface style={{ marginBottom: 16, opacity: childSafeModeGate.enabled ? 1 : 0.6 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>
                            {t.childSafeTitle}
                        </Text>
                        <Switch
                            value={childSafeMode && childSafeModeGate.enabled}
                            onValueChange={(v) => { if (childSafeModeGate.enabled) setChildSafeMode(v); }}
                            trackColor={{ false: colors.border, true: "#10b981" }}
                            thumbColor="#ffffff"
                            disabled={!childSafeModeGate.enabled}
                        />
                    </View>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 4 }}>
                        {t.childSafeDesc}
                    </Text>
                    {!childSafeModeGate.enabled && (
                        <Text style={{ fontSize: 11, color: colors.warning, marginTop: 2 }}>
                            {childSafeModeGate.reason ?? t.childSafeRequires}
                        </Text>
                    )}
                </AppSurface>

                {/* Family Profiles — gated: Family plan */}
                <AppSurface style={{ marginBottom: 16, opacity: multiProfileGate.enabled ? 1 : 0.6 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.familyProfilesTitle}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 4 }}>
                        {multiProfileGate.enabled
                            ? t.familyProfilesOn
                            : (multiProfileGate.reason ?? t.familyProfilesUpgrade)}
                    </Text>
                </AppSurface>

                {/* NF-3: Family Snapshot card */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.familySnapshotTitle}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 12 }}>
                        {t.familySnapshotDesc}
                    </Text>
                    <TouchableOpacity
                        onPress={shareFamilySnapshot}
                        style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: "rgba(16,185,129,0.35)", backgroundColor: "rgba(16,185,129,0.1)" }}
                    >
                        <Ionicons name="share-outline" size={15} color={colors.successSoft} />
                        <Text style={{ fontSize: 12, fontWeight: "600", color: colors.successSoft }}>{t.familySnapshotShare}</Text>
                    </TouchableOpacity>
                    {familySnapUrl && (
                        <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 8 }} numberOfLines={2}>
                            {familySnapUrl}
                        </Text>
                    )}
                </AppSurface>


                {/* Feedback / Report Issue */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.feedbackTitle}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 12 }}>
                        {t.feedbackDesc}
                    </Text>

                    {/* Type selector */}
                    <View style={{ flexDirection: "row", marginBottom: 12, gap: 8 }}>
                        {(["feedback", "bug"] as const).map((kind) => (
                            <TouchableOpacity
                                key={kind}
                                onPress={() => setFeedbackType(kind)}
                                style={{
                                    paddingHorizontal: 14,
                                    paddingVertical: 9,
                                    borderRadius: 12,
                                    borderWidth: 1.5, minHeight: 40,
                                    borderColor: feedbackType === kind ? colors.primary : colors.border,
                                    backgroundColor: feedbackType === kind ? colors.primaryTint : "transparent",
                                }}
                            >
                                <Text style={{ fontSize: 13, color: feedbackType === kind ? colors.primary : colors.textSecondary, fontWeight: feedbackType === kind ? "600" : "400" }}>
                                    {kind === "feedback" ? t.feedbackTypeFeedback : t.feedbackTypeBug}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <TextInput
                        value={feedbackText}
                        onChangeText={(v) => { setFeedbackText(v); setFeedbackStatus(null); }}
                        placeholder={feedbackType === "bug" ? t.feedbackBugPlaceholder : t.feedbackPlaceholder}
                        placeholderTextColor={colors.textSecondary}
                        multiline
                        returnKeyType="default"
                        numberOfLines={5}
                        style={{
                            backgroundColor: "rgba(255,255,255,0.06)",
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: "rgba(255,255,255,0.12)",
                            padding: 12,
                            fontSize: 13,
                            color: colors.textPrimary,
                            textAlignVertical: "top",
                            height: 110,
                            marginBottom: 12,
                        }}
                    />

                    <TouchableOpacity
                        onPress={handleFeedbackSubmit}
                        disabled={!feedbackText.trim()}
                        style={{
                            alignSelf: "flex-start",
                            paddingHorizontal: 20,
                            paddingVertical: 9,
                            borderRadius: 999,
                            backgroundColor: "rgba(56,189,248,0.18)",
                            borderWidth: 1,
                            borderColor: "rgba(56,189,248,0.4)",
                            opacity: !feedbackText.trim() ? 0.5 : 1,
                        }}
                    >
                        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.primary }}>
                            {t.feedbackOpenEmail}
                        </Text>
                    </TouchableOpacity>

                    {feedbackStatus ? (
                        <Text style={{ fontSize: 12, color: feedbackStatus.startsWith("Thank") ? "#4ade80" : "#f87171", marginTop: 10 }}>
                            {feedbackStatus}
                        </Text>
                    ) : null}
                </AppSurface>

                {/* O-1: Feature discovery reset */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.discoveryTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.discoveryDesc}</Text>
                        </View>
                        <Switch
                            value={discoveryCardsShow}
                            onValueChange={handleDiscoveryCardsShowToggle}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>{t.discoveryResetHint}</Text>
                    <TouchableOpacity
                        onPress={handleDiscoveryReset}
                        style={{ alignSelf: "flex-start", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                    >
                        <Text style={{ fontSize: 13, fontWeight: "500", color: colors.textPrimary }}>{t.discoveryReset}</Text>
                    </TouchableOpacity>
                    {discoveryResetMsg && (
                        <Text style={{ fontSize: 12, color: colors.primary, marginTop: 8 }}>{discoveryResetMsg}</Text>
                    )}
                </AppSurface>

                {/* C-3: Show timestamps toggle */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.timestampsTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.timestampsDesc}</Text>
                        </View>
                        <Switch
                            value={showChatTimestamps}
                            onValueChange={handleShowTimestampsToggle}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </AppSurface>

                {/* Companion emoji reactions toggle */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.reactionsCompanionTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.reactionsCompanionDesc}</Text>
                        </View>
                        <Switch
                            value={companionReactionsEnabled}
                            onValueChange={setCompanionReactionsEnabled}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </AppSurface>

                {/* #335 (owner 26 Dec 2026, web; 27 Dec app): next step under replies — can be turned off */}
                {nextStepShown && (
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{nextStepStrings("en").setting}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.nextStepDesc}</Text>
                        </View>
                        <Switch
                            value={nextStepOn}
                            onValueChange={(v) => { setNextStepOn(v); void setNextStepEnabled(v); }}
                            accessibilityLabel={t.nextStepA11y}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </AppSurface>
                )}

                {/* #108 (owner 22 Nov 2026): Connect tab — OFF by default, shown only when switched on */}
                <View ref={itemRef("show_connect")} collapsable={false}>
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.showConnect}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.showConnectDesc}</Text>
                        </View>
                        <Switch
                            value={!!showConnect}
                            onValueChange={setShowConnect}
                            accessibilityLabel={t.showConnect}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </AppSurface>
                </View>

                {/* Sync status badge toggle */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.syncBadgeTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.syncBadgeDesc}</Text>
                        </View>
                        <Switch
                            value={showSyncBadge}
                            onValueChange={setShowSyncBadge}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </AppSurface>

                {/* Feature discovery tips toggle */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <View style={{ flex: 1, marginRight: 12 }}>
                            <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500" }}>{t.featureTipsTitle}</Text>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{t.featureTipsDesc}</Text>
                        </View>
                        <Switch
                            value={featureTipsEnabled}
                            onValueChange={setFeatureTipsEnabled}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#ffffff"
                        />
                    </View>
                </AppSurface>

                {/* M-2: Auto-cleanup history */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>{t.autoDeleteHistoryTitle}</Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>{t.autoDeleteHistoryDesc}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {AUTO_CLEANUP_OPTIONS.map((d) => (
                            <TouchableOpacity
                                key={d}
                                onPress={() => handleAutoCleanupChange(d)}
                                style={{
                                    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                    borderColor: autoCleanupDays === d ? colors.primary : colors.border,
                                    backgroundColor: autoCleanupDays === d ? colors.primaryTint : "transparent",
                                }}
                            >
                                <Text style={{ fontSize: 12, color: autoCleanupDays === d ? colors.primary : colors.textSecondary }}>
                                    {d === 0 ? t.never : fmt(t.daysN, { n: d })}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </AppSurface>

                {/* S-6: Chat thread auto-cleanup */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>{t.autoDeleteChatsTitle}</Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>{t.autoDeleteChatsDesc}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {(CHAT_CLEANUP_OPTIONS as readonly number[]).map((d) => (
                            <TouchableOpacity
                                key={d}
                                onPress={() => handleChatCleanupChange(d)}
                                style={{
                                    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1.5, minHeight: 40,
                                    borderColor: chatCleanupDays === d ? colors.primary : colors.border,
                                    backgroundColor: chatCleanupDays === d ? colors.primaryTint : "transparent",
                                }}
                            >
                                <Text style={{ fontSize: 12, color: chatCleanupDays === d ? colors.primary : colors.textSecondary }}>
                                    {d === 0 ? t.never : fmt(t.daysN, { n: d })}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </AppSurface>

                {/* O-2: Restart onboarding */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>{t.restartOnboarding}</Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 12 }}>{t.restartOnboardingDesc}</Text>
                    <TouchableOpacity
                        onPress={handleRestartOnboarding}
                        style={{ alignSelf: "flex-start", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                    >
                        <Text style={{ fontSize: 13, fontWeight: "500", color: colors.textPrimary }}>{t.restartOnboarding}</Text>
                    </TouchableOpacity>
                    {onboardingResetMsg && (
                        <Text style={{ fontSize: 12, color: colors.primary, marginTop: 8 }}>{onboardingResetMsg}</Text>
                    )}
                </AppSurface>


                {/* M-3: Online status poll interval */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.connectivityTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.connectivityDesc}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {(STATUS_POLL_OPTIONS as readonly number[]).map((secs) => {
                            const active = statusPollInterval === secs;
                            const label = fmt(t.secondsShort, { n: secs < 60 ? secs : 60 });
                            return (
                                <TouchableOpacity
                                    key={secs}
                                    onPress={() => handleStatusPollChange(secs)}
                                    style={{
                                        flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1.5,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 13, color: active ? colors.primary : colors.textSecondary, fontWeight: active ? "700" : "400" }}>{label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>

                {/* M-6: API timeout */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, fontWeight: "500", marginBottom: 4 }}>
                        {t.timeoutTitle}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 10 }}>
                        {t.timeoutDesc}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                        {(API_TIMEOUT_OPTIONS as readonly number[]).map((secs) => {
                            const active = apiTimeoutSecs === secs;
                            return (
                                <TouchableOpacity
                                    key={secs}
                                    onPress={() => handleApiTimeoutChange(secs)}
                                    style={{
                                        flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: "center", borderWidth: 1.5,
                                        borderColor: active ? colors.primary : colors.border,
                                        backgroundColor: active ? colors.primaryTint : "transparent",
                                    }}
                                >
                                    <Text style={{ fontSize: 13, color: active ? colors.primary : colors.textSecondary, fontWeight: active ? "700" : "400" }}>{fmt(t.secondsShort, { n: secs })}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </AppSurface>

                {/* Delete Account */}
                <AppSurface style={{ marginBottom: 16 }}>
                    <Text
                        style={{
                            fontSize: 14,
                            color: colors.textPrimary,
                            marginBottom: 6,
                            fontWeight: "500",
                        }}
                    >
                        {t.deleteAccount}
                    </Text>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 14, lineHeight: 19 }}>
                        {t.deleteAccountDesc}
                    </Text>
                    <TouchableOpacity
                        onPress={handleDeleteAccount}
                        disabled={isDeletingAccount}
                        style={{
                            alignSelf: "flex-start",
                            paddingHorizontal: 20,
                            paddingVertical: 9,
                            borderRadius: 999,
                            backgroundColor: "rgba(248,113,113,0.12)",
                            borderWidth: 1,
                            borderColor: "rgba(248,113,113,0.4)",
                            opacity: isDeletingAccount ? 0.5 : 1,
                        }}
                    >
                        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.danger }}>
                            {isDeletingAccount ? t.deleting : t.deleteMyAccount}
                        </Text>
                    </TouchableOpacity>
                </AppSurface>

                {/* App Info */}
                <AppSurface style={{ marginBottom: 16 }}>
                    {(() => {
                        const version =
                            (Constants as any)?.expoConfig?.version ??
                            (Constants as any)?.manifest2?.extra?.expoClient?.version ??
                            "—";
                        const build =
                            (Constants as any)?.expoConfig?.ios?.buildNumber ??
                            (Constants as any)?.expoConfig?.android?.versionCode ??
                            "—";
                        const rows = [
                            { label: t.appVersion, value: `v${version}` },
                            { label: t.appBuild, value: `${build}` },
                            // 🔴 The operating entity, visible IN THE APP — not decoration.
                            // BillDesk rejected the Google Play PA-CB application on
                            // 2026-09-21 for "Mobile Application(s) has a missing/incomplete
                            // legal name of the applicant company". The store listing was
                            // fixed too, but a reviewer may open the app instead.
                            { label: t.appOperatedBy, value: BUSINESS.legalName },
                        ];
                        return (
                            <>
                                <Text
                                    style={{
                                        fontSize: 14,
                                        color: colors.textPrimary,
                                        fontWeight: "500",
                                        marginBottom: 10,
                                    }}
                                >
                                    {t.appInfoTitle}
                                </Text>
                                {rows.map(({ label, value }) => (
                                    <View
                                        key={label}
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            paddingVertical: 6,
                                            borderTopWidth: 1,
                                            borderTopColor: "rgba(255,255,255,0.06)",
                                        }}
                                    >
                                        <Text style={{ fontSize: 13, color: colors.textSecondary }}>
                                            {label}
                                        </Text>
                                        <Text style={{ fontSize: 13, color: colors.textPrimary }}>
                                            {value}
                                        </Text>
                                    </View>
                                ))}
                                <Text
                                    style={{
                                        fontSize: 11,
                                        lineHeight: 16,
                                        color: colors.textSecondary,
                                        marginTop: 10,
                                    }}
                                >
                                    {formattedAddress()}
                                    {"\n"}
                                    {BUSINESS.email}
                                </Text>

                                {/* 🔴 Until 2026-10-16 this app linked to NO social channel at
                                    all — not X, Instagram, YouTube or LinkedIn. Almost every
                                    Imotara user is on mobile, so the people most likely to
                                    follow us were the only ones given no way to.
                                    ⛔ The owner's social table is the source of truth; these
                                    come from BUSINESS.social, never hardcoded here. */}
                                <View
                                    style={{
                                        flexDirection: "row",
                                        flexWrap: "wrap",
                                        gap: 14,
                                        marginTop: 12,
                                        paddingTop: 10,
                                        borderTopWidth: 1,
                                        borderTopColor: "rgba(255,255,255,0.06)",
                                    }}
                                >
                                    {([
                                        ["Instagram", BUSINESS.social.instagram],
                                        ["YouTube",   BUSINESS.social.youtube],
                                        ["X",         BUSINESS.social.x],
                                        ["LinkedIn",  BUSINESS.social.linkedin],
                                        ["Facebook",  BUSINESS.social.facebook],
                                    ] as const).map(([label, url]) => (
                                        <Text
                                            key={label}
                                            accessibilityRole="link"
                                            onPress={() => { void Linking.openURL(url); }}
                                            style={{ fontSize: 12, color: colors.accent }}
                                        >
                                            {label}
                                        </Text>
                                    ))}
                                </View>
                            </>
                        );
                    })()}
                </AppSurface>

                </View>
                )}

                {/* ── Admin Tools (EDU / ENTERPRISE only) ──────────────────── */}
                {gate("ADMIN_DASHBOARD", licenseTier).enabled && (() => {
                    const adminUrl = `${BUSINESS.siteUrl}/admin`;
                    const messageCount = history.length;
                    return (
                        <AppSurface style={{ marginHorizontal: 16, marginBottom: 24 }}>
                            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 8 }}>
                                <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
                                <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>{t.adminTitle}</Text>
                                <View style={{ marginLeft: "auto", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.primaryBorder }}>
                                    <Text style={{ fontSize: 10, fontWeight: "700", color: colors.primary, textTransform: "uppercase", letterSpacing: 0.5 }}>{prettyTier(licenseTier)}</Text>
                                </View>
                            </View>
                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 14, lineHeight: 18 }}>
                                {t.adminDesc}
                            </Text>
                            {[
                                { label: t.adminAccountTier, value: prettyTier(licenseTier) },
                                { label: t.adminMessagesStored, value: String(messageCount) },
                            ].map(({ label, value }) => (
                                <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderTopWidth: 0.5, borderTopColor: colors.border }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>{label}</Text>
                                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textPrimary }}>{value}</Text>
                                </View>
                            ))}
                            <TouchableOpacity
                                onPress={() => WebBrowser.openBrowserAsync(adminUrl)}
                                style={{ marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingVertical: 11, borderRadius: 12, backgroundColor: colors.primary }}
                                accessibilityRole="link"
                                accessibilityLabel={t.adminOpenA11y}
                            >
                                <Ionicons name="open-outline" size={15} color={colors.onPrimary} />
                                <Text style={{ fontSize: 14, fontWeight: "700", color: colors.onPrimary }}>{t.adminOpen}</Text>
                            </TouchableOpacity>
                        </AppSurface>
                    );
                })()}

            </ScrollView>

            <HowItWorksModal visible={showHowItWorks} onClose={() => setShowHowItWorks(false)} />
            {showUpgradeSheet && (
                <UpgradeSheet
                    visible={true}
                    onClose={() => setShowUpgradeSheet(false)}
                    onBackToChat={() => navigation.navigate("Chat")}
                    currentTier={licenseTier ?? null}
                    onPurchaseComplete={async () => {
                        await refreshLicense();
                        // refreshLicense writes the new tier to AsyncStorage but doesn't update
                        // HistoryContext's licenseTier state — read it back and sync so the
                        // tier label in Settings refreshes immediately without an app restart.
                        const raw = await AsyncStorage.getItem("imotara_license_tier_v1").catch(() => null);
                        // normaliseTier: a device may still hold "PREMIUM".
                        if (raw && setLicenseTier) {
                            setLicenseTier(normaliseTier(raw));
                        }
                    }}
                />
            )}
            {/* A local Toast, deliberately not the shared toastBus: that bus is
                single-owner and ConnectScreen holds it. Two registrants would
                send one screen's messages to the other. */}
            <Toast ref={toastRef} />
        </KeyboardAvoidingView>
    );
}
