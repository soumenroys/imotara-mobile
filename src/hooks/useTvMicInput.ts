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
import { useCallback, useMemo, useRef, useState } from "react";
import { TvSpeech } from "../../modules/imotara-tv-speech";
import { setPreferredRecordingInput } from "../lib/audio/av";
import { useVoiceInput, type UseVoiceInputResult, type VoiceInputOptions } from "./useVoiceInput";

// Owner 20 Dec: OK starts and OK stops, but if someone forgets OK the turn ends by itself.
//   • after speaking: 8 s of quiet ⇒ stop and send (thinking pauses are usually 2–5 s);
//   • nothing said at all: 15 s ⇒ stop, nothing sent.
export const TV_QUIET_STOP_MS = 8000;
export const TV_NO_SPEECH_STOP_MS = 15000;
// Talk pressed but only digital silence for 4 s ⇒ no microphone behind it (remote without a
// mic, nothing plugged in) ⇒ stop and tell the person (onDeadMic), never upload.
export const TV_DEAD_MIC_MS = 4000;

/** Which mic a TV recording will use — "usb" (webcam / USB mic) or "remote". */
export function tvMicKind(usbMicId: string | null | undefined): "usb" | "remote" {
    return usbMicId ? "usb" : "remote";
}

export function useTvMicInput(
    onTranscript: (text: string) => void,
    apiBaseUrl?: string,
    opts?: VoiceInputOptions,
): UseVoiceInputResult {
    const tvOpts = useMemo<VoiceInputOptions>(
        () => ({ quietStopMs: TV_QUIET_STOP_MS, noSpeechStopMs: TV_NO_SPEECH_STOP_MS, deadMicMs: TV_DEAD_MIC_MS, ...(opts ?? {}) }),
        [opts],
    );
    const inner = useVoiceInput(onTranscript, apiBaseUrl, tvOpts);
    const innerStart = inner.startRecording;
    // Owner's TV 20 Dec 22:18: OK pressed ⇒ the mic opened 2–8 s later while the screen still said
    // "Talk" ⇒ the start of the sentence was lost, and a second OK started a second recording.
    // `starting` drives a "One moment…" on the Talk circle; a press while starting is ignored.
    const [starting, setStarting] = useState(false);
    const startingRef = useRef(false);
    const startRecording = useCallback(async (): Promise<boolean> => {
        if (startingRef.current) return false;
        startingRef.current = true;
        setStarting(true);
        try {
        let usb: string | null = null;
        try { usb = TvSpeech?.usbMicId() ?? null; } catch { usb = null; }
        setPreferredRecordingInput(usb);
        console.log(`[useTvMicInput] mic=${tvMicKind(usb)}`);
        const t0 = Date.now();
        const ok = await innerStart();
        console.log(`[useTvMicInput] open ok=${ok} ms=${Date.now() - t0}`);
        // Which device actually records (name only) — proves USB vs remote on real TVs.
        setTimeout(() => {
            let dev: string | null = null;
            try { dev = TvSpeech?.recordingDevice() ?? null; } catch { dev = null; }
            console.log(`[useTvMicInput] recording from=${dev ?? "unknown"}`);
        }, 1500);
        return ok;
        } finally {
            startingRef.current = false;
            setStarting(false);
        }
    }, [innerStart]);
    return { ...inner, startRecording, starting };
}
