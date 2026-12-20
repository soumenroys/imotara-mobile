// JS face of the native ImotaraTvSpeech module (Android TV only, board #290).
// requireOptionalNativeModule ⇒ null on iOS, web, jest and any build without
// the module, so callers can always ask `TvSpeech?.isAvailable()` safely.
import { requireOptionalNativeModule } from "expo";

export type TvSpeechEvents = {
    onReady: () => void;
    /** Sound has started arriving from the remote — the person can speak now. */
    onAudio: () => void;
    onSpeechStart: () => void;
    onPartial: (e: { text: string }) => void;
    onResult: (e: { text: string; diag?: string }) => void;
    onError: (e: { code: number; diag?: string }) => void;
    onEnd: () => void;
};

export type TvSpeechModule = {
    isAvailable(): boolean;
    start(lang: string): Promise<void>;
    stop(): Promise<void>;
    cancel(): Promise<void>;
    addListener<K extends keyof TvSpeechEvents>(event: K, listener: TvSpeechEvents[K]): { remove(): void };
};

export const TvSpeech = requireOptionalNativeModule<TvSpeechModule>("ImotaraTvSpeech");
