// src/screens/HistoryScreen.tsx
import React from "react";
import { View, Text, FlatList, TouchableOpacity, TextInput, Modal, ScrollView, RefreshControl, Animated, PanResponder, Share } from "react-native";
import { StatusFallback } from "../components/imotara/StatusLine";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { buildApiUrl } from "../config/api";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useHistoryStore } from "../state/HistoryContext";
import type { HistoryItem as HistoryRecord } from "../state/HistoryContext";
import { useSettings } from "../state/SettingsContext";
import { useAuth } from "../auth/AuthContext";
import { useCloudBackup } from "../lib/cloudBackup";
import { fetchRemoteHistory } from "../api/historyClient";
import { useColors, useTheme } from "../theme/ThemeContext";
import type { ColorPalette } from "../theme/colors";
import AppButton from "../components/ui/AppButton";
import AppChip from "../components/ui/AppChip";
import { Toast, type ToastHandle } from "../components/ui/Toast";
import { DEBUG_UI_ENABLED } from "../config/debug";

// ✅ Licensing gates

// ✅ Multilingual emotion detection
import {
    BN_SAD_REGEX, BN_ANGER_REGEX,
    TA_SAD_REGEX, GU_SAD_REGEX, GU_ANGER_REGEX,
    KN_SAD_REGEX, KN_ANGER_REGEX,
    ML_SAD_REGEX, ML_ANGER_REGEX,
    PA_SAD_REGEX, PA_ANGER_REGEX,
    OR_SAD_REGEX, OR_ANGER_REGEX,
    MR_SAD_REGEX, MR_ANGER_REGEX,
    GRATITUDE_REGEX,
    isConfusedText,
    isStressText,
} from "../lib/emotion/keywordMaps";
import { appAlert } from "../lib/tv/appAlert";
// #364: the screen's words in the person's Imotara language (English = en.json, the source of truth).
import EN_HISTORY from "../lib/lang/screenText/history/en.json";
import { useScreenText, fmt } from "../lib/lang/screenText";

type HistoryWords = typeof EN_HISTORY;

/** Locale for dates and times: English keeps the device's default formatting (as before #364). */
function dateLocale(lang: string): string | undefined {
    return lang === "en" ? undefined : lang;
}

function localeDateString(ts: number | Date, lang: string, opts?: Intl.DateTimeFormatOptions): string {
    try { return new Date(ts).toLocaleDateString(dateLocale(lang), opts); }
    catch { return new Date(ts).toLocaleDateString(undefined, opts); }
}

function localeString(ts: number | Date, lang: string, opts?: Intl.DateTimeFormatOptions): string {
    try { return new Date(ts).toLocaleString(dateLocale(lang), opts); }
    catch { return new Date(ts).toLocaleString(undefined, opts); }
}

function localeTimeString(ts: number | Date, lang: string, opts?: Intl.DateTimeFormatOptions): string {
    try { return new Date(ts).toLocaleTimeString(dateLocale(lang), opts); }
    catch { return new Date(ts).toLocaleTimeString(undefined, opts); }
}

/** Stored emotion id (internal, unchanged) ⇒ the word shown to the person; unknown ids show as stored. */
function emotionName(id: string, t: HistoryWords): string {
    const key = "emotion" + id.charAt(0).toUpperCase() + id.slice(1);
    return (t as Record<string, string>)[key] ?? id;
}

/** computeMindset keeps "Intense" / "Moderate" / "Calm" as internal values; this is what is shown. */
function intensityName(label: string, t: HistoryWords): string {
    if (label === "Intense") return t.intensityIntense;
    if (label === "Moderate") return t.intensityModerate;
    if (label === "Calm") return t.intensityCalm;
    return label;
}

const USER_BUBBLE_BG = "rgba(56, 189, 248, 0.35)";
const SESSION_GAP_MS = 45 * 60 * 1000;
const PAGE_SIZE = 50;

function getMoodEmojiForText(text: string): string {
    const t = text || "";
    const lower = t.toLowerCase();

    // Confused / stuck (checked first — overlaps with sad)
    if (isConfusedText(t)) return "🟣";
    if (/\b(stuck|lost|confused|dont know|don't know|no idea|numb|unsure)\b/.test(lower)) return "🟣";

    // Sad — multilingual
    if (
        BN_SAD_REGEX.test(t) || TA_SAD_REGEX.test(t) ||
        GU_SAD_REGEX.test(t) || KN_SAD_REGEX.test(t) ||
        ML_SAD_REGEX.test(t) || PA_SAD_REGEX.test(t) ||
        OR_SAD_REGEX.test(t) || MR_SAD_REGEX.test(t) ||
        /\b(sad|down|lonely|tired|upset|hurt|empty|depressed|blue|cry|crying|low|hopeless|grieve)\b/.test(lower) ||
        /(udaas|dukhi|dukh|koshto|sogama|kashtama|mon kharap)\b/i.test(lower)
    ) return "💙";

    // Anxious / stress — multilingual
    if (
        isStressText(t) ||
        /\b(worry|worried|anxious|scared|panic|nervous|stressed|overwhelmed|afraid|fear|tension)\b/.test(lower)
    ) return "💛";

    // Angry — multilingual
    if (
        BN_ANGER_REGEX.test(t) || GU_ANGER_REGEX.test(t) ||
        KN_ANGER_REGEX.test(t) || ML_ANGER_REGEX.test(t) ||
        PA_ANGER_REGEX.test(t) || OR_ANGER_REGEX.test(t) ||
        MR_ANGER_REGEX.test(t) ||
        /\b(angry|mad|frustrated|annoyed|irritated|furious|rage|hate)\b/.test(lower) ||
        /(gussa|rag|rosh|kopa|kopam|deshyam)\b/i.test(lower)
    ) return "❤️";

    // Hopeful / grateful
    if (
        GRATITUDE_REGEX.test(t) ||
        /\b(hope|hopeful|better|relieved|excited|good mood|feeling good|happy|joyful|cheerful|grateful|thankful)\b/.test(lower)
    ) return "💚";

    return "⚪️";
}


function getMoodIconName(emoji: string): string {
    switch (emoji) {
        case "💙": return "sad-outline";
        case "💛": return "flash-outline";
        case "❤️": return "flame-outline";
        case "🟣": return "help-circle-outline";
        case "💚": return "leaf-outline";
        case "💜": return "happy-outline";
        default:   return "remove-circle-outline";
    }
}

function getEmotionSectionLabel(emoji: string, t: HistoryWords): string {
    switch (emoji) {
        case "💙":
            return t.sectionSad;
        case "💛":
            return t.sectionAnxious;
        case "❤️":
            return t.sectionAngry;
        case "🟣":
            return t.sectionConfused;
        case "💚":
            return t.sectionHopeful;
        case "💜":
            return t.sectionHappy;
        case "⚪️":
        default:
            return t.sectionNeutral;
    }
}


function getMoodTintForTextBackground(text: string, colors: ColorPalette): string {
    const emoji = getMoodEmojiForText(text);

    switch (emoji) {
        case "💙":
            return colors.emotionSad;
        case "💛":
            return colors.emotionAnxious;
        case "❤️":
            return colors.emotionAngry;
        case "🟣":
            return colors.emotionConfused;
        case "💚":
            return colors.emotionHopeful;
        default:
            return colors.surfaceSoft;
    }
}

function getMoodHaloColor(text: string): string {
    const emoji = getMoodEmojiForText(text);

    switch (emoji) {
        case "💙":
            return "rgba(96, 165, 250, 0.18)";
        case "💛":
            return "rgba(250, 204, 21, 0.18)";
        case "❤️":
            return "rgba(248, 113, 113, 0.18)";
        case "🟣":
            return "rgba(192, 132, 252, 0.18)";
        case "💚":
            return "rgba(74, 222, 128, 0.18)";
        default:
            return "rgba(148, 163, 184, 0.12)";
    }
}

function getMoodEmojiForHistoryItem(item: HistoryRecord): string | null {
    // ✅ Prefer persisted emotion first (new rows),
    // then legacy moodHint.emotion,
    // then moodHint.primary (most reliable fallback for older/local rows)
    const primaryEmotion = (item as any)?.emotion;
    const hintEmotion = (item as any)?.moodHint?.emotion;
    const hintPrimary = (item as any)?.moodHint?.primary;

    const emotionCandidate =
        typeof primaryEmotion === "string" && primaryEmotion.trim()
            ? primaryEmotion
            : typeof hintEmotion === "string" && hintEmotion.trim()
                ? hintEmotion
                : typeof hintPrimary === "string" && hintPrimary.trim()
                    ? hintPrimary
                    : "";


    if (emotionCandidate) {
        const e = emotionCandidate.trim().toLowerCase();

        // Map stored emotion → EXISTING mood emoji system used across HistoryScreen
        if (e === "joy" || e === "happy") return "💜";
        if (e === "sadness" || e === "sad") return "💙";

        // ✅ Treat "stressed" as the same bucket as fear/anxiety
        if (e === "stressed") return "💛";
        if (e === "fear" || e === "anxiety" || e === "anxious") return "💛";

        if (e === "anger" || e === "angry") return "❤️";
        if (e === "hope" || e === "hopeful") return "💚";
        if (e === "confused") return "🟣";
        if (e === "neutral") return "⚪️";

        // Unknown-but-present emotion: keep neutral-safe (don't re-guess from text)
        return "⚪️";


    }

    // Legacy fallback (older rows): infer from text (includes emoji-only)
    const t = (item as any)?.text;
    if (typeof t === "string" && t.trim()) return getMoodEmojiForText(t);

    return null;
}



function getBaseTextForMood(items: HistoryRecord[], index: number): string {
    const item = items[index];

    if (item.from === "user") return item.text;

    for (let i = index - 1; i >= 0; i--) {
        if (items[i].from === "user") return items[i].text;
    }

    return item.text;
}

function formatDateLabel(timestamp: number, t: HistoryWords, lang: string): string {
    const d = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const sameDay = (a: Date, b: Date) =>
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();

    if (sameDay(d, today)) return t.dateToday;
    if (sameDay(d, yesterday)) return t.dateYesterday;

    return localeDateString(d, lang);
}

// RN/Android can be picky about locale options; this keeps it safe.
function formatTimeLabelSafe(timestamp: number, lang: string): string {
    try {
        return new Date(timestamp).toLocaleTimeString(lang === "en" ? [] : lang, {
            hour: "2-digit",
            minute: "2-digit",
        } as any);
    } catch {
        return new Date(timestamp).toLocaleTimeString();
    }
}

// ── Swipeable row (swipe left to reveal delete) ────────────────────────────────
const SWIPE_THRESHOLD = 110;

function SwipeableRow({
    children,
    onDelete,
}: {
    children: React.ReactNode;
    onDelete: () => void;
}) {
    const { t } = useScreenText("history", EN_HISTORY);
    const translateX = React.useRef(new Animated.Value(0)).current;
    const isOpen = React.useRef(false);

    // Fade the delete zone in only as the user swipes — completely invisible at rest
    // so it doesn't bleed through behind narrower message bubbles.
    const deleteOpacity = translateX.interpolate({
        inputRange: [-SWIPE_THRESHOLD, -20, 0],
        outputRange: [1, 0.6, 0],
        extrapolate: "clamp",
    });

    const panResponder = React.useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_e, gs) =>
                Math.abs(gs.dx) > 8 && Math.abs(gs.dx) > Math.abs(gs.dy),
            onPanResponderMove: (_e, gs) => {
                if (gs.dx < 0) translateX.setValue(Math.max(gs.dx, -SWIPE_THRESHOLD - 20));
            },
            onPanResponderRelease: (_e, gs) => {
                if (gs.dx < -SWIPE_THRESHOLD) {
                    Animated.spring(translateX, { toValue: -SWIPE_THRESHOLD, useNativeDriver: true }).start();
                    isOpen.current = true;
                } else {
                    Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
                    isOpen.current = false;
                }
            },
        }),
    ).current;

    function close() {
        Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        isOpen.current = false;
    }

    return (
        <View style={{ overflow: "hidden" }}>
            {/* Delete action — opacity-linked to swipe distance, invisible at rest */}
            <Animated.View style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: SWIPE_THRESHOLD, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(239,68,68,0.15)", borderRadius: 12, opacity: deleteOpacity }}>
                <TouchableOpacity
                    onPress={() => { close(); onDelete(); }}
                    style={{ flex: 1, width: "100%", alignItems: "center", justifyContent: "center" }}
                >
                    <Text style={{ fontSize: 18 }}>🗑</Text>
                    <Text style={{ fontSize: 10, color: "#ef4444", fontWeight: "600", marginTop: 2 }}>{t.delete}</Text>
                </TouchableOpacity>
            </Animated.View>
            <Animated.View
                style={{ transform: [{ translateX }] }}
                accessibilityHint={t.swipeHint}
                {...panResponder.panHandlers}
            >
                {children}
            </Animated.View>
        </View>
    );
}

// ── HistoryScreen shell ───────────────────────────────────────────────────────
// Defers the heavy content (56 hooks + VirtualizedList) until after the
// tab-switch animation completes, preventing blank frames.
// InteractionManager.runAfterInteractions fires immediately in production Hermes builds
// because animations complete too fast. useFocusEffect + setTimeout is reliable on device.
export default function HistoryScreen() {
    const { colors: colors_early, isDark } = useTheme();
    const [screenReady, setScreenReady] = React.useState(false);
    const prevIsDarkRef = React.useRef(isDark);
    const themeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    useFocusEffect(
        React.useCallback(() => {
            setScreenReady(false);
            const timer = setTimeout(() => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => { setScreenReady(true); });
                });
            }, 150);
            return () => { clearTimeout(timer); setScreenReady(false); };
        }, [])
    );

    // Theme-change blank screen fix — double RAF pattern
    React.useEffect(() => {
        if (prevIsDarkRef.current === isDark) return;
        prevIsDarkRef.current = isDark;
        if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
        setScreenReady(false);
        themeTimerRef.current = setTimeout(() => {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => { setScreenReady(true); });
            });
        }, 350);
        return () => { if (themeTimerRef.current) clearTimeout(themeTimerRef.current); };
    }, [isDark]);

    if (!screenReady) {
        return (
            <View style={{ flex: 1, backgroundColor: colors_early.background, alignItems: "center", justifyContent: "center" }}>
                <StatusFallback k="loadingHistory" />
            </View>
        );
    }

    return <HistoryScreenContent />;
}

function HistoryScreenContent() {
    const colors = useColors();
    const navigation = useNavigation<any>();
    // 🔴 This route authenticates by BEARER TOKEN on mobile. Without it every
    // request 401'd and the handler below rendered the error body as an empty
    // success — "Psychological Insight" was 100% dead and said nothing.
    const { accessToken } = useAuth();
    const { t, lang } = useScreenText("history", EN_HISTORY);

    const {
        history,
        pushHistoryToRemote,
        deleteFromHistory,
        // Newly available in current checkpoint: deduped sync triggers.
        runSync,
        syncNow,
        mergeRemoteHistory,
        isSyncing,
        lastSyncResult,
        lastSyncAt: historyLastSyncAt,
        hasUnsyncedChanges,
        potentialDuplicates,

        // ✅ Licensing (stored in HistoryContext)
        licenseTier,

        // ── Thread management ─────────────────────────────────────────────────
        threads,
        activeThreadId,
        setActiveThreadId,
        startNewThread,
        renameThread,
        deleteThread,
    } = useHistoryStore() as any;

    // Pagination state
    const [page, setPage] = React.useState(1);

    // Tab: "messages" (emotion history) or "conversations" (thread list)
    const [historyTab, setHistoryTab] = React.useState<"messages" | "conversations">("conversations");
    const [renamingThreadId, setRenamingThreadId] = React.useState<string | null>(null);
    const [renameText, setRenameText] = React.useState("");


    // #94 (owner, 14 Nov 2026): backup is OPT-IN — free for every real account, but
    // only when the person switched it on (lib/cloudBackup). Off ⇒ device-only, no errors.
    const [cloudBackupOn] = useCloudBackup();
    const canCloudSync = cloudBackupOn && !!accessToken;


    const {
        lastSyncAt,
        lastSyncStatus,
        autoSyncDelaySeconds,
        showAssistantRepliesInHistory,
        setShowAssistantRepliesInHistory,
        showSyncBadge,
    } = useSettings();

    const scrollRef = React.useRef<FlatList>(null);
    const [showScrollToLatest, setShowScrollToLatest] = React.useState(false);
    const [showScrollToTop, setShowScrollToTop] = React.useState(false);

    // ── OTD visibility ───────────────────────────────────────────────────────
    const [otdShow, setOtdShow] = React.useState(true);
    React.useEffect(() => {
        AsyncStorage.getItem("imotara.history.otd.show.v1").then((v) => { if (v === "0") setOtdShow(false); }).catch(() => {});
    }, []);

    // ── Mindset Analysis ─────────────────────────────────────────────────────
    const MINDSET_PREFS_KEY = "imotara:mindset.analysis.prefs.v1";
    type MindsetPrefs = { today: boolean; week7: boolean; days30: boolean; allTime: boolean };
    type MindsetResult = { dominant: string; breakdown: [string, number][]; total: number; avgIntensity: number; intensityLabel: string } | null;
    const MINDSET_EMOTION_ICON: Record<string, string> = {
        joy: "😊", happy: "😊", happiness: "😊", sad: "😔", sadness: "😔", lonely: "🌧️",
        angry: "😤", anger: "😤", stressed: "😰", stress: "😰",
        anxious: "😟", anxiety: "😟", fear: "😟",
        neutral: "😐", hopeful: "🌱", hope: "🌱", gratitude: "🙏", confused: "🤔",
    };
    const [mindsetPrefs, setMindsetPrefs] = React.useState<MindsetPrefs>({ today: false, week7: false, days30: false, allTime: false });
    const [mindsetDismissedSession, setMindsetDismissedSession] = React.useState<Set<keyof MindsetPrefs>>(new Set());
    const [mindsetAnalyses, setMindsetAnalyses] = React.useState<Record<string, MindsetResult>>({});
    const [expandedCapsules, setExpandedCapsules] = React.useState<Record<string, boolean>>({});
    const [capsuleInsights, setCapsuleInsights] = React.useState<Record<string, { analysis: string; advice: string } | "loading" | "error">>({});

    function computeMindset(items: any[], fromMs: number, toMs: number): MindsetResult {
        // Mobile HistoryItem uses `timestamp` (no createdAt) and from: "user" | "bot"
        const filtered = items.filter((r: any) =>
            r.from === "user" &&
            (r.timestamp ?? 0) >= fromMs &&
            (r.timestamp ?? 0) <= toMs
        );
        if (filtered.length === 0) return null;
        const freq: Record<string, number> = {};
        const intensities: number[] = [];
        for (const r of filtered) {
            const e = (r.emotion?.trim().toLowerCase()) || "neutral";
            freq[e] = (freq[e] ?? 0) + 1;
            if (typeof r.intensity === "number" && r.intensity > 0) intensities.push(r.intensity);
        }
        const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]) as [string, number][];
        const avg = intensities.length ? intensities.reduce((a, b) => a + b, 0) / intensities.length : 0;
        return {
            dominant: sorted[0]?.[0] ?? "neutral",
            breakdown: sorted.slice(0, 4),
            total: filtered.length,
            avgIntensity: avg,
            intensityLabel: avg >= 0.65 ? "Intense" : avg >= 0.35 ? "Moderate" : "Calm",
        };
    }

    // Reload prefs every time this screen is focused (handles tab/stack navigation
    // that keeps the screen mounted — useFocusEffect re-fires on each focus).
    useFocusEffect(
        React.useCallback(() => {
            AsyncStorage.getItem(MINDSET_PREFS_KEY).then((raw) => {
                if (raw) setMindsetPrefs({ today: false, week7: false, days30: false, allTime: false, ...JSON.parse(raw) });
            }).catch(() => {});
        }, [])
    );

    // Recompute analyses whenever prefs or history changes
    React.useEffect(() => {
        const now = Date.now();
        const todayStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
        const results: Record<string, MindsetResult> = {};
        if (mindsetPrefs.today)   results.today   = computeMindset(history, todayStart, now);
        if (mindsetPrefs.week7)   results.week7   = computeMindset(history, now - 7 * 86_400_000, now);
        if (mindsetPrefs.days30)  results.days30  = computeMindset(history, now - 30 * 86_400_000, now);
        if (mindsetPrefs.allTime) results.allTime = computeMindset(history, 0, now);
        setMindsetAnalyses(results);
    }, [mindsetPrefs, history]);

    const handleCapsuleToggle = React.useCallback((key: keyof MindsetPrefs) => {
        const nowExpanded = !(expandedCapsules[key] ?? false);
        setExpandedCapsules((v) => ({ ...v, [key]: nowExpanded }));
        if (!nowExpanded) return;
        if (capsuleInsights[key] && capsuleInsights[key] !== "error") return;
        const now = Date.now();
        const todayStart = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
        const fromMs = key === "today" ? todayStart : key === "week7" ? now - 7 * 86_400_000 : key === "days30" ? now - 30 * 86_400_000 : 0;
        const periodLabel = key === "today" ? "today" : key === "week7" ? "the last 7 days" : key === "days30" ? "the last 30 days" : "all time";
        const msgs = history
            .filter((r: any) => r.from === "user" && (r.timestamp ?? 0) >= fromMs && (r.timestamp ?? 0) <= now && typeof r.text === "string" && r.text.trim())
            .map((r: any) => r.text.trim() as string);
        if (msgs.length === 0) {
            setCapsuleInsights((v) => ({ ...v, [key]: { analysis: "", advice: "" } }));
            return;
        }
        setCapsuleInsights((v) => ({ ...v, [key]: "loading" }));
        fetchWithTimeout(
            buildApiUrl("/api/mindset-analysis"),
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                },
                body: JSON.stringify({ messages: msgs, period: periodLabel }),
            },
            20_000,
        )
            .then(async (r) => {
                // ⛔ `r.json()` unconditionally turned a 401 body ({error:"Unauthorized"})
                // into {analysis: undefined} and the `?? ""` below made it an
                // empty SUCCESS, which was then cached. An outage, an expired
                // session and "nothing to say about you" all looked identical
                // and all looked fine.
                if (!r.ok) throw new Error(`mindset-analysis HTTP ${r.status}`);
                return r.json();
            })
            .then((data: any) => setCapsuleInsights((v) => ({ ...v, [key]: { analysis: data.analysis ?? "", advice: data.advice ?? "" } })))
            .catch(() => setCapsuleInsights((v) => ({ ...v, [key]: "error" })));
    // ⚠️ accessToken MUST be here. Without it this callback closes over the
    // token as it was at mount — which is null before auth resolves — and
    // the request would go out unauthenticated again, reproducing the exact
    // bug this fixes while looking correct at the call site.
    }, [expandedCapsules, capsuleInsights, history, accessToken]);

    // ✅ QA hardening: prevent state updates after leaving screen
    const mountedRef = React.useRef(true);
    React.useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    // ✅ QA hardening: avoid repeated remote-load taps
    const [isLoadingRemote, setIsLoadingRemote] = React.useState(false);

    const toastRef = React.useRef<ToastHandle>(null);
    const [isRefreshing, setIsRefreshing] = React.useState(false);
    const handleRefresh = React.useCallback(async () => {
        if (isRefreshing) return;
        setIsRefreshing(true);
        try {
            await pushHistoryToRemote?.();
            if (mountedRef.current) toastRef.current?.show(t.toastSynced, "success");
        } catch {
            if (mountedRef.current) toastRef.current?.show(t.toastSaveFailed, "error");
        } finally {
            if (mountedRef.current) setIsRefreshing(false);
        }
    }, [isRefreshing, pushHistoryToRemote, t]);

    const handleExportJSON = React.useCallback(async () => {
        try {
            const exportable = history.map((h: HistoryRecord) => ({
                id: h.id,
                from: h.from,
                text: h.text,
                timestamp: h.timestamp,
                emotion: (h as any).emotion ?? null,
                isSynced: h.isSynced,
            }));
            await Share.share({
                message: JSON.stringify(exportable, null, 2),
                title: t.exportTitle,
            });
        } catch { /* user cancelled */ }
    }, [history, t]);

    // ✅ Avoid re-render churn on scroll by only setting state when value actually changes
    const showTopRef = React.useRef(false);
    const showLatestRef = React.useRef(false);

    const hasSyncError = React.useMemo(() => {
        // Backup off is a choice, not a fault — never show it as a connection error.
        if (!canCloudSync) return false;
        if (lastSyncResult && !lastSyncResult.ok) return true;
        const lower = (lastSyncStatus || "").toLowerCase();
        return lower.includes("failed") || lower.includes("error");
    }, [lastSyncResult, lastSyncStatus, canCloudSync]);

    const effectiveLastSyncAt = lastSyncAt || historyLastSyncAt || null;

    const formattedLastSync = effectiveLastSyncAt
        ? localeString(effectiveLastSyncAt, lang)
        : null;

    // --- Emotion summary (lightweight, non-diagnostic) ---
    const moodSummary = React.useMemo(() => {
        // Phase 3.2: Prefer authoritative stored emotion; fall back to legacy moodHint.emotion
        const userItems = history.filter((h: HistoryRecord) => {
            if (h.from !== "user") return false;

            const primaryEmotion = (h as any)?.emotion;
            const hintEmotion = (h as any)?.moodHint?.emotion;

            return (
                (typeof primaryEmotion === "string" && primaryEmotion.trim()) ||
                (typeof hintEmotion === "string" && hintEmotion.trim())
            );
        });


        // Require a minimum sample so the summary isn't misleading
        if (userItems.length < 2) return null;

        const emojis: string[] = [];
        for (const item of userItems) {
            const emoji = getMoodEmojiForHistoryItem(item);
            if (emoji) emojis.push(emoji);
        }


        if (emojis.length === 0) return null;

        const counts: Record<string, number> = {};
        for (const emoji of emojis) {
            counts[emoji] = (counts[emoji] || 0) + 1;
        }

        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        const [dominantEmoji, dominantCount] = sorted[0] || [];
        if (!dominantEmoji) return null;

        const total = emojis.length;
        const ratio = total > 0 ? dominantCount / total : 0;

        let note = "";
        if (ratio >= 0.6) {
            note = t.moodNoteMost;
        } else if (ratio >= 0.4) {
            note = t.moodNoteOften;
        } else {
            note = t.moodNoteMixed;
        }

        return {
            emoji: dominantEmoji,
            iconName: getMoodIconName(dominantEmoji),
            label: getEmotionSectionLabel(dominantEmoji, t),
            note,
            total,
        };
    }, [history, t]);



    // "On This Day" — pick up to 3 user messages from the same month/day in prior years
    const onThisDay = React.useMemo(() => {
        const now = new Date();
        const todayMonth = now.getMonth();
        const todayDate = now.getDate();
        const thisYear = now.getFullYear();

        return history
            .filter((h: HistoryRecord) => {
                if (h.from !== "user" || !h.timestamp) return false;
                const d = new Date(h.timestamp);
                return (
                    d.getMonth() === todayMonth &&
                    d.getDate() === todayDate &&
                    d.getFullYear() < thisYear
                );
            })
            .sort((a: HistoryRecord, b: HistoryRecord) => (b.timestamp ?? 0) - (a.timestamp ?? 0))
            .slice(0, 3);
    }, [history]);

    const unsyncedCount = React.useMemo(
        () => history.filter((h: HistoryRecord) => !h.isSynced).length,
        [history]
    );

    const topChip = React.useMemo(() => {
        // #94: backup off (the default) is a choice — never show it as an error
        if (!canCloudSync) {
            return {
                label: t.chipBackupOff,
                variant: "neutral" as const,
                iconName: "phone-portrait-outline",
            };
        }

        if (!effectiveLastSyncAt) {
            return {
                label: t.chipNotYetSaved,
                variant: "neutral" as const,
                iconName: "cloud-outline",
            };
        }

        const lower = (lastSyncStatus || "").toLowerCase();

        if (hasSyncError) {
            return {
                label: t.chipConnectionIssue,
                variant: "danger" as const,
                iconName: "warning-outline",
            };
        }

        if (
            lower.includes("pushed") ||
            lower.includes("merged") ||
            lower.includes("synced")
        ) {
            return {
                label: t.chipSynced,
                variant: "primary" as const,
                icon: "✓",
            };
        }

        return {
            label: t.chipChecked,
            variant: "neutral" as const,
            iconName: "cloud-outline",
        };
    }, [effectiveLastSyncAt, lastSyncStatus, hasSyncError, canCloudSync, t]);

    const showBackupOffAlert = React.useCallback(() => {
        appAlert(
            t.backupOffTitle,
            accessToken
                ? t.backupOffSignedIn
                : t.backupOffSignedOut,
            [{ text: t.ok }]
        );
    }, [accessToken, t]);

    const handleLoadRemote = React.useCallback(async () => {
        // debug button is already gated, but keep this safe if called elsewhere
        if (!DEBUG_UI_ENABLED) return;

        // ✅ Soft gate
        if (!canCloudSync) {
            showBackupOffAlert();
            return;
        }

        if (isLoadingRemote) return;
        setIsLoadingRemote(true);

        try {
            const remote = await fetchRemoteHistory();

            if (!Array.isArray(remote)) {
                appAlert("Remote fetch", "Unexpected response format.");
                return;
            }

            // This returns accurate added counts in the current checkpoint.
            const result = mergeRemoteHistory(remote);

            if (result.normalized === 0) {
                appAlert(
                    "Remote history",
                    remote.length === 0
                        ? "Backend returned 0 item(s) so far."
                        : "No valid items found on the backend yet."
                );
                return;
            }

            if (result.added === 0) {
                appAlert(
                    "Remote history",
                    `No new items. Local history already contains all ${result.normalized} remote item(s).`
                );
            } else {
                appAlert(
                    "Remote history",
                    `Merged ${result.added} new item(s) into local history.`
                );
            }
        } catch (error) {
            console.warn("handleLoadRemote error:", error);
            appAlert(
                "Remote history error",
                "Could not load remote history right now. Please try again later."
            );
        } finally {
            if (mountedRef.current) setIsLoadingRemote(false);
        }
    }, [isLoadingRemote, mergeRemoteHistory, canCloudSync, showBackupOffAlert]);

    const handleRetrySync = React.useCallback(async () => {
        // ✅ Soft gate
        if (!canCloudSync) {
            showBackupOffAlert();
            return;
        }

        if (isSyncing) return;

        try {
            // Prefer deduped trigger if available; fall back to existing function.
            const syncFn =
                typeof syncNow === "function"
                    ? syncNow
                    : typeof runSync === "function"
                        ? runSync
                        : pushHistoryToRemote;

            const result = await syncFn({ reason: "HistoryScreen: manual sync" });

            if (result.ok) {
                const pushedCount =
                    typeof result.pushed === "number" ? result.pushed : 0;
                appAlert(
                    t.backupCompleteTitle,
                    pushedCount > 0
                        ? fmt(t.backupPushed, { n: pushedCount })
                        : t.backupNothing
                );
            } else {
                appAlert(
                    t.connectionIssueTitle,
                    result.errorMessage ||
                    t.connectionIssueBody
                );
            }
        } catch (error) {
            console.warn("handleRetryConnection issue:", error);
            appAlert(
                t.connectionIssueTitle,
                t.connectionIssueBody
            );
        }
    }, [
        isSyncing,
        pushHistoryToRemote,
        runSync,
        syncNow,
        canCloudSync,
        showBackupOffAlert,
        t,
    ]);

    const handleGoToChat = React.useCallback(() => {
        // keep behavior safe across any route name differences
        try {
            navigation.navigate("Chat");
            return;
        } catch { }
        try {
            navigation.navigate("ChatScreen");
            return;
        } catch { }
    }, [navigation]);

    // Phase 2.4: hide assistant replies by default (toggleable + persisted)
    const showAssistantReplies = showAssistantRepliesInHistory;
    const setShowAssistantReplies = setShowAssistantRepliesInHistory;

    const [showSearch, setShowSearch] = React.useState(false);
    const [searchQuery, setSearchQuery] = React.useState("");
    const [debouncedSearch, setDebouncedSearch] = React.useState("");
    const searchInputRef = React.useRef<import("react-native").TextInputInstance>(null);

    React.useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(searchQuery), 300);
        return () => clearTimeout(t);
    }, [searchQuery]);

    // View mode: list (default) or timeline
    const [viewMode, setViewMode] = React.useState<"list" | "timeline">("list");

    // Emotion filter
    const EMOTION_FILTER_OPTIONS = [
        { emoji: "all", label: t.filterAll },
        { emoji: "💙", label: t.filterSad },
        { emoji: "💛", label: t.filterStressed },
        { emoji: "❤️", label: t.filterAngry },
        { emoji: "🟣", label: t.filterConfused },
        { emoji: "💚", label: t.filterHopeful },
        { emoji: "💜", label: t.filterHappy },
        { emoji: "⚪️", label: t.filterNeutral },
    ];
    const [selectedEmotionFilter, setSelectedEmotionFilter] = React.useState<string>("all");

    // Conflict resolution state
    const [showConflictModal, setShowConflictModal] = React.useState(false);
    const [dismissedPairs, setDismissedPairs] = React.useState<Set<string>>(new Set());

    const activeDuplicates: Array<[HistoryRecord, HistoryRecord]> = React.useMemo(() => {
        if (!Array.isArray(potentialDuplicates)) return [];
        return (potentialDuplicates as Array<[HistoryRecord, HistoryRecord]>).filter(([a, b]) => {
            const key = [a.id, b.id].sort().join("|");
            return !dismissedPairs.has(key);
        });
    }, [potentialDuplicates, dismissedPairs]);

    const dismissPair = (a: HistoryRecord, b: HistoryRecord) => {
        const key = [a.id, b.id].sort().join("|");
        setDismissedPairs((prev) => new Set([...prev, key]));
    };

    const sortedHistory = React.useMemo(
        () => [...history].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0)),
        [history]
    );

    // List-only filter (does NOT affect stored history; just controls what is shown)
    const visibleHistory = React.useMemo(() => {
        if (showAssistantReplies) return sortedHistory;
        return sortedHistory.filter((h: HistoryRecord) => h.from === "user");
    }, [sortedHistory, showAssistantReplies]);

    const [searchMode, setSearchMode] = React.useState<"fuzzy" | "exact">("fuzzy");
    React.useEffect(() => {
        AsyncStorage.getItem("imotara.search.mode.v1").then((v) => setSearchMode(v === "exact" ? "exact" : "fuzzy")).catch(() => {});
    }, []);

    const searchFilteredHistory = React.useMemo(() => {
        const q = showSearch ? debouncedSearch.trim().toLowerCase() : "";
        if (!q) return visibleHistory;
        return visibleHistory.filter((h) => {
            const text = h.text?.toLowerCase() ?? "";
            if (searchMode === "exact") return text.includes(q);
            return q.split(/\s+/).every((word) => text.includes(word));
        });
    }, [visibleHistory, showSearch, debouncedSearch, searchMode]);

    const emotionFilteredHistory = React.useMemo(() => {
        if (selectedEmotionFilter === "all") return searchFilteredHistory;
        return searchFilteredHistory.filter(
            (h) => getMoodEmojiForText(h.text ?? "") === selectedEmotionFilter
        );
    }, [searchFilteredHistory, selectedEmotionFilter]);

    const groupedHistory = React.useMemo(() => {
        const groups: { label: string; items: HistoryRecord[] }[] = [];

        let currentLabel: string | null = null;
        let currentItems: HistoryRecord[] = [];

        emotionFilteredHistory.forEach((item) => {
            const label = formatDateLabel(item.timestamp, t, lang);

            if (label !== currentLabel) {
                if (currentItems.length > 0 && currentLabel) {
                    groups.push({ label: currentLabel, items: currentItems });
                }
                currentLabel = label;
                currentItems = [item];
            } else {
                currentItems.push(item);
            }
        });

        if (currentItems.length > 0 && currentLabel) {
            groups.push({ label: currentLabel, items: currentItems });
        }

        return groups;
    }, [emotionFilteredHistory, t, lang]);

    // Flat list data — list-header (stats/controls) + date headers + message items
    type FlatItem =
        | { kind: "list-header" }
        | { kind: "timeline" }
        | { kind: "header"; label: string }
        | { kind: "msg"; item: HistoryRecord; siblings: HistoryRecord[]; idx: number };

    const flatItems = React.useMemo<FlatItem[]>(() => {
        const result: FlatItem[] = [{ kind: "list-header" }];
        // In Conversations tab, list-header renders the thread list — no message rows needed
        if (historyTab === "conversations") return result;
        if (viewMode === "timeline") {
            result.push({ kind: "timeline" });
            return result;
        }
        let msgCount = 0;
        const limit = page * PAGE_SIZE;
        for (const group of groupedHistory) {
            if (msgCount >= limit) break;
            result.push({ kind: "header", label: group.label });
            group.items.forEach((item, idx) => {
                if (msgCount < limit) {
                    result.push({ kind: "msg", item, siblings: group.items, idx });
                    msgCount++;
                }
            });
        }
        return result;
    }, [groupedHistory, viewMode, historyTab, page]);

    const retryLabel = isSyncing
        ? t.retrySyncing
        : !canCloudSync
            ? t.retryBackupOff
            : !hasUnsyncedChanges && !hasSyncError
                ? t.retryUpToDate
                : hasSyncError
                    ? t.retryTryAgain
                    : t.retryBackUpNow;

    const isEmpty = visibleHistory.length === 0;

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            {/* Sync status banner — hidden by default, shown only if showSyncBadge is enabled */}
            {showSyncBadge && (() => {
                const chipColor =
                    topChip.variant === "danger" ? "#f87171"
                    : topChip.variant === "primary" ? colors.primary
                    : colors.textSecondary;
                const bgColor =
                    topChip.variant === "danger" ? "rgba(248,113,113,0.10)"
                    : topChip.variant === "primary" ? `${colors.primary}18`
                    : colors.surfaceSoft;
                return (
                    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 7, borderBottomWidth: 0.5, borderBottomColor: colors.border, backgroundColor: bgColor }}>
                        {"icon" in topChip ? (
                            <Text style={{ fontSize: 12, marginRight: 6, color: chipColor }}>{topChip.icon}</Text>
                        ) : (
                            <Ionicons name={(topChip.iconName ?? "cloud-outline") as any} size={13} color={chipColor} style={{ marginRight: 6 }} />
                        )}
                        <Text style={{ fontSize: 11, color: chipColor }}>{topChip.label}</Text>
                        {unsyncedCount > 0 && (
                            <Text style={{ fontSize: 11, color: colors.warning, marginLeft: 8 }}>
                                {fmt(unsyncedCount !== 1 ? t.bannerUnsynced : t.bannerUnsyncedOne, { n: unsyncedCount })}
                            </Text>
                        )}
                    </View>
                );
            })()}
            {/* Emotion filter chips pinned above the list — always visible when scrolling */}
            {historyTab === "messages" && viewMode === "list" && (
                <View style={{ backgroundColor: colors.background, paddingHorizontal: 16, paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                        {(() => {
                            const isAllActive = selectedEmotionFilter === "all";
                            return (
                                <TouchableOpacity
                                    onPress={() => setSelectedEmotionFilter("all")}
                                    style={{
                                        flexDirection: "row", alignItems: "center", gap: 4,
                                        borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5,
                                        borderWidth: 1,
                                        borderColor: isAllActive ? "rgba(56,189,248,0.6)" : colors.border,
                                        backgroundColor: isAllActive ? "rgba(56,189,248,0.15)" : "rgba(148,163,184,0.08)",
                                    }}
                                >
                                    <Text style={{ fontSize: 11, color: isAllActive ? "#38bdf8" : colors.textSecondary, fontWeight: isAllActive ? "600" : "400" }}>
                                        {t.filterAll}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })()}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 8 }}>
                            {EMOTION_FILTER_OPTIONS.slice(1).map((opt) => {
                                const isActive = selectedEmotionFilter === opt.emoji;
                                return (
                                    <TouchableOpacity
                                        key={opt.emoji}
                                        onPress={() => setSelectedEmotionFilter(isActive ? "all" : opt.emoji)}
                                        style={{
                                            flexDirection: "row", alignItems: "center", gap: 4,
                                            borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5,
                                            borderWidth: 1,
                                            borderColor: isActive ? "rgba(56,189,248,0.6)" : colors.border,
                                            backgroundColor: isActive ? "rgba(56,189,248,0.15)" : "rgba(148,163,184,0.08)",
                                        }}
                                    >
                                        <Text style={{ fontSize: 12 }}>{opt.emoji}</Text>
                                        <Text style={{ fontSize: 11, color: isActive ? "#38bdf8" : colors.textSecondary, fontWeight: isActive ? "600" : "400" }}>
                                            {opt.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                </View>
            )}
            <FlatList
                ref={scrollRef}
                data={flatItems}
                keyExtractor={(fi) =>
                    fi.kind === "list-header" ? "__list-header__"
                    : fi.kind === "header"    ? `hdr-${fi.label}`
                    : fi.kind === "timeline"  ? "__timeline__"
                    : fi.item.id
                }
                contentContainerStyle={{
                    paddingHorizontal: 16,
                    paddingTop: 16,
                    paddingBottom: 80,
                }}
                onScroll={(e) => {
                    const { contentOffset, contentSize, layoutMeasurement } =
                        e.nativeEvent;
                    const distanceFromBottom =
                        contentSize.height -
                        (contentOffset.y + layoutMeasurement.height);
                    const nextShowLatest = distanceFromBottom > 120;
                    const nextShowTop = contentOffset.y > 80;
                    if (nextShowLatest !== showLatestRef.current) {
                        showLatestRef.current = nextShowLatest;
                        setShowScrollToLatest(nextShowLatest);
                    }
                    if (nextShowTop !== showTopRef.current) {
                        showTopRef.current = nextShowTop;
                        setShowScrollToTop(nextShowTop);
                    }
                }}
                scrollEventThrottle={50}
                removeClippedSubviews
                maxToRenderPerBatch={12}
                windowSize={7}
                initialNumToRender={20}
                onEndReached={() => setPage((p) => p + 1)}
                onEndReachedThreshold={0.3}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={handleRefresh}
                        tintColor={colors.primary}
                        colors={[colors.primary]}
                    />
                }
                ListEmptyComponent={isEmpty ? (
                    <View style={{ alignItems: "center", paddingTop: 40 }}>
                        <View style={{ marginBottom: 16 }}>
                            <Ionicons name="chatbubble-ellipses-outline" size={36} color={colors.textSecondary} />
                        </View>
                        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary, textAlign: "center", marginBottom: 8 }}>
                            {t.emptyTitle}
                        </Text>
                        <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center" }}>
                            {t.emptyBody}
                        </Text>
                    </View>
                ) : undefined}
                renderItem={({ item: fi }) => {
                    if (fi.kind === "list-header") {
                        return (
                            <View style={{ marginBottom: 8 }}>
                                <Text style={{ fontSize: 22, fontWeight: "700", marginBottom: 4, color: colors.textPrimary }}>
                                    {t.title}
                                </Text>

                                {/* Tab toggle: Conversations | Emotion History */}
                                <View style={{ flexDirection: "row", gap: 8, marginBottom: 12, marginTop: 4 }}>
                                    {(["conversations", "messages"] as const).map((tab) => (
                                        <TouchableOpacity
                                            key={tab}
                                            onPress={() => setHistoryTab(tab)}
                                            style={{
                                                flexDirection: "row", alignItems: "center", gap: 4,
                                                borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7,
                                                borderWidth: 1,
                                                borderColor: historyTab === tab ? "rgba(99,102,241,0.6)" : colors.border,
                                                backgroundColor: historyTab === tab ? "rgba(99,102,241,0.18)" : "rgba(148,163,184,0.08)",
                                            }}
                                        >
                                            <Ionicons
                                                name={tab === "conversations" ? "chatbubbles-outline" : "time-outline"}
                                                size={13}
                                                color={historyTab === tab ? "#818cf8" : colors.textSecondary}
                                            />
                                            <Text style={{ fontSize: 12, color: historyTab === tab ? "#818cf8" : colors.textSecondary, fontWeight: historyTab === tab ? "600" : "400" }}>
                                                {tab === "conversations" ? t.tabConversations : t.tabEmotionHistory}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                {/* Thread list — shown when Conversations tab is active */}
                                {historyTab === "conversations" && (() => {
                                    const threadList: any[] = Array.isArray(threads) ? threads : [];
                                    return (
                                        <View>
                                            {/* New conversation button */}
                                            <TouchableOpacity
                                                onPress={() => { startNewThread(); navigation.navigate("Chat"); }}
                                                style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, borderWidth: 1, borderColor: "rgba(99,102,241,0.4)", backgroundColor: "rgba(99,102,241,0.10)", padding: 12, marginBottom: 12 }}
                                            >
                                                <Ionicons name="add-circle-outline" size={20} color={colors.indigo} />
                                                <Text style={{ fontSize: 14, fontWeight: "600", color: colors.indigo }}>{t.newConversation}</Text>
                                            </TouchableOpacity>

                                            {threadList.length === 0 && (
                                                <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center", paddingVertical: 16, fontStyle: "italic" }}>{t.noThreads}</Text>
                                            )}

                                            {[...threadList].reverse().map((thread: any) => {
                                                const threadMessages = history.filter((h: any) => (h.threadId ?? "default") === thread.id);
                                                const lastMsg = [...threadMessages].sort((a: any, b: any) => (b.timestamp ?? 0) - (a.timestamp ?? 0))[0];
                                                const isActive = thread.id === activeThreadId;
                                                const isRenaming = renamingThreadId === thread.id;

                                                return (
                                                    <TouchableOpacity
                                                        key={thread.id}
                                                        onPress={() => { setActiveThreadId(thread.id); navigation.navigate("Chat"); }}
                                                        style={{
                                                            borderRadius: 14, borderWidth: 1,
                                                            borderColor: isActive ? "rgba(99,102,241,0.5)" : colors.border,
                                                            backgroundColor: isActive ? "rgba(99,102,241,0.10)" : colors.surface,
                                                            padding: 12, marginBottom: 8,
                                                        }}
                                                    >
                                                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                                            <Ionicons name="chatbubble-ellipses-outline" size={16} color={isActive ? "#818cf8" : colors.textSecondary} />
                                                            {isRenaming ? (
                                                                <TextInput
                                                                    value={renameText}
                                                                    onChangeText={setRenameText}
                                                                    autoFocus
                                                                    style={{ flex: 1, fontSize: 14, color: colors.textPrimary, borderBottomWidth: 1, borderBottomColor: "#818cf8", paddingVertical: 2 }}
                                                                    onBlur={() => { if (renameText.trim()) renameThread(thread.id, renameText); setRenamingThreadId(null); }}
                                                                    onSubmitEditing={() => { if (renameText.trim()) renameThread(thread.id, renameText); setRenamingThreadId(null); }}
                                                                    returnKeyType="done"
                                                                />
                                                            ) : (
                                                                <Text style={{ flex: 1, fontSize: 14, fontWeight: isActive ? "700" : "500", color: colors.textPrimary }} numberOfLines={1}>
                                                                    {thread.title}
                                                                </Text>
                                                            )}
                                                            {isActive && (
                                                                <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: "rgba(99,102,241,0.25)" }}>
                                                                    <Text style={{ fontSize: 10, color: colors.indigo, fontWeight: "600" }}>{t.threadActive}</Text>
                                                                </View>
                                                            )}
                                                        </View>
                                                        {lastMsg && (
                                                            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4, marginLeft: 24 }} numberOfLines={1}>
                                                                {fmt(lastMsg.from === "user" ? t.lastFromYou : t.lastFromImotara, { text: lastMsg.text })}
                                                            </Text>
                                                        )}
                                                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6, marginLeft: 24 }}>
                                                            <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                                                {fmt(threadMessages.length !== 1 ? t.threadMeta : t.threadMetaOne, { n: threadMessages.length, when: lastMsg ? localeString(lastMsg.timestamp, lang, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : localeDateString(thread.createdAt, lang, { month: "short", day: "numeric" }) })}
                                                            </Text>
                                                            <View style={{ flexDirection: "row", gap: 8 }}>
                                                                <TouchableOpacity onPress={() => { setRenamingThreadId(thread.id); setRenameText(thread.title); }}>
                                                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{t.rename}</Text>
                                                                </TouchableOpacity>
                                                                {thread.id !== "default" && (
                                                                    <TouchableOpacity onPress={() => {
                                                                        appAlert(t.deleteConvTitle, t.deleteConvBody, [
                                                                            { text: t.cancel, style: "cancel" },
                                                                            { text: t.delete, style: "destructive", onPress: () => deleteThread(thread.id) },
                                                                        ]);
                                                                    }}>
                                                                        <Text style={{ fontSize: 11, color: colors.danger }}>{t.delete}</Text>
                                                                    </TouchableOpacity>
                                                                )}
                                                            </View>
                                                        </View>
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    );
                                })()}

                                {historyTab === "messages" && (
                                    <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 6 }}>
                                        {t.messagesIntro}
                                    </Text>
                                )}
                                <View style={{ marginTop: 4, marginBottom: 6 }}>
                                    <AppChip label={topChip.label} variant={topChip.variant} icon={(topChip as any).icon} iconName={(topChip as any).iconName} animate />
                                </View>
                                {moodSummary ? (
                                    <View style={{ marginBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12 }}>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>{t.moodSummaryTitle}</Text>
                                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 3 }}>
                                            <Ionicons name={moodSummary.iconName as any} size={14} color={colors.textPrimary} />
                                            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.textPrimary }}>{moodSummary.label}</Text>
                                        </View>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 16 }}>{fmt(t.moodSummaryNote, { note: moodSummary.note, n: moodSummary.total })}</Text>
                                    </View>
                                ) : (
                                    <View style={{ marginBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12 }}>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>{t.moodSummaryTitle}</Text>
                                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 3 }}>
                                            <Ionicons name="remove-circle-outline" size={14} color={colors.textSecondary} />
                                            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.textPrimary }}>{t.moodSummaryEmpty}</Text>
                                        </View>
                                        <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 16 }}>{t.moodSummaryEmptyBody}</Text>
                                    </View>
                                )}
                                {/* G-W3: Emotion trends link — opens TrendsScreen radar/chart */}
                                <TouchableOpacity
                                    onPress={() => navigation.navigate("Trends")}
                                    style={{ marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: "rgba(99,102,241,0.25)", backgroundColor: "rgba(99,102,241,0.06)", padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
                                >
                                    <View>
                                        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textPrimary }}>{t.trendsTitle}</Text>
                                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{t.trendsSub}</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={16} color="rgba(165,180,252,0.7)" />
                                </TouchableOpacity>
                                {otdShow && onThisDay.length > 0 && (
                                    <View style={{ marginBottom: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12 }}>
                                        <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textSecondary, marginBottom: 6 }}>{t.onThisDay}</Text>
                                        {onThisDay.map((item: HistoryRecord) => {
                                            const d = new Date(item.timestamp ?? 0);
                                            const year = d.getFullYear();
                                            const preview = (item.text ?? "").slice(0, 100);
                                            return (
                                                <View key={item.id} style={{ marginBottom: 6, paddingLeft: 8, borderLeftWidth: 2, borderLeftColor: "rgba(99,102,241,0.4)" }}>
                                                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 2 }}>{year}</Text>
                                                    <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 18 }} numberOfLines={3}>{preview}</Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                )}
                                {activeDuplicates.length > 0 && (
                                    <TouchableOpacity
                                        onPress={() => setShowConflictModal(true)}
                                        style={{ marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: "rgba(251,191,36,0.5)", backgroundColor: "rgba(251,191,36,0.10)", padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }}
                                    >
                                        <Text style={{ fontSize: 18 }}>⚠</Text>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textPrimary }}>
                                                {fmt(activeDuplicates.length !== 1 ? t.duplicatesFound : t.duplicatesFoundOne, { n: activeDuplicates.length })}
                                            </Text>
                                            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                                                {t.duplicatesTap}
                                            </Text>
                                        </View>
                                        <Text style={{ fontSize: 12, color: colors.warning, fontWeight: "600" }}>{t.duplicatesReview}</Text>
                                    </TouchableOpacity>
                                )}
                                {formattedLastSync && (
                                    <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>{fmt(t.lastSync, { when: formattedLastSync })}</Text>
                                )}
                                {(unsyncedCount > 0 || hasUnsyncedChanges) && (
                                    <View style={{ marginBottom: 8 }}>
                                        {/* #267 B: with cloud backup OFF nothing is ever saved to the cloud, so a
                                            countdown ("Will save in ~8s") and an "unsynced" count were untrue. */}
                                        {!cloudBackupOn ? (
                                            <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                                {t.backupOffNote}
                                            </Text>
                                        ) : (<>
                                        <Text style={{ fontSize: 11, color: hasSyncError ? "#fecaca" : colors.textSecondary, fontWeight: hasSyncError ? "600" : "400" }}>
                                            {fmt(t.unsyncedCount, { n: unsyncedCount })}
                                        </Text>
                                        <Text style={{ marginTop: 2, fontSize: 11, color: hasSyncError ? "#fecaca" : colors.textSecondary }}>
                                            {hasSyncError
                                                ? t.syncErrorNote
                                                : autoSyncDelaySeconds > 0
                                                    ? fmt(t.willSaveIn, { n: autoSyncDelaySeconds })
                                                    : t.tapToBackUp}
                                        </Text>
                                        </>)}
                                        {cloudBackupOn && <AppButton title={retryLabel} onPress={handleRetrySync}
                                            disabled={isSyncing || !canCloudSync || (!hasUnsyncedChanges && !hasSyncError)}
                                            variant="primary" size="sm"
                                            style={{ alignSelf: "flex-start", marginTop: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, opacity: isSyncing || !canCloudSync ? 0.7 : 1 }}
                                            textStyle={{ fontSize: 11, fontWeight: "600", color: colors.textPrimary }}
                                        />}
                                        <TouchableOpacity onPress={() => setShowAssistantReplies(!showAssistantReplies)}
                                            style={{ marginTop: 10, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", backgroundColor: showAssistantReplies ? "rgba(56,189,248,0.14)" : "rgba(148,163,184,0.10)" }}>
                                            <Text style={{ fontSize: 12, color: colors.textPrimary }}>{showAssistantReplies ? t.hideReplies : t.showReplies}</Text>
                                        </TouchableOpacity>
                                        {!canCloudSync && (
                                            <Text style={{ marginTop: 6, fontSize: 11, color: colors.textSecondary }}>
                                                {t.backupOffSettings}
                                            </Text>
                                        )}
                                    </View>
                                )}
                                {/* View mode toggle + filters — only shown in Emotion History tab */}
                                {historyTab === "messages" && <>
                                <View style={{ flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 4 }}>
                                    {(["list", "timeline"] as const).map((mode) => (
                                        <TouchableOpacity
                                            key={mode}
                                            onPress={() => setViewMode(mode)}
                                            style={{
                                                flexDirection: "row", alignItems: "center", gap: 4,
                                                borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7,
                                                borderWidth: 1,
                                                borderColor: viewMode === mode ? "rgba(99,102,241,0.6)" : colors.border,
                                                backgroundColor: viewMode === mode ? "rgba(99,102,241,0.18)" : "rgba(148,163,184,0.08)",
                                            }}
                                        >
                                            <Ionicons
                                                name={mode === "list" ? "list-outline" : "git-commit-outline"}
                                                size={13}
                                                color={viewMode === mode ? "#818cf8" : colors.textSecondary}
                                            />
                                            <Text style={{ fontSize: 12, color: viewMode === mode ? "#818cf8" : colors.textSecondary, fontWeight: viewMode === mode ? "600" : "400" }}>
                                                {mode === "list" ? t.viewList : t.viewTimeline}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginTop: 8, gap: 8 }}>
                                    <TouchableOpacity
                                        onPress={() => {
                                            const next = !showSearch;
                                            setShowSearch(next);
                                            if (!next) setSearchQuery("");
                                            else setTimeout(() => searchInputRef.current?.focus(), 120);
                                        }}
                                        style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", backgroundColor: showSearch ? "rgba(99,102,241,0.18)" : "rgba(148,163,184,0.10)" }}>
                                        <Text style={{ fontSize: 12, color: colors.textPrimary }}>{showSearch ? t.searchClose : t.searchOpen}</Text>
                                    </TouchableOpacity>
                                    {showSearch && searchQuery.trim().length > 0 && (
                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                                            {searchFilteredHistory.length > 0 ? fmt(t.searchResults, { n: searchFilteredHistory.length }) : t.searchNoResults}
                                        </Text>
                                    )}
                                    <TouchableOpacity
                                        onPress={handleExportJSON}
                                        style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)", backgroundColor: "rgba(148,163,184,0.10)" }}>
                                        <Text style={{ fontSize: 12, color: colors.textPrimary }}>{t.exportJson}</Text>
                                    </TouchableOpacity>
                                </View>
                                {showSearch && (
                                    <TextInput
                                        ref={searchInputRef}
                                        value={searchQuery}
                                        onChangeText={setSearchQuery}
                                        placeholder={t.searchPlaceholder}
                                        placeholderTextColor={colors.textSecondary}
                                        style={{
                                            marginTop: 8,
                                            borderRadius: 12,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            backgroundColor: colors.surface,
                                            color: colors.textPrimary,
                                            paddingHorizontal: 12,
                                            paddingVertical: 8,
                                            fontSize: 14,
                                        }}
                                        returnKeyType="search"
                                        clearButtonMode="while-editing"
                                    />
                                )}
                                </>}
                                {DEBUG_UI_ENABLED && historyTab === "messages" && (
                                    <AppButton title={isLoadingRemote ? "Loading remote…" : !canCloudSync ? "Load Remote (backup off)" : "Load Remote History"}
                                        onPress={handleLoadRemote} disabled={isLoadingRemote || !canCloudSync} variant="success" size="sm"
                                        style={{ alignSelf: "flex-start", marginBottom: 16, opacity: isLoadingRemote || !canCloudSync ? 0.7 : 1 }}
                                    />
                                )}
                                {/* Mindset Analysis Capsules */}
                                {(mindsetPrefs.today || mindsetPrefs.week7 || mindsetPrefs.days30 || mindsetPrefs.allTime) && (
                                    <View style={{ marginTop: 12, marginBottom: 4 }}>
                                        <Text style={{ fontSize: 10, fontWeight: "600", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
                                            {t.mindsetTitle}
                                        </Text>
                                        {([
                                            { key: "today",   label: t.mindsetToday,   icon: "🌅" },
                                            { key: "week7",   label: t.mindsetWeek7,   icon: "📅" },
                                            { key: "days30",  label: t.mindsetDays30,  icon: "🗓️" },
                                            { key: "allTime", label: t.mindsetAllTime, icon: "✦" },
                                        ] as { key: keyof MindsetPrefs; label: string; icon: string }[])
                                            .filter(({ key }) => mindsetPrefs[key] && !mindsetDismissedSession.has(key))
                                            .map(({ key, label, icon }) => {
                                                const analysis = mindsetAnalyses[key];
                                                const isExpanded = expandedCapsules[key] ?? false;
                                                const dominantEmoji = analysis ? (MINDSET_EMOTION_ICON[analysis.dominant] ?? "💭") : null;
                                                return (
                                                    <View key={key} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 8, overflow: "hidden" }}>
                                                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                        <TouchableOpacity
                                                            activeOpacity={0.8}
                                                            onPress={() => handleCapsuleToggle(key)}
                                                            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 14, paddingVertical: 12, flex: 1 }}
                                                        >
                                                            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
                                                                <Text style={{ fontSize: 18 }}>{icon}</Text>
                                                                <View style={{ flex: 1 }}>
                                                                    <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textPrimary }}>{label}</Text>
                                                                    {analysis ? (
                                                                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }} numberOfLines={1}>
                                                                            {fmt(analysis.total !== 1 ? t.mindsetLine : t.mindsetLineOne, { emoji: dominantEmoji ?? "", emotion: emotionName(analysis.dominant, t), n: analysis.total, intensity: intensityName(analysis.intensityLabel, t) })}
                                                                        </Text>
                                                                    ) : (
                                                                        <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>{t.mindsetNone}</Text>
                                                                    )}
                                                                </View>
                                                            </View>
                                                            <Text style={{ fontSize: 14, color: colors.textSecondary, marginRight: 6, transform: [{ rotate: isExpanded ? "180deg" : "0deg" }] }}>▾</Text>
                                                        </TouchableOpacity>
                                                        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t.mindsetMoreOptions}
                                                            onPress={() => appAlert(label, t.mindsetAsk, [
                                                                { text: t.dismissForever, style: "destructive", onPress: async () => {
                                                                    const next = { ...mindsetPrefs, [key]: false };
                                                                    setMindsetPrefs(next);
                                                                    await AsyncStorage.setItem(MINDSET_PREFS_KEY, JSON.stringify(next)).catch(() => {});
                                                                }},
                                                                { text: t.dismissForNow, onPress: () => {
                                                                    setMindsetDismissedSession(prev => new Set([...prev, key]));
                                                                }},
                                                                { text: t.cancel, style: "cancel" },
                                                            ])}
                                                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                            style={{ paddingLeft: 6, paddingRight: 14, paddingVertical: 12 }}
                                                        >
                                                            <Ionicons name="ellipsis-vertical" size={16} color={colors.textPrimary} style={{ opacity: 0.55 }} />
                                                        </TouchableOpacity>
                                                        </View>

                                                        {isExpanded && analysis && (
                                                            <View style={{ borderTopWidth: 0.5, borderTopColor: colors.border, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 12 }}>
                                                                {/* Dominant */}
                                                                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 }}>
                                                                    <Text style={{ fontSize: 28 }}>{dominantEmoji}</Text>
                                                                    <View>
                                                                        <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary, textTransform: "capitalize" }}>{fmt(t.mindsetMostly, { emotion: emotionName(analysis.dominant, t) })}</Text>
                                                                        <Text style={{ fontSize: 11, color: colors.textSecondary }}>{t.mindsetDominant}</Text>
                                                                    </View>
                                                                </View>
                                                                {/* Breakdown bars */}
                                                                <View style={{ gap: 8, marginBottom: 12 }}>
                                                                    {analysis.breakdown.map(([emotion, count]) => {
                                                                        const pct = analysis.total > 0 ? Math.round((count / analysis.total) * 100) : 0;
                                                                        const emojiIcon = MINDSET_EMOTION_ICON[emotion] ?? "💭";
                                                                        return (
                                                                            <View key={emotion} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                                                                                <Text style={{ fontSize: 11, color: colors.textSecondary, width: 80, textTransform: "capitalize" }} numberOfLines={1}>{emojiIcon} {emotionName(emotion, t)}</Text>
                                                                                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(148,163,184,0.15)", overflow: "hidden" }}>
                                                                                    <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: "rgba(124,58,237,0.6)" }} />
                                                                                </View>
                                                                                <Text style={{ fontSize: 11, color: colors.textSecondary, width: 20, textAlign: "right" }}>{count}</Text>
                                                                            </View>
                                                                        );
                                                                    })}
                                                                </View>
                                                                {/* Footer */}
                                                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, borderTopWidth: 0.5, borderTopColor: colors.border, paddingTop: 10 }}>
                                                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{fmt(analysis.total !== 1 ? t.mindsetAnalysed : t.mindsetAnalysedOne, { n: analysis.total })}</Text>
                                                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>·</Text>
                                                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{fmt(t.mindsetAvg, { level: intensityName(analysis.intensityLabel, t) })}</Text>
                                                                </View>
                                                                {/* Psychological Insight */}
                                                                {(() => {
                                                                    const insight = capsuleInsights[key];
                                                                    if (insight === "loading") return (
                                                                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 0.5, borderTopColor: colors.border, paddingTop: 10, marginTop: 4 }}>
                                                                            <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: "rgba(124,58,237,0.6)", borderTopColor: "rgba(124,58,237,0.2)" }} />
                                                                            <Text style={{ fontSize: 11, color: colors.textSecondary }}>{t.insightLoading}</Text>
                                                                        </View>
                                                                    );
                                                                    if (insight === "error") return (
                                                                        <Text style={{ fontSize: 11, color: colors.textSecondary, borderTopWidth: 0.5, borderTopColor: colors.border, paddingTop: 10, marginTop: 4 }}>{t.insightError}</Text>
                                                                    );
                                                                    if (insight && (insight.analysis || insight.advice)) return (
                                                                        <View style={{ borderTopWidth: 0.5, borderTopColor: colors.border, paddingTop: 12, marginTop: 4, gap: 8 }}>
                                                                            <Text style={{ fontSize: 10, fontWeight: "600", color: colors.accent, textTransform: "uppercase", letterSpacing: 1 }}>{t.insightTitle}</Text>
                                                                            {!!insight.analysis && (
                                                                                <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 19 }}>{insight.analysis}</Text>
                                                                            )}
                                                                            {!!insight.advice && (
                                                                                <View style={{ borderRadius: 12, backgroundColor: "rgba(124,58,237,0.1)", borderWidth: 0.5, borderColor: "rgba(167,139,250,0.25)", padding: 12, gap: 4 }}>
                                                                                    <Text style={{ fontSize: 10, fontWeight: "600", color: colors.accent, textTransform: "uppercase", letterSpacing: 1 }}>{t.insightGuidance}</Text>
                                                                                    <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 19 }}>{insight.advice}</Text>
                                                                                </View>
                                                                            )}
                                                                        </View>
                                                                    );
                                                                    return null;
                                                                })()}
                                                            </View>
                                                        )}
                                                    </View>
                                                );
                                            })}
                                    </View>
                                )}

                                {isEmpty && (
                                    <View style={{ marginTop: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, padding: 16 }}>
                                        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary, marginBottom: 6 }}>{t.storyTitle}</Text>
                                        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 18, marginBottom: 12 }}>
                                            {t.storyBody}
                                        </Text>
                                        <AppButton title={t.storyStart} onPress={handleGoToChat} variant="primary" style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 16 }} />
                                        <Text style={{ marginTop: 10, fontSize: 12, color: colors.textSecondary }}>{t.storyTip}</Text>
                                    </View>
                                )}
                            </View>
                        );
                    }

                    if (fi.kind === "timeline") {
                        // Group emotionFilteredHistory by date, newest first
                        const byDay = new Map<string, HistoryRecord[]>();
                        emotionFilteredHistory.forEach((h) => {
                            const d = new Date(h.timestamp ?? 0);
                            const key = d.toISOString().slice(0, 10);
                            const arr = byDay.get(key);
                            if (arr) arr.push(h); else byDay.set(key, [h]);
                        });
                        const days = Array.from(byDay.entries()).sort(([a], [b]) => b.localeCompare(a));

                        const EMOTION_COLOR: Record<string, string> = {
                            "💙": "rgba(96,165,250,0.85)",
                            "💛": "rgba(250,204,21,0.85)",
                            "❤️": "rgba(248,113,113,0.85)",
                            "🟣": "rgba(167,139,250,0.85)",
                            "💚": "rgba(74,222,128,0.85)",
                            "💜": "rgba(192,132,252,0.85)",
                            "⚪️": "rgba(148,163,184,0.6)",
                        };

                        if (days.length === 0) {
                            return (
                                <View style={{ paddingVertical: 24, alignItems: "center" }}>
                                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>{t.timelineEmpty}</Text>
                                </View>
                            );
                        }

                        return (
                            <View style={{ paddingTop: 8 }}>
                                {days.map(([dayKey, items]) => {
                                    const dayLabel = (() => {
                                        try { return localeDateString(new Date(dayKey), lang, { weekday: "short", month: "short", day: "numeric", year: "numeric" }); }
                                        catch { return dayKey; }
                                    })();
                                    const sortedItems = [...items].sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
                                    return (
                                        <View key={dayKey} style={{ marginBottom: 20 }}>
                                            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 8 }}>
                                                <View style={{ height: 1, flex: 1, backgroundColor: colors.border }} />
                                                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, letterSpacing: 0.5 }}>{dayLabel}</Text>
                                                <View style={{ height: 1, flex: 1, backgroundColor: colors.border }} />
                                            </View>
                                            <View style={{ paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: "rgba(99,102,241,0.25)" }}>
                                                {sortedItems.map((h) => {
                                                    const emoji = getMoodEmojiForText(h.text ?? "");
                                                    const dotColor = EMOTION_COLOR[emoji] ?? EMOTION_COLOR["⚪️"];
                                                    const timeStr = h.timestamp ? localeTimeString(h.timestamp, lang, { hour: "2-digit", minute: "2-digit" }) : "";
                                                    const isUser = h.from === "user";
                                                    if (!isUser) return null;
                                                    return (
                                                        <View key={h.id} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
                                                            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dotColor, marginTop: 4, flexShrink: 0 }} />
                                                            <View style={{ flex: 1, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: colors.surface, padding: 10 }}>
                                                                <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 18 }} numberOfLines={3}>{h.text}</Text>
                                                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 5 }}>
                                                                    <Text style={{ fontSize: 14 }}>{emoji}</Text>
                                                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{timeStr}</Text>
                                                                </View>
                                                            </View>
                                                        </View>
                                                    );
                                                })}
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                        );
                    }

                    if (fi.kind === "header") {
                        return (
                            <Text
                                style={{
                                    alignSelf: "center",
                                    marginBottom: 8,
                                    marginTop: 10,
                                    paddingHorizontal: 12,
                                    paddingVertical: 4,
                                    borderRadius: 999,
                                    fontSize: 12,
                                    color: colors.textSecondary,
                                    backgroundColor: colors.surfaceSoft,
                                }}
                            >
                                {fi.label}
                            </Text>
                        );
                    }

                    // fi.kind === "msg"
                    const { item, siblings, idx: index } = fi;
                    const isUser = item.from === "user";
                    const moodBaseText = getBaseTextForMood(siblings, index);

                    let emotionHeader: { iconName: string; label: string } | null = null;
                    if (!isUser) {
                        const emoji =
                            getMoodEmojiForHistoryItem(item) ??
                            getMoodEmojiForText(moodBaseText);
                        const label = getEmotionSectionLabel(emoji, t);
                        const hasPrevious = siblings
                            .slice(0, index)
                            .some((prev: HistoryRecord, prevIdx: number) => {
                                if (prev.from !== "bot") return false;
                                const prevEmoji =
                                    getMoodEmojiForHistoryItem(prev) ??
                                    getMoodEmojiForText(getBaseTextForMood(siblings, prevIdx));
                                return prevEmoji === emoji;
                            });
                        if (!hasPrevious) emotionHeader = { iconName: getMoodIconName(emoji), label };
                    }

                    let showSessionDivider = false;
                    if (index > 0) {
                        const prev = siblings[index - 1];
                        const gap = item.timestamp - (prev.timestamp ?? 0);
                        if (gap > SESSION_GAP_MS) showSessionDivider = true;
                    }

                    const bubbleBackground = isUser
                        ? USER_BUBBLE_BG
                        : getMoodTintForTextBackground(moodBaseText, colors);
                    const moodHaloColor = !isUser
                        ? getMoodHaloColor(moodBaseText)
                        : "transparent";
                    const itemHasSyncError = canCloudSync && !item.isSynced && !item.isPending;
                    const chipVariant = item.isSynced
                        ? ("primary" as const)
                        : itemHasSyncError
                            ? ("danger" as const)
                            : ("warning" as const);
                    const chipLabel = item.isSynced
                        ? t.chipSaved
                        : itemHasSyncError
                            ? t.chipItemIssue
                            : t.chipDeviceOnly;
                    const chipIconName = item.isSynced ? undefined : itemHasSyncError ? "warning-outline" : "phone-portrait-outline";
                    const chipIcon = item.isSynced ? "✓" : undefined;

                    return (
                        <SwipeableRow
                            key={item.id}
                            onDelete={() =>
                                appAlert(t.deleteMsgTitle, t.deleteMsgBody, [
                                    { text: t.cancel, style: "cancel" },
                                    { text: t.delete, style: "destructive", onPress: () => deleteFromHistory(item.id) },
                                ])
                            }
                        >
                        <View style={{ marginBottom: 10 }}>
                            {showSessionDivider && (
                                <View style={{ alignSelf: "center", marginVertical: 6, flexDirection: "row", alignItems: "center" }}>
                                    <View style={{ flex: 1, height: 1, backgroundColor: colors.border, opacity: 0.5, marginRight: 8 }} />
                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{t.newSession}</Text>
                                    <View style={{ flex: 1, height: 1, backgroundColor: colors.border, opacity: 0.5, marginLeft: 8 }} />
                                </View>
                            )}
                            {emotionHeader && (
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4, marginBottom: 2, alignSelf: "flex-start" }}>
                                    <Ionicons name={emotionHeader.iconName as any} size={13} color={colors.textSecondary} />
                                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{emotionHeader.label}</Text>
                                </View>
                            )}
                            <View style={{ alignSelf: isUser ? "flex-end" : "flex-start", maxWidth: "80%", padding: isUser ? 0 : 4, borderRadius: isUser ? 0 : 20, backgroundColor: moodHaloColor }}>
                                <TouchableOpacity
                                    activeOpacity={0.9}
                                    onLongPress={() => appAlert(t.timestampTitle, localeString(item.timestamp, lang))}
                                    delayLongPress={250}
                                    style={{ alignSelf: "flex-start", maxWidth: "100%", backgroundColor: bubbleBackground, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}
                                >
                                    <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 2 }}>
                                        {isUser ? t.you : "Imotara"}
                                    </Text>
                                    <Text style={{ fontSize: 14, color: colors.textPrimary }}>{item.text}</Text>
                                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>
                                        {formatTimeLabelSafe(item.timestamp, lang)}
                                    </Text>
                                    {showSyncBadge && <AppChip label={chipLabel} variant={chipVariant} icon={chipIcon} iconName={chipIconName} animate style={{ alignSelf: isUser ? "flex-end" : "flex-start", marginTop: 6 }} />}
                                    {!isUser && typeof item.intensity === "number" && item.intensity > 0 && (
                                        <View style={{ marginTop: 6, flexDirection: "row", alignItems: "center", gap: 6 }}>
                                            <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(148,163,184,0.2)" }}>
                                                <View style={{ width: `${Math.min(100, Math.round(item.intensity * 100))}%`, height: 3, borderRadius: 2, backgroundColor: getMoodTintForTextBackground(moodBaseText, colors) }} />
                                            </View>
                                            <Text style={{ fontSize: 10, color: colors.textSecondary }}>
                                                {item.intensity >= 0.7 ? t.intensityHigh : item.intensity >= 0.4 ? t.intensityMid : t.intensityLow}
                                            </Text>
                                        </View>
                                    )}
                                    {showSyncBadge && !item.isSynced && (
                                        <AppButton
                                            title={isLoadingRemote ? t.checkingAccount : !canCloudSync ? t.backupOffTitle : t.checkAccountBackup}
                                            onPress={() => { if (!canCloudSync) { showBackupOffAlert(); return; } handleLoadRemote(); }}
                                            disabled={isLoadingRemote || !canCloudSync}
                                            variant="ghost"
                                            size="sm"
                                            style={{ alignSelf: isUser ? "flex-end" : "flex-start", marginTop: 4, borderWidth: 0, paddingHorizontal: 0, paddingVertical: 0, opacity: isLoadingRemote || !canCloudSync ? 0.7 : 1 }}
                                            textStyle={{ fontSize: 11, fontWeight: "500", color: colors.infoSoft, textDecorationLine: "underline" }}
                                        />
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                        </SwipeableRow>
                    );
                }}
            />

            {(showScrollToTop || showScrollToLatest) && (
                <View
                    style={{
                        position: "absolute",
                        bottom: 20,
                        right: 20,
                        alignItems: "flex-end",
                    }}
                >
                    {showScrollToTop && (
                        <AppButton
                            title={t.scrollTop}
                            onPress={() =>
                                scrollRef.current?.scrollToOffset({
                                    offset: 0,
                                    animated: true,
                                })
                            }
                            variant="primary"
                            size="sm"
                            style={{
                                borderRadius: 999,
                                marginBottom: 10,
                                paddingHorizontal: 16,
                                paddingVertical: 8,
                                shadowColor: "#000",
                                shadowOpacity: 0.25,
                                shadowOffset: { width: 0, height: 2 },
                                shadowRadius: 4,
                                elevation: 4,
                            }}
                        />
                    )}

                    {showScrollToLatest && (
                        <AppButton
                            title={t.scrollLatest}
                            onPress={() =>
                                scrollRef.current?.scrollToEnd({
                                    animated: true,
                                })
                            }
                            variant="primary"
                            size="sm"
                            style={{
                                borderRadius: 999,
                                paddingHorizontal: 16,
                                paddingVertical: 10,
                                shadowColor: "#000",
                                shadowOpacity: 0.25,
                                shadowOffset: { width: 0, height: 2 },
                                shadowRadius: 4,
                                elevation: 4,
                            }}
                        />
                    )}
                </View>
            )}

            {/* ── Conflict Resolution Modal ─────────────────────────────────────── */}
            <Modal supportedOrientations={["portrait", "landscape"]}
                visible={showConflictModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowConflictModal(false)}
            >
                <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" }}>
                    <View style={{ backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "80%" }}>
                        {/* Header */}
                        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
                            <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 17, fontWeight: "700", color: colors.textPrimary }}>{t.dupTitle}</Text>
                                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                                    {t.dupSub}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => setShowConflictModal(false)} style={{ padding: 8 }}>
                                <Text style={{ fontSize: 20, color: colors.textSecondary }}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {activeDuplicates.length === 0 ? (
                                <View style={{ alignItems: "center", paddingVertical: 32 }}>
                                    <Text style={{ fontSize: 28, marginBottom: 8 }}>✓</Text>
                                    <Text style={{ fontSize: 14, color: colors.textSecondary }}>{t.dupAllResolved}</Text>
                                </View>
                            ) : (
                                activeDuplicates.map(([a, b], idx) => (
                                    <View key={`${a.id}|${b.id}`} style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 14, marginBottom: 12 }}>
                                        <Text style={{ fontSize: 11, fontWeight: "600", color: colors.textSecondary, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.8 }}>
                                            {fmt(t.dupPair, { n: idx + 1 })}
                                        </Text>

                                        {/* Version A */}
                                        <View style={{ borderRadius: 10, borderWidth: 1, borderColor: "rgba(99,102,241,0.3)", backgroundColor: "rgba(99,102,241,0.06)", padding: 10, marginBottom: 6 }}>
                                            <Text style={{ fontSize: 10, color: colors.textSecondary, marginBottom: 4 }}>
                                                {fmt(t.dupVersionA, { when: localeString(a.timestamp, lang), status: a.isSynced ? t.dupSynced : t.dupLocal })}
                                            </Text>
                                            <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 18 }} numberOfLines={4}>{a.text}</Text>
                                            <TouchableOpacity
                                                onPress={() => { if (typeof deleteFromHistory === "function") deleteFromHistory(b.id); dismissPair(a, b); }}
                                                style={{ marginTop: 8, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: "rgba(99,102,241,0.18)" }}
                                            >
                                                <Text style={{ fontSize: 12, color: colors.indigo, fontWeight: "600" }}>{t.dupKeepA}</Text>
                                            </TouchableOpacity>
                                        </View>

                                        {/* Version B */}
                                        <View style={{ borderRadius: 10, borderWidth: 1, borderColor: "rgba(52,211,153,0.3)", backgroundColor: "rgba(52,211,153,0.06)", padding: 10, marginBottom: 6 }}>
                                            <Text style={{ fontSize: 10, color: colors.textSecondary, marginBottom: 4 }}>
                                                {fmt(t.dupVersionB, { when: localeString(b.timestamp, lang), status: b.isSynced ? t.dupSynced : t.dupLocal })}
                                            </Text>
                                            <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 18 }} numberOfLines={4}>{b.text}</Text>
                                            <TouchableOpacity
                                                onPress={() => { if (typeof deleteFromHistory === "function") deleteFromHistory(a.id); dismissPair(a, b); }}
                                                style={{ marginTop: 8, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: "rgba(52,211,153,0.18)" }}
                                            >
                                                <Text style={{ fontSize: 12, color: colors.success, fontWeight: "600" }}>{t.dupKeepB}</Text>
                                            </TouchableOpacity>
                                        </View>

                                        {/* Keep both */}
                                        <TouchableOpacity
                                            onPress={() => dismissPair(a, b)}
                                            style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1, borderColor: colors.border }}
                                        >
                                            <Text style={{ fontSize: 12, color: colors.textSecondary }}>{t.dupKeepBoth}</Text>
                                        </TouchableOpacity>
                                    </View>
                                ))
                            )}
                            <View style={{ height: 24 }} />
                        </ScrollView>
                    </View>
                </View>
            </Modal>
            <Toast ref={toastRef} />
        </View>
    );
}
