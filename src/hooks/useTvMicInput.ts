// Voice input on Android TV / Google TV (board #290) — v2, 20 Dec 2026.
//
// The SAME recording + transcription as phones (useVoiceInput: record →
// /api/voice/transcribe), so TV speech quality equals the phone's in every language.
// Only the microphone differs:
//   • a USB webcam / USB mic plugged in ⇒ that mic (expo-audio setInput);
//   • otherwise ⇒ the remote's mic — recording with VOICE_RECOGNITION opens it in
//     ~0.3 s on the owner's TV (proven 20 Dec), with no cut-off at pauses.
// Why not Google's TV speech service (useTvVoiceInput, kept for reference until
// removed): on the owner's TV it ended every turn ~1 s into any pause and the
// remote's voice arrived 2–4 s late, so people were cut off mid-sentence.
//
// ⛔ Logs: device kind only, never words.
import { useCallback } from "react";
import { TvSpeech } from "../../modules/imotara-tv-speech";
import { setPreferredRecordingInput } from "../lib/audio/av";
import { useVoiceInput, type UseVoiceInputResult, type VoiceInputOptions } from "./useVoiceInput";

/** Which mic a TV recording will use — "usb" (webcam / USB mic) or "remote". */
export function tvMicKind(usbMicId: string | null | undefined): "usb" | "remote" {
    return usbMicId ? "usb" : "remote";
}

export function useTvMicInput(
    onTranscript: (text: string) => void,
    apiBaseUrl?: string,
    opts?: VoiceInputOptions,
): UseVoiceInputResult {
    const inner = useVoiceInput(onTranscript, apiBaseUrl, opts);
    const innerStart = inner.startRecording;
    const startRecording = useCallback(async (): Promise<boolean> => {
        let usb: string | null = null;
        try { usb = TvSpeech?.usbMicId() ?? null; } catch { usb = null; }
        setPreferredRecordingInput(usb);
        console.log(`[useTvMicInput] mic=${tvMicKind(usb)}`);
        return innerStart();
    }, [innerStart]);
    return { ...inner, startRecording };
}
