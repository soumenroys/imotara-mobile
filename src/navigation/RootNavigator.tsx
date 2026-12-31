// src/navigation/RootNavigator.tsx
import React, { useRef, useState, useEffect } from "react";
import { NavigationContainer, createNavigationContainerRef } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getBadgeCount } from "../lib/pendingInsights";
import { View, Text, TouchableOpacity, Platform } from "react-native";
import { useTvVoiceVisible } from "../lib/tv/tvScreenMode";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { keepPhonesUpright } from "../lib/orientation";

import ChatScreen from "../screens/ChatScreen";
import HistoryScreen from "../screens/HistoryScreen";
import SettingsScreen from "../screens/SettingsScreen";
import TrendsScreen from "../screens/TrendsScreen";
import StarsScreen, { starsToken } from "../screens/stars/StarsScreen";
import TopSwitchBar from "./TopSwitchBar";
import { TopBarContext } from "./topBarModel";
import { useStarsAllowed } from "../screens/stars/useStarsAllowed";
import YogaScreen from "../screens/yoga/YogaScreen";
import { useYogaAllowed } from "../screens/yoga/useYogaAllowed";
import StoriesScreen from "../screens/stories/StoriesScreen";
import { useStoriesAllowed } from "../screens/stories/useStoriesAllowed";
import { menuStrings } from "./menuStrings";
import { TvMenuFlagsContext } from "./tvMenuFlags";
import { topBarStrings } from "./topBarStrings";
import ConnectScreen from "../screens/connect/ConnectScreen";
// lifecycle hook + history store
import { useAppLifecycle } from "../hooks/useAppLifecycle";
import { noteVisit, reportVisit, tallyFunnel } from "../lib/analytics/visitTally";
import * as Notifications from "expo-notifications";
import { useHistoryStore } from "../state/HistoryContext";
import { useSettings } from "../state/SettingsContext";
import { useAuth } from "../auth/AuthContext";
import { buildApiUrl } from "../config/api";

import { OnboardingModal, type OnboardingResult } from "../components/imotara/OnboardingModal";
import { DEFERRED, FIRST_OPEN_RESULT, RESTART, applyOnboardingResult, shouldOfferDeferredSetup } from "../lib/onboarding/firstRun";
import { getInviteState } from "../notifications/checkInInvite";
import { useColors, useTheme } from "../theme/ThemeContext";
import * as Application from "expo-application";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import { APP_VERSION } from "../config/appVersion";
import { RECHECK_AFTER_MS, deviceLocale, shouldOfferUpdate, updateStrings } from "../lib/update/updatePrompt";
import UpdateAvailableBanner, { STORE_PLATFORM, openStorePage } from "../components/imotara/UpdateAvailableBanner";
import { useFamilyRing } from "../screens/connect/family/familyRing";
import { markFamilyCallShown } from "../screens/connect/family/familyScreenFlag";

/** #16: the check-in reminder tap already counted (the OS can hand the same "last response" back on later launches). */
const CHECKIN_TAP_KEY = "imotara.funnel.lastCheckinTap.v1";
// #309: a tap on a family ring opens that conversation in Connect → Family.
const FAMILY_TAP_KEY = "imotara.connect.lastFamilyTap.v1";
const navRef = createNavigationContainerRef<any>();
let pendingFamilyCall: string | null = null;
function openFamilyCall(callId: string) {
    if (navRef.isReady()) navRef.navigate("Connect", { familyCallId: callId, familyAt: Date.now() });
    else pendingFamilyCall = callId;
}
let NavigationBar: typeof import("expo-navigation-bar") | null = null;
try { NavigationBar = require("expo-navigation-bar"); } catch { /* not available in dev builds */ }

// ── Global sync status strip ───────────────────────────────────────────────────
function SyncStatusStrip() {
    const colors = useColors();
    const store = useHistoryStore() as any;
    const isSyncing: boolean = store.isSyncing ?? false;
    const lastSyncResult = store.lastSyncResult ?? null;
    const hasUnsyncedChanges: boolean = store.hasUnsyncedChanges ?? false;
    const [visible, setVisible] = useState(false);
    const [message, setMessage] = useState("");
    const [isError, setIsError] = useState(false);
    const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (isSyncing) {
            setMessage("Syncing…");
            setIsError(false);
            setVisible(true);
            if (hideTimer.current) clearTimeout(hideTimer.current);
            return;
        }
        if (lastSyncResult) {
            if (!lastSyncResult.ok) {
                setMessage("Sync failed — will retry");
                setIsError(true);
                setVisible(true);
                hideTimer.current = setTimeout(() => setVisible(false), 4000);
            } else if (hasUnsyncedChanges) {
                // still have unsynced items — stay quiet
                setVisible(false);
            } else {
                setMessage("Synced ✓");
                setIsError(false);
                setVisible(true);
                hideTimer.current = setTimeout(() => setVisible(false), 2500);
            }
        }
        return () => { if (hideTimer.current) clearTimeout(hideTimer.current); };
    }, [isSyncing, lastSyncResult, hasUnsyncedChanges]);

    if (!visible) return null;

    return (
        <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setVisible(false)}
            style={{
                position: "absolute",
                top: 0, left: 0, right: 0,
                zIndex: 999,
                backgroundColor: isError ? "rgba(239,68,68,0.92)" : "rgba(14,165,233,0.88)",
                paddingVertical: 5,
                paddingHorizontal: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
            }}
        >
            {isSyncing && (
                <Text style={{ fontSize: 11, color: "#fff", opacity: 0.75 }}>⟳</Text>
            )}
            <Text style={{ fontSize: 12, color: "#fff", fontWeight: "600" }}>{message}</Text>
            {!isSyncing && (
                <Text style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", marginLeft: 4 }}>tap to dismiss</Text>
            )}
        </TouchableOpacity>
    );
}

const Tab = createBottomTabNavigator();
const ONBOARDING_KEY = "imotara.onboarding.done.v1";

// https://www.imotara.com/open/<screen> is a verified App Link / Universal Link
// (public/.well-known on the web). Listing it here makes /open/chat land on
// Chat instead of just opening the app; without the app, the web sends the same
// link to /chat. Only screens the web also has should be linked this way.
const linking = {
    prefixes: ["imotara://", "https://www.imotara.com/open"],
    config: {
        screens: {
            Chat: "chat",
            History: "history",
            Trends: "trends",
            Settings: "settings",
            Connect: "connect",
            Stories: "stories", // #364: the website has /stories too
            Yoga: "yoga", // #358: the website has /yoga too (imotara://yoga · www.imotara.com/open/yoga)
        },
    },
};

export default function RootNavigator() {
    const colors = useColors();
    const { isDark } = useTheme();
    const insets = useSafeAreaInsets();
    // #290 TV voice-first screen (mode C) covers the whole TV ⇒ no tab bar under it. Always false on phones.
    const tvVoiceVisible = useTvVoiceVisible();
    // Phones upright, tablets / an opened foldable free to turn (owner, 29 Nov 2026).
    useEffect(() => keepPhonesUpright(), []);

    // Set nav bar button style (light/dark icons). Background color is a no-op on
    // edge-to-edge apps (API 35+) and silently fails on older APIs — skip it and
    // instead use the outer View backgroundColor to fill behind the nav bar.
    useEffect(() => {
        if (Platform.OS !== "android") return;
        // ⚠️ SDK 55: setButtonStyleAsync is deprecated for setStyle, whose names are
        // the OTHER WAY ROUND — setStyle names the BAR ("dark" = dark bar, light
        // buttons), setButtonStyleAsync named the BUTTONS. Dark theme ⇒ light buttons.
        const nb = NavigationBar as any;
        if (typeof nb?.setStyle === "function") {
            try { nb.setStyle(isDark ? "dark" : "light"); } catch {}
        } else {
            nb?.setButtonStyleAsync?.(isDark ? "light" : "dark").catch(() => {});
        }
    }, [isDark]);

    // --- Lifecycle-driven "resume" sync (deduped) ---
    const history = useHistoryStore();
    const { toneContext, setToneContext, setAnalysisMode, showConnect } = useSettings() as any;
    const { accessToken: starsAccess, anonymousAccessToken: starsGuest } = useAuth() as any;
    const starsAllowed = useStarsAllowed(starsToken(starsAccess ?? null, starsGuest ?? null));
    const yogaAllowed = useYogaAllowed();
    const storiesAllowed = useStoriesAllowed();
    // #364: tab titles (TV bottom bar) follow the one Imotara language, same words as the website menu.
    const m = menuStrings(toneContext?.user?.preferredLang);
    // #354: phones use the top bar; TV keeps its bottom bar exactly as before.
    const phoneTopBar = !Platform.isTV;
    const { accessToken } = useAuth();

    const fgSyncInFlightRef = useRef(false);
    const lastFgSyncAtRef = useRef(0);

    const runResumeSync = async () => {
        const now = Date.now();
        if (now - lastFgSyncAtRef.current < 1200) return;
        if (fgSyncInFlightRef.current) return;
        fgSyncInFlightRef.current = true;
        lastFgSyncAtRef.current = now;
        try {
            await history.runSync({ reason: "foreground" });
        } finally {
            fgSyncInFlightRef.current = false;
        }
    };

    useAppLifecycle({
        debounceMs: 400,
        onForeground: () => { void runResumeSync(); void checkForUpdate(); void noteVisit(); },
        // #16 (25 Nov 2026): the anonymous visit size (messages, minutes) — counts only ⇒ lib/analytics/visitTally.
        onBackground: () => { void reportVisit(); },
    });

    // #16 (25 Nov 2026): anonymous counts the website already keeps — "day N since first visit" on open,
    // and "the daily check-in reminder was tapped". Nothing about the person ⇒ lib/analytics/visitTally.
    // #332 F1: family calls ring on any screen (TV too), not only on Family.
    useFamilyRing(openFamilyCall);
    useEffect(() => {
        void noteVisit();
        // ⚠️ The "last response" can be an OLD tap handed back on every cold start — count each tap once.
        const countCheckInTap = async (r: Notifications.NotificationResponse | null | undefined) => {
            try {
                if ((r?.notification?.request?.content?.data as { type?: string } | undefined)?.type !== "checkin") return;
                const id = `${r!.notification.request.identifier}@${r!.notification.date}`;
                if ((await AsyncStorage.getItem(CHECKIN_TAP_KEY)) === id) return;
                await AsyncStorage.setItem(CHECKIN_TAP_KEY, id);
                void tallyFunnel("checkin_opened");
            } catch { /* never in the way */ }
        };
        // #309 family ring: open that conversation — each tap once (the cold-start "last response" repeats).
        const openFamilyTap = async (r: Notifications.NotificationResponse | null | undefined) => {
            try {
                const data = r?.notification?.request?.content?.data as { type?: string; call_id?: string } | undefined;
                const isRequest = data?.type === "family_request"; // #332 F4: someone asked to add you
                if (!isRequest && (data?.type !== "family_call" || typeof data.call_id !== "string" || !/^[0-9a-f-]{36}$/i.test(data.call_id))) return;
                const id = `${r!.notification.request.identifier}@${r!.notification.date}`;
                if ((await AsyncStorage.getItem(FAMILY_TAP_KEY)) === id) return;
                await AsyncStorage.setItem(FAMILY_TAP_KEY, id);
                if (!isRequest) markFamilyCallShown(data!.call_id!); // no second prompt for it
                openFamilyCall(isRequest ? "open" : data!.call_id!);
            } catch { /* never in the way */ }
        };
        Notifications.getLastNotificationResponseAsync().then((r) => { void countCheckInTap(r); void openFamilyTap(r); }).catch(() => {});
        const sub = Notifications.addNotificationResponseReceivedListener((r) => { void countCheckInTap(r); void openFamilyTap(r); });
        return () => sub.remove();
    }, []);

    // --- Onboarding ---
    const [onboardingVisible, setOnboardingVisible] = useState(false);

    // --- "A new version is available" (owner, 7 Nov 2026) ⇒ lib/update/updatePrompt.ts ---
    // ⛔ never on the first open: `usedBefore` turns true only when the onboarding
    // key was ALREADY there when this launch began.
    const [usedBefore, setUsedBefore] = useState(false);
    const [updateVisible, setUpdateVisible] = useState(false);
    const lastUpdateCheckRef = useRef(0);

    const checkForUpdate = async () => {
        if (!usedBefore || !STORE_PLATFORM) return;
        const now = Date.now();
        if (now - lastUpdateCheckRef.current < RECHECK_AFTER_MS) return;
        lastUpdateCheckRef.current = now;
        try {
            const r = await fetchWithTimeout(buildApiUrl("/api/app/latest-version"), {}, 8_000);
            if (!r.ok) return;
            const j = (await r.json()) as Record<string, unknown>;
            const installed = Application.nativeApplicationVersion ?? APP_VERSION;
            setUpdateVisible(shouldOfferUpdate({ firstOpen: false, installed, latest: j?.[STORE_PLATFORM] }));
        } catch {
            // offline / server down ⇒ say nothing; the next open tries again
            lastUpdateCheckRef.current = 0;
        }
    };

    useEffect(() => {
        void checkForUpdate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [usedBefore]);
    const [trendsBadge, setTrendsBadge] = useState(0);

    // #97a (owner, 7 Nov 2026): first open goes STRAIGHT TO THE CHAT with the
    // "Skip setup" defaults; the setup is offered once on a later open, after a
    // first real conversation ⇒ lib/onboarding/firstRun.ts.
    useEffect(() => {
        (async () => {
            const val = await AsyncStorage.getItem(ONBOARDING_KEY);
            // ⛔ first open ⇒ the update notice stays off too (owner, 7 Nov 2026):
            // setUsedBefore below is never reached on this launch.
            if (!val) {
                await handleOnboardingComplete(FIRST_OPEN_RESULT, DEFERRED, true);
                return;
            }
            setUsedBefore(true);
            // Settings → "Restart onboarding" ⇒ show the setup now (never the first-open defaults).
            if (val === RESTART) {
                setOnboardingVisible(true);
                return;
            }
            if (val === DEFERRED) {
                const [inviteState, storedSettings] = await Promise.all([
                    getInviteState(),
                    AsyncStorage.getItem("imotara_settings_v1"),
                ]);
                if (shouldOfferDeferredSetup({ onboardingValue: val, inviteState, storedSettings })) {
                    setOnboardingVisible(true);
                }
            }
        })().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Poll badge count every 10s so it updates after Chat computes new insights
    useEffect(() => {
        const refresh = () => getBadgeCount().then(setTrendsBadge).catch(() => {});
        refresh();
        const timer = setInterval(refresh, 10_000);
        return () => clearInterval(timer);
    }, []);

    const handleOnboardingComplete = async (result: OnboardingResult, doneValue: string = "1", firstOpen = false) => {
        setOnboardingVisible(false);
        await AsyncStorage.setItem(ONBOARDING_KEY, doneValue);

        // ⛔ The setup never asks on-device vs cloud ⇒ it sets that only on a true
        // first open; "Skip" never erases a style already chosen (7 Nov 2026).
        const applied = applyOnboardingResult(result, { relationship: toneContext?.companion?.relationship }, firstOpen);
        if (setAnalysisMode && applied.analysisMode) setAnalysisMode(applied.analysisMode);

        const nextToneContext = {
            ...(toneContext ?? {}),
            user: {
                ...(toneContext?.user ?? {}),
                name: result.name || toneContext?.user?.name || "",
            },
            companion: {
                ...(toneContext?.companion ?? {}),
                enabled: true,
                name: toneContext?.companion?.name || "Imotara",
                relationship: applied.relationship,
            },
        };

        if (setToneContext) setToneContext(nextToneContext);

        // Push profile to server immediately if already signed in, so the name is
        // available on other devices without waiting for the user to visit Settings.
        if (accessToken) {
            fetch(buildApiUrl("/api/profile/sync"), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify(nextToneContext),
            }).catch(() => {}); // best-effort; local AsyncStorage is the source of truth
        }
    };

    return (
        <View style={{ flex: 1, backgroundColor: colors.surfaceSoft }}>
            <TopBarContext.Provider value={phoneTopBar}>
            {/* #368: the TV ••• panel (chat screen) needs the same tile switches as the phone ☰ menu */}
            <TvMenuFlagsContext.Provider value={{ starsAllowed, showYoga: yogaAllowed, showStories: storiesAllowed, showConnect: !!showConnect, trendsBadge }}>
            <NavigationContainer linking={linking} ref={navRef}
                onReady={() => { if (pendingFamilyCall) { const id = pendingFamilyCall; pendingFamilyCall = null; openFamilyCall(id); } }}>
                <Tab.Navigator
                    backBehavior="history"
                    // #354 (owner 28 Dec 2026, design C): phones — no bottom bar; ☰ · Chat | Stars · person at the top.
                    tabBar={phoneTopBar ? (p) => (
                        <TopSwitchBar {...p} colors={colors} isDark={isDark} starsAllowed={starsAllowed}
                            showConnect={!!showConnect} trendsBadge={trendsBadge} showYoga={yogaAllowed} showStories={storiesAllowed} />
                    ) : undefined}
                    screenOptions={({ route }) => ({
                        ...(phoneTopBar ? { tabBarPosition: "top" as const, headerStatusBarHeight: 0 } : {}),
                        // Landscape on notched / Dynamic Island phones: keep every tab clear of the left and right edges
                        // (29 Nov 2026 — on an iPhone Pro Max in landscape the mood chips sat under the island).
                        sceneStyle: {
                            backgroundColor: colors.surfaceSoft, paddingLeft: insets.left, paddingRight: insets.right,
                            // #354: no bottom bar on phones any more ⇒ keep these clear of the home indicator / nav bar.
                            // (Chat and Connect handle the bottom edge themselves.)
                            ...(phoneTopBar && ["History", "Trends", "Settings", "Stars", "Yoga", "Stories"].includes(route.name) ? { paddingBottom: insets.bottom } : {}),
                        },
                        headerStyle: {
                            backgroundColor: colors.background,
                        },
                        headerTintColor: colors.textPrimary,
                        headerTitleStyle: {
                            fontWeight: "600",
                        },
                        // The tab bar does NOT hide itself when the keyboard
                        // opens — the default is false, and ChatScreen's code
                        // assumed the opposite ("the tab bar fully hides while
                        // the keyboard is open"). Measured on a Galaxy A27
                        // 2026-09-12: it sat above the keyboard, eating room
                        // and helping open a 771px dead gap on the chat screen.
                        tabBarHideOnKeyboard: true,
                        tabBarStyle: {
                            backgroundColor: colors.surfaceSoft,
                            borderTopColor: colors.border,
                            // Android: let @react-navigation/bottom-tabs auto-size — a fixed
                            // height/paddingBottom here sits behind the system nav bar on
                            // edge-to-edge builds instead of above it.
                            // iOS: pad by insets.bottom so icons sit above the home indicator.
                            ...(Platform.OS === "android"
                                ? {}
                                : { paddingBottom: insets.bottom > 0 ? insets.bottom : 4, height: 56 + (insets.bottom > 0 ? insets.bottom : 4) }),
                            ...(Platform.isTV && tvVoiceVisible ? { display: "none" as const } : {}),
                        },
                        tabBarVisibilityAnimationConfig: {
                            hide: { animation: "timing", config: { duration: 150 } },
                            show: { animation: "timing", config: { duration: 200, delay: 40 } },
                        },
                        gestureEnabled: true,
                        tabBarActiveTintColor: colors.primary,
                        tabBarInactiveTintColor: colors.textSecondary,
                        animation: "fade",
                        tabBarIcon: ({ color, size, focused }) => {
                            let iconName: keyof typeof Ionicons.glyphMap;

                            if (route.name === "Chat") {
                                iconName = focused
                                    ? "chatbubble-ellipses"
                                    : "chatbubble-ellipses-outline";
                            } else if (route.name === "History") {
                                iconName = focused ? "time" : "time-outline";
                            } else if (route.name === "Trends") {
                                iconName = focused ? "bar-chart" : "bar-chart-outline";
                            } else if (route.name === "Stars") {
                                iconName = focused ? "sparkles" : "sparkles-outline";
                            } else if (route.name === "Yoga") {
                                iconName = focused ? "leaf" : "leaf-outline";
                            } else if (route.name === "Stories") {
                                iconName = focused ? "book" : "book-outline";
                            } else if (route.name === "Connect") {
                                iconName = focused ? "people" : "people-outline";
                            } else {
                                iconName = focused ? "settings" : "settings-outline";
                            }

                            return (
                                <Ionicons name={iconName} size={size} color={color} />
                            );
                        },
                    })}
                >
                    <Tab.Screen
                        name="Chat"
                        component={ChatScreen}
                        options={{ headerShown: false, title: m.chat }}
                    />
                    <Tab.Screen
                        name="History"
                        component={HistoryScreen}
                        options={{ title: m.history }}
                    />
                    <Tab.Screen
                        name="Trends"
                        component={TrendsScreen}
                        options={{
                            title: topBarStrings(toneContext?.user?.preferredLang).trends,
                            tabBarBadge: trendsBadge > 0 ? trendsBadge : undefined,
                            tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.onPrimary, fontSize: 10, minWidth: 16, height: 16 },
                        }}
                    />
                    {/* #334 (owner 26 Dec 2026, option A): "✨ Stars" after Trends — only for accounts allowed to see Your stars. */}
                    <Tab.Screen
                        name="Stars"
                        component={StarsScreen}
                        options={{
                            headerShown: false,
                            title: m.starsShort,
                            ...(starsAllowed ? {} : { tabBarButton: () => null, tabBarItemStyle: { display: "none" as const } }),
                        }}
                    />
                    {/* #358 (owner 28 Dec 2026): "Yoga & mudras" — phones/iPad reach it from the ☰ menu (never a tab button there).
                        Owner 29 Dec 2026 (option A): on TV it is a tab in the bottom bar, after Stars, when the website switch is on. */}
                    <Tab.Screen
                        name="Yoga"
                        component={YogaScreen}
                        options={{
                            headerShown: false,
                            title: m.yoga,
                            ...(Platform.isTV && yogaAllowed ? {} : { tabBarButton: () => null, tabBarItemStyle: { display: "none" as const } }),
                        }}
                    />
                    {/* #364 (owner 31 Dec 2026): Stories, same as the website — phones reach it from the ☰ menu;
                        on TV it is a tab after Yoga, when the website's Stories switch is on. */}
                    <Tab.Screen
                        name="Stories"
                        component={StoriesScreen}
                        options={{
                            headerShown: false,
                            title: m.stories,
                            ...(Platform.isTV && storiesAllowed ? {} : { tabBarButton: () => null, tabBarItemStyle: { display: "none" as const } }),
                        }}
                    />
                    <Tab.Screen
                        name="Connect"
                        component={ConnectScreen}
                        // #108 (owner 22 Nov 2026): the tab shows only when "Show Connect" is on (Settings → Advanced).
                        // OFF by default. The screen stays registered, so "Join as a Wellness Companion" in Settings
                        // and imotara://connect links still open it — only the tab button is hidden.
                        options={{
                            headerShown: false,
                            title: m.connect,
                            ...(showConnect ? {} : { tabBarButton: () => null, tabBarItemStyle: { display: "none" as const } }),
                        }}
                    />
                    <Tab.Screen
                        name="Settings"
                        component={SettingsScreen}
                        options={{ title: m.settings }}
                    />
                </Tab.Navigator>
            </NavigationContainer>
            </TvMenuFlagsContext.Provider>
            </TopBarContext.Provider>

            <OnboardingModal
                visible={onboardingVisible}
                onComplete={(result) => { void handleOnboardingComplete(result); }}
            />

            {updateVisible && STORE_PLATFORM && !onboardingVisible ? (
                <UpdateAvailableBanner
                    top={insets.top}
                    colors={colors}
                    strings={updateStrings(toneContext?.user?.preferredLang, deviceLocale())}
                    onUpdate={() => { setUpdateVisible(false); void openStorePage(STORE_PLATFORM!); }}
                    onLater={() => setUpdateVisible(false)}
                />
            ) : null}
        </View>
    );
}
