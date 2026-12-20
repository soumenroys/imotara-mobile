// src/lib/orientation.ts — keeps phones upright, lets tablets / an opened foldable rotate (see orientationRule).
import { Dimensions, Platform } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { isPhoneSized } from "./orientationRule";

/** Starts the rule and re-applies it when the screen changes (a foldable opened or closed). Returns a stop(). */
export function keepPhonesUpright(): () => void {
    let lastPhone: boolean | null = null;
    const apply = () => {
        const { width, height } = Dimensions.get("screen");
        // TV (#290, 20 Dec 2026): a 1080p TV is 960×540 dp, so its short side
        // made isPhoneSized() call it a phone and lock it UPRIGHT — Android then
        // letterboxed Imotara into a thin portrait strip on the owner's TV
        // (letterboxReason=FIXED_ORIENTATION). A TV is never a phone.
        const phone = !Platform.isTV && isPhoneSized(width, height);
        if (phone === lastPhone) return;
        lastPhone = phone;
        const op = phone
            ? ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
            : ScreenOrientation.unlockAsync();
        op.catch(() => { /* never block the app on this */ });
    };
    apply();
    const sub = Dimensions.addEventListener("change", apply);
    return () => sub.remove();
}
