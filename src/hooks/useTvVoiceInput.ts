// Voice input on Android TV / Google TV (board #290, 20 Dec 2026).
//
// Same shape as useVoiceInput (UseVoiceInputResult) so the chat screen does not
// care which one it has. Instead of recording audio and uploading it to
// /api/voice/transcribe, it asks the TV's speech service for the words — a TV
// has no microphone of its own; the remote's mic is reached only this way
// (proven on the owner's Haier TV, 20 Dec).
//
// Turn flow:  startRecording → "recording" (remote mic opens) → the person
// speaks → the service ends the turn on its own after a pause, or the person
// presses OK again (stopRecording) → "transcribing" → onTranscript(text).
//
// ⛔ Text only: no audio is stored, nothing is uploaded by this hook, no words
// are logged (counts only).
import { useCallback, useEffect, useRef, useState } from "react";
import { PermissionsAndroid, Platform } from "react-native";
import { TvSpeech } from "../../modules/imotara-tv-speech";
import { tvSpeechLocale } from "../lib/tv/tvSpeechLang";
import type { UseVoiceInputResult, VoiceInputOptions, VoiceInputState } from "./useVoiceInput";

// SpeechRecognizer error codes that mean "nothing was said", not "broken".
const NO_SPEECH_CODES = new Set([6 /* SPEECH_TIMEOUT */, 7 /* NO_MATCH */]);

export function useTvVoiceInput(
    onTranscript: (text: string) => void,
    _apiBaseUrl?: string,
    opts?: VoiceInputOptions,
): UseVoiceInputResult {
    const [state, setState] = useState<VoiceInputState>("idle");
    const [durationMs, setDurationMs] = useState(0);
    const startedAtRef = useRef(0);
    const turnRef = useRef(0);
    // The turn a running recognition belongs to; abandonTurn/cancel move
    // turnRef on, so a late result from an abandoned turn is dropped.
    const activeTurnRef = useRef(0);
    const userStopRef = useRef(false);
    const onTranscriptRef = useRef(onTranscript);
    useEffect(() => { onTranscriptRef.current = onTranscript; });
    const onNoSpeechRef = useRef(opts?.onNoSpeech);
    useEffect(() => { onNoSpeechRef.current = opts?.onNoSpeech; });
    const langRef = useRef(opts?.lang ?? "auto");
    useEffect(() => { langRef.current = opts?.lang ?? "auto"; }, [opts?.lang]);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const clearTimer = () => {
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    };

    useEffect(() => {
        if (!TvSpeech) return;
        const subs = [
            TvSpeech.addListener("onSpeechStart", () => { /* the mic heard a voice */ }),
            TvSpeech.addListener("onResult", ({ text, diag }) => {
                // numbers only — never the words
                const charCount = String(text ?? "").length;
                console.log(`[useTvVoiceInput] result chars=${charCount} ${diag ?? ""}`);
                clearTimer();
                const clean = String(text ?? "").trim();
                setState("idle");
                if (activeTurnRef.current !== turnRef.current) return; // abandoned
                if (clean) {
                    onTranscriptRef.current(clean);
                } else {
                    onNoSpeechRef.current?.({ userInitiated: userStopRef.current });
                }
            }),
            TvSpeech.addListener("onError", ({ code, diag }) => {
                console.log(`[useTvVoiceInput] error code=${code} ${diag ?? ""}`);
                clearTimer();
                setState("idle");
                if (NO_SPEECH_CODES.has(code)) {
                    onNoSpeechRef.current?.({ userInitiated: userStopRef.current });
                } else {
                    console.warn(`[useTvVoiceInput] speech service error code=${code}`);
                }
            }),
            TvSpeech.addListener("onEnd", () => { clearTimer(); }),
        ];
        return () => { subs.forEach((s) => s.remove()); };
    }, []);

    useEffect(() => () => { clearTimer(); TvSpeech?.cancel().catch(() => {}); }, []);

    const hasPermission = useCallback(async (): Promise<boolean> => {
        if (Platform.OS !== "android") return false;
        return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    }, []);

    const startRecording = useCallback(async (): Promise<boolean> => {
        if (!TvSpeech || !TvSpeech.isAvailable()) return false;
        if (Platform.OS === "android") {
            const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
            if (granted !== PermissionsAndroid.RESULTS.GRANTED) return false;
        }
        turnRef.current += 1;
        activeTurnRef.current = turnRef.current;
        userStopRef.current = false;
        startedAtRef.current = Date.now();
        setDurationMs(0);
        clearTimer();
        timerRef.current = setInterval(() => setDurationMs(Date.now() - startedAtRef.current), 250);
        setState("recording");
        try {
            await TvSpeech.start(tvSpeechLocale(langRef.current));
            return true;
        } catch (e) {
            clearTimer();
            setState("idle");
            console.warn("[useTvVoiceInput] could not start:", String(e));
            return false;
        }
    }, []);

    const stopRecording = useCallback(async (o?: { userInitiated?: boolean }) => {
        console.log(`[useTvVoiceInput] stop requested userInitiated=${o?.userInitiated === true}`);
        userStopRef.current = o?.userInitiated === true;
        if (!TvSpeech) return;
        setState("transcribing");
        await TvSpeech.stop().catch(() => {});
    }, []);

    const cancelRecording = useCallback(async () => {
        turnRef.current += 1;
        clearTimer();
        setState("idle");
        await TvSpeech?.cancel().catch(() => {});
    }, []);

    const abandonTurn = useCallback(() => {
        turnRef.current += 1;
        clearTimer();
        setState("idle");
        TvSpeech?.cancel().catch(() => {});
    }, []);

    return { state, startRecording, stopRecording, cancelRecording, durationMs, abandonTurn, hasPermission };
}
