// #354 (owner 28 Dec 2026): the pure parts of the phone top bar — no auth / store imports, so screens and
// tests can use them without loading the whole app.
import { createContext, useContext } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { topBarStrings, type TopBarStrings } from "./topBarStrings";

// Screens draw below this bar, so they must NOT add the status-bar inset again.
// Full-screen popups (Modal) still use the real inset from useSafeAreaInsets().
export const TopBarContext = createContext(false);
export function useScreenTopInset(): number {
    const insets = useSafeAreaInsets();
    return useContext(TopBarContext) ? 0 : insets.top;
}

export const TOP_BAR_HEIGHT = 52;
/** Where screens under the bar start, from the top of the window: status bar + the bar + its 1px line.
 *  iOS KeyboardAvoidingView measures itself from its PARENT, so the chat passes this as keyboardVerticalOffset —
 *  without it the message box would sit this far under the iPhone keyboard. */
export function topBarBottom(insetTop: number): number {
    return insetTop + TOP_BAR_HEIGHT + 1;
}

export type MenuEntry = { route: string; label: string; icon: keyof typeof Ionicons.glyphMap; badge?: number };

/** #358: "Yoga & mudras" sits after Trends, only when the website says it is on (showYoga). */
export function menuEntries(opts: { showConnect: boolean; trendsBadge: number; t?: TopBarStrings; showYoga?: boolean }): MenuEntry[] {
    const t = opts.t ?? topBarStrings("en");
    return [
        { route: "History", label: t.history, icon: "time-outline" },
        { route: "Trends", label: t.trends, icon: "bar-chart-outline", badge: opts.trendsBadge > 0 ? opts.trendsBadge : undefined },
        ...(opts.showYoga ? [{ route: "Yoga", label: t.yoga, icon: "leaf-outline" as const }] : []),
        ...(opts.showConnect ? [{ route: "Connect", label: t.connect, icon: "people-outline" as const }] : []),
        { route: "Settings", label: t.settings, icon: "settings-outline" },
    ];
}

/** The chat pill carries the companion's name ("Imotara" unless the person renamed it). */
export function switchEntries(starsAllowed: boolean, chatLabel = "Imotara"): MenuEntry[] {
    return [
        { route: "Chat", label: chatLabel, icon: "chatbubble-ellipses" },
        ...(starsAllowed ? [{ route: "Stars", label: "Stars", icon: "sparkles" as const }] : []),
    ];
}

