// JS face of the native ImotaraTvSpeech module (Android TV only, board #290).
// requireOptionalNativeModule ⇒ null on iOS, web, jest and any build without
// the module, so callers always use `TvSpeech?.…` safely.
import { requireOptionalNativeModule } from "expo";

export type TvSpeechModule = {
    /** expo-audio input uid of the first USB mic (a webcam's mic), or null. */
    usbMicId(): string | null;
    /** Device this app records from right now ("<type> <name>"), or null. Name only. */
    recordingDevice(): string | null;
    /** A camera is attached (on a TV: a USB webcam). */
    hasCamera(): boolean;
    /** A USB webcam is plugged in (USB device list, not the camera service). */
    usbCameraPlugged(): boolean;
    /** TV remote: DOWN from view `fromTag` goes to view `toTag` (for text boxes, which ignore nextFocusDown). */
    linkFocusDown(fromTag: number, toTag: number): Promise<boolean>;
};

export const TvSpeech = requireOptionalNativeModule<TvSpeechModule>("ImotaraTvSpeech");
