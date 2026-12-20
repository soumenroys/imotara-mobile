// #290 Android TV remote focus helpers. Everything here is a no-op on phones and tablets.
import { Platform } from "react-native";

/**
 * Spread on a popup's tap-outside-to-close backdrop (and any wrapper Pressable that only stops
 * taps). On TV such a full-screen view grabbed the remote's focus and the arrows could not leave
 * it, so nothing inside the popup was reachable — and OK closed it (emulator, 20 Dec).
 */
export const tvNotFocusable: { focusable?: false; accessible?: false } = Platform.isTV
    // Both: on Android React Native turns `accessible` (on by default for touchables) back into
    // focusable, so `focusable: false` alone left the backdrop able to swallow focus (20 Dec).
    ? { focusable: false, accessible: false }
    : {};

/** Spread on the button that should hold the remote's focus when a popup or step opens. */
export const tvFirstFocus: { hasTVPreferredFocus?: true } = Platform.isTV ? { hasTVPreferredFocus: true } : {};
