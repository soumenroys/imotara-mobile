// #354 (owner 28 Dec 2026): the pure parts of the phone top bar — no auth / store imports, so screens and
// tests can use them without loading the whole app.
import { createContext, useContext } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { topBarStrings, type TopBarStrings } from "./topBarStrings";
import { menuStrings, type MenuUi } from "./menuStrings";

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

/** The ☰ row that opens the Tokens screen (not a navigator route). */
export const TOKENS_ROUTE = "Tokens";

export type MenuEntry = { route: string; label: string; icon: keyof typeof Ionicons.glyphMap; badge?: number };

/** #364 (owner 31 Dec 2026, menu design A = the website): the ☰ "Your space" rows — History · Trends · Settings.
 *  Yoga, Stories and Connect moved up into the Explore tiles (exploreTiles). */
export function menuEntries(opts: { showConnect?: boolean; trendsBadge: number; t?: TopBarStrings; m?: MenuUi; tokensLabel?: string }): MenuEntry[] {
    const t = opts.t ?? topBarStrings("en");
    const m = opts.m ?? menuStrings("en");
    return [
        { route: "History", label: m.history, icon: "time-outline" },
        // #361 step 28: "Tokens" after History, as on the website — only while the tokens switch is on.
        // Not a tab: "Tokens" opens the Tokens screen (TokensHost.openTokens).
        ...(opts.tokensLabel ? [{ route: TOKENS_ROUTE, label: opts.tokensLabel, icon: "wallet-outline" as const }] : []),
        { route: "Trends", label: t.trends, icon: "bar-chart-outline", badge: opts.trendsBadge > 0 ? opts.trendsBadge : undefined },
        { route: "Settings", label: m.settings, icon: "settings-outline" },
    ];
}

/** A big tile at the top of the ☰ menu. "Breathing" is not a screen: it opens the chat's breathing exercise. */
export type ExploreTile = { key: "chat" | "stars" | "yoga" | "stories" | "breathing" | "connect"; route: string; label: string; icon: keyof typeof Ionicons.glyphMap; isNew?: boolean };

/** #364: "Explore Imotara" tiles, same order as the website — Chat · Your stars · Yoga · Stories · Breathing · Connect.
 *  Stars needs its access check, Yoga/Stories the website's switches, Connect the person's "Show Connect" (#108). */
export function exploreTiles(opts: { starsAllowed: boolean; showYoga?: boolean; showStories?: boolean; showConnect: boolean; m?: MenuUi }): ExploreTile[] {
    const m = opts.m ?? menuStrings("en");
    return [
        { key: "chat", route: "Chat", label: m.chat, icon: "chatbubble-ellipses-outline" },
        ...(opts.starsAllowed ? [{ key: "stars" as const, route: "Stars", label: m.stars, icon: "sparkles-outline" as const }] : []),
        ...(opts.showYoga ? [{ key: "yoga" as const, route: "Yoga", label: m.yoga, icon: "leaf-outline" as const }] : []),
        ...(opts.showStories ? [{ key: "stories" as const, route: "Stories", label: m.stories, icon: "book-outline" as const, isNew: true }] : []),
        { key: "breathing", route: "Chat", label: m.breathing, icon: "flower-outline" },
        ...(opts.showConnect ? [{ key: "connect" as const, route: "Connect", label: m.connect, icon: "people-outline" as const }] : []),
    ];
}

/** The chat pill carries the companion's name ("Imotara" unless the person renamed it). */
export function switchEntries(starsAllowed: boolean, chatLabel = "Imotara", starsLabel = "Stars"): MenuEntry[] {
    return [
        { route: "Chat", label: chatLabel, icon: "chatbubble-ellipses" },
        ...(starsAllowed ? [{ route: "Stars", label: starsLabel, icon: "sparkles" as const }] : []),
    ];
}

