// JS face of the native ImotaraTvSpeech module (Android TV only, board #290).
// requireOptionalNativeModule ⇒ null on iOS, web, jest and any build without
// the module, so callers always use `TvSpeech?.…` safely.
import { requireOptionalNativeModule } from "expo";

export type TvSpeechModule = {
    /** expo-audio input uid of the first USB mic (a webcam's mic), or null. */
    usbMicId(): string | null;
    /** A camera is attached (on a TV: a USB webcam). */
    hasCamera(): boolean;
};

export const TvSpeech = requireOptionalNativeModule<TvSpeechModule>("ImotaraTvSpeech");
