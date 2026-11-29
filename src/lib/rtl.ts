// src/lib/rtl.ts
// P2-12 (code_review_audit_2026_08_14 finding E1): zero I18nManager usage
// anywhere in this app — Arabic, Hebrew, and Urdu are fully shipped
// languages (dedicated prompt engineering, romanization rules, TTS voices,
// test scenarios) but were always rendered left-to-right.
//
// IMPORTANT PLATFORM CONSTRAINT: I18nManager.forceRTL() does NOT take visual
// effect in the current session — React Native bakes LTR/RTL into the native
// layout engine at launch. Calling forceRTL() here only updates a persisted
// native flag that takes effect starting the NEXT full app launch (a
// documented React Native/Expo limitation, not a bug in this code). This is
// why the check below runs fire-and-forget at startup rather than blocking
// app registration on it — there's nothing to gain from blocking, since
// nothing visually changes until the following cold start regardless.
//
// NOT YET DONE (deliberately, out of caution): a "please restart the app"
// prompt when the user changes language mid-session. That interaction is
// genuinely easy to get wrong (RN's reload-after-RTL-change is a known
// tricky area) and this session has no simulator/device access to verify it
// visually — left as a follow-up for whoever can test on a real device.

import { I18nManager } from "react-native";

// 🔑 The RTL language set lives in lib/lang/rtlLangs.ts, with no native imports,
// so a test can ask "is Arabic RTL?" without booting AsyncStorage. Re-exported
// here because this file is the historical home and callers still look for it.
export { isRtlLang, RTL_LANGS } from "./lang/rtlLangs";

export async function syncI18nManagerFromStoredSettings(): Promise<void> {
  try {
    // #207 (owner, 29 Nov 2026): STOP mirroring the WHOLE app for Arabic/Hebrew/Urdu. The app's own
    // labels are English, so a mirrored screen looked broken (owner saw it on the iPhone simulator).
    // Replies and translated cards set their own direction (lib/lang/rtlLangs.ts: isRtlLang,
    // textIsRtl). Whole-screen mirroring comes back only once the labels are translated.
    // ⚠️ No early return on "no settings saved": a fresh install on a phone whose SYSTEM language is
    // Arabic/Hebrew/Urdu must also stay left-to-right (allowRTL(false)).
    // A person who already had it forced (1.5.8–1.7.7) is reset here — RN applies it from the NEXT
    // launch (module comment above).
    I18nManager.allowRTL(false);
    if (I18nManager.isRTL) I18nManager.forceRTL(false);
  } catch {
    // Fail silently — never a startup blocker.
  }
}
