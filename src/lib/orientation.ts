// src/lib/orientation.ts — keeps phones upright, lets tablets / an opened foldable rotate (see orientationRule).
import { Dimensions } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { isPhoneSized } from "./orientationRule";

/** Starts the rule and re-applies it when the screen changes (a foldable opened or closed). Returns a stop(). */
export function keepPhonesUpright(): () => void {
    let lastPhone: boolean | null = null;
    const apply = () => {
        const { width, height } = Dimensions.get("screen");
        const phone = isPhoneSized(width, height);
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
