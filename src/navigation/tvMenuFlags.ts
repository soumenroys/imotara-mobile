// #368: what the TV ••• panel needs from the navigator (which Explore tiles exist, the Trends badge).
// RootNavigator provides it; the chat screen's TV menu reads it.
import { createContext, useContext } from "react";

export type TvMenuFlags = { starsAllowed: boolean; showYoga: boolean; showStories: boolean; showConnect: boolean; trendsBadge: number };

export const TvMenuFlagsContext = createContext<TvMenuFlags>({ starsAllowed: false, showYoga: false, showStories: false, showConnect: false, trendsBadge: 0 });

export function useTvMenuFlags(): TvMenuFlags {
    return useContext(TvMenuFlagsContext);
}
