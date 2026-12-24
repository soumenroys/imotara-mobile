// Keep the screen on only while a timed conversation is on (owner OK 24 Dec 2026).
// Android screen-off test: with the screen asleep the page/app stopped its
// once-a-minute billing tick, so the call was cut as "nobody connected" and
// minutes went unbilled. Used by Family calls (#309) and Connect sessions (#281).
import { useEffect } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

export const FAMILY_AWAKE_TAG = "imotara-family-call";
export const SESSION_AWAKE_TAG = "imotara-connect-session";

export function useKeepAwakeWhile(on: boolean, tag: string): void {
    useEffect(() => {
        if (!on) return;
        void activateKeepAwakeAsync(tag).catch(() => {});
        return () => { void Promise.resolve(deactivateKeepAwake(tag)).catch(() => {}); };
    }, [on, tag]);
}
