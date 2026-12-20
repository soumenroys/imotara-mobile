// Voice input on Android TV / Google TV (board #290, 20 Dec 2026).
//
// Same shape as useVoiceInput (UseVoiceInputResult) so the chat screen does not
// care which one it has. Instead of recording audio and uploading it to
// /api/voice/transcribe, it asks the TV's speech service for the words — a TV
// has no microphone of its own; the remote's mic is reached only this way
// (proven on the owner's Haier TV, 20 Dec).
//
// What the owner's TV taught us (20 Dec, numbers from its log):
//   • the remote's voice reaches the TV 2–4 s AFTER the mic opens — words spoken
//     earlier are lost ⇒ the person is GUIDED: tvStage "wait" → "speak" (sound is
//     arriving, onAudio) → "hearing" (a voice is heard, onSpeechStart);
//   • the speech service ends a turn ~1 s into ANY pause and ignores every
//     "wait longer" setting ⇒ people who pause were cut off. So a turn is made of
//     ROUNDS: when a round ends with words and the person has not pressed OK,
//     the next round starts by itself (back to "wait"), and the words are joined.
//     The turn is sent when the person presses OK, after 2 quiet rounds in a row
//     (nobody there), or at the round / time cap.
//
// ⛔ Text only: no audio is stored, nothing is uploaded by this hook, no words
// are logged (counts only).
import { useCallback, useEffect, useRef, useState } from "react";
import { PermissionsAndroid, Platform } from "react-native";
import { TvSpeech } from "../../modules/imotara-tv-speech";
import { tvSpeechLocale } from "../lib/tv/tvSpeechLang";
import type { TvVoiceStage, UseVoiceInputResult, VoiceInputOptions, VoiceInputState } from "./useVoiceInput";

// SpeechRecognizer error codes that mean "nothing was said", not "broken".
const NO_SPEECH_CODES = new Set([6 /* SPEECH_TIMEOUT */, 7 /* NO_MATCH */]);
// When to say "Speak now" (owner's TV, 20 Dec, 6 rounds measured): the remote's voice reaches
// the TV 2.2–2.4 s after a warm round starts, and ~1 s after "ready" on a cold first round.
// The level-moving signal (onAudio) fired at ~0.25 s — far too early — so it is NOT used.
// Late is safe, early loses words: speak = max(ready + 2.3 s, 2.6 s) after the round starts.
export const TV_SPEAK_AFTER_READY_MS = 2300;
export const TV_SPEAK_MIN_MS = 2600;
// If the TV never says "ready", say "speak" anyway after this long.
export const TV_SPEAK_FALLBACK_MS = 6000;
// Only OK ends a turn — except when nobody has spoken for this many rounds in a row.
export const TV_SILENT_ROUNDS_END = 2;

/** ms after the round started at which to say "Speak now", given when "ready" came. */
export function tvSpeakDelay(readyAfterStartMs: number): number {
    return Math.max(readyAfterStartMs + TV_SPEAK_AFTER_READY_MS, TV_SPEAK_MIN_MS);
}
// A turn never runs on for ever.
export const TV_MAX_ROUNDS = 12;
export const TV_MAX_TURN_MS = 90_000;

/** Joins the words of each round into one message. */
export function joinRounds(parts: readonly string[]): string {
    return parts.map((p) => p.trim()).filter(Boolean).join(" ");
}

export function useTvVoiceInput(
    onTranscript: (text: string) => void,
    _apiBaseUrl?: string,
    opts?: VoiceInputOptions,
): UseVoiceInputResult {
    const [state, setState] = useState<VoiceInputState>("idle");
    const [tvStage, setTvStage] = useState<TvVoiceStage | null>(null);
    const [durationMs, setDurationMs] = useState(0);
    const startedAtRef = useRef(0);
    const turnRef = useRef(0);
    // The turn a running recognition belongs to; abandonTurn/cancel move
    // turnRef on, so a late result from an abandoned turn is dropped.
    const activeTurnRef = useRef(0);
    const userStopRef = useRef(false);
    const partsRef = useRef<string[]>([]);
    const roundsRef = useRef(0);
    const roundStartRef = useRef(0);
    const silentRoundsRef = useRef(0);
    const onTranscriptRef = useRef(onTranscript);
    useEffect(() => { onTranscriptRef.current = onTranscript; });
    const onNoSpeechRef = useRef(opts?.onNoSpeech);
    useEffect(() => { onNoSpeechRef.current = opts?.onNoSpeech; });
    const langRef = useRef(opts?.lang ?? "auto");
    useEffect(() => { langRef.current = opts?.lang ?? "auto"; }, [opts?.lang]);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const speakFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearTimer = () => {
        if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    };
    const clearSpeakFallback = () => {
        if (speakFallbackRef.current) { clearTimeout(speakFallbackRef.current); speakFallbackRef.current = null; }
    };

    // One listening round. The turn's state stays "recording" across rounds.
    const startRound = useCallback(async (): Promise<boolean> => {
        if (!TvSpeech) return false;
        roundsRef.current += 1;
        roundStartRef.current = Date.now();
        setTvStage("wait");
        clearSpeakFallback();
        speakFallbackRef.current = setTimeout(() => {
            setTvStage((s) => (s === "wait" ? "speak" : s));
        }, TV_SPEAK_FALLBACK_MS);
        try {
            await TvSpeech.start(tvSpeechLocale(langRef.current));
            return true;
        } catch (e) {
            console.warn("[useTvVoiceInput] could not start:", String(e));
            return false;
        }
    }, []);

    // The turn is over: hand the joined words to the chat (or say "nothing heard").
    const finishTurn = useCallback(() => {
        clearTimer();
        clearSpeakFallback();
        setTvStage(null);
        setState("idle");
        const text = joinRounds(partsRef.current);
        partsRef.current = [];
        if (activeTurnRef.current !== turnRef.current) return; // abandoned
        if (text) onTranscriptRef.current(text);
        else onNoSpeechRef.current?.({ userInitiated: userStopRef.current });
    }, []);

    useEffect(() => {
        if (!TvSpeech) return;
        const subs = [
            TvSpeech.addListener("onReady", () => {
                const sinceStart = Date.now() - roundStartRef.current;
                clearSpeakFallback();
                speakFallbackRef.current = setTimeout(() => {
                    setTvStage((s) => (s === "wait" ? "speak" : s));
                }, Math.max(0, tvSpeakDelay(sinceStart) - sinceStart));
            }),
            TvSpeech.addListener("onSpeechStart", () => {
                clearSpeakFallback();
                setTvStage("hearing");
            }),
            TvSpeech.addListener("onResult", ({ text, diag }) => {
                // numbers only — never the words
                const charCount = String(text ?? "").length;
                console.log(`[useTvVoiceInput] result chars=${charCount} round=${roundsRef.current} ${diag ?? ""}`);
                if (activeTurnRef.current !== turnRef.current) return; // abandoned
                const clean = String(text ?? "").trim();
                if (clean) { partsRef.current.push(clean); silentRoundsRef.current = 0; }
                else silentRoundsRef.current += 1;
                const more =
                    !userStopRef.current &&
                    silentRoundsRef.current < TV_SILENT_ROUNDS_END &&
                    roundsRef.current < TV_MAX_ROUNDS &&
                    Date.now() - startedAtRef.current < TV_MAX_TURN_MS;
                if (more) {
                    void startRound().then((ok) => { if (!ok) finishTurn(); });
                } else {
                    finishTurn();
                }
            }),
            TvSpeech.addListener("onError", ({ code, diag }) => {
                console.log(`[useTvVoiceInput] error code=${code} round=${roundsRef.current} ${diag ?? ""}`);
                if (activeTurnRef.current !== turnRef.current) return; // abandoned
                if (!NO_SPEECH_CODES.has(code)) {
                    console.warn(`[useTvVoiceInput] speech service error code=${code}`);
                    finishTurn(); // broken, not quiet: end with whatever was heard (never throws words away)
                    return;
                }
                // Quiet round. Owner 20 Dec: it must NOT end while he is still talking — only OK ends
                // the turn; the exception is TV_SILENT_ROUNDS_END quiet rounds in a row (nobody there).
                silentRoundsRef.current += 1;
                const more =
                    !userStopRef.current &&
                    silentRoundsRef.current < TV_SILENT_ROUNDS_END &&
                    roundsRef.current < TV_MAX_ROUNDS &&
                    Date.now() - startedAtRef.current < TV_MAX_TURN_MS;
                if (more) void startRound().then((ok) => { if (!ok) finishTurn(); });
                else finishTurn();
            }),
        ];
        return () => { subs.forEach((s) => s.remove()); };
    }, [finishTurn, startRound]);

    useEffect(() => () => { clearTimer(); clearSpeakFallback(); TvSpeech?.cancel().catch(() => {}); }, []);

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
        partsRef.current = [];
        roundsRef.current = 0;
        silentRoundsRef.current = 0;
        startedAtRef.current = Date.now();
        setDurationMs(0);
        clearTimer();
        timerRef.current = setInterval(() => setDurationMs(Date.now() - startedAtRef.current), 250);
        setState("recording");
        const ok = await startRound();
        if (!ok) {
            clearTimer();
            clearSpeakFallback();
            setTvStage(null);
            setState("idle");
        }
        return ok;
    }, [startRound]);

    // OK pressed: end the current round; its words (if any) arrive as onResult and the
    // turn is sent with everything heard so far.
    const stopRecording = useCallback(async (o?: { userInitiated?: boolean }) => {
        console.log(`[useTvVoiceInput] stop requested userInitiated=${o?.userInitiated === true} round=${roundsRef.current}`);
        userStopRef.current = o?.userInitiated === true;
        if (!TvSpeech) return;
        clearSpeakFallback();
        setTvStage(null);
        setState("transcribing");
        await TvSpeech.stop().catch(() => {});
    }, []);

    const cancelRecording = useCallback(async () => {
        turnRef.current += 1;
        partsRef.current = [];
        clearTimer();
        clearSpeakFallback();
        setTvStage(null);
        setState("idle");
        await TvSpeech?.cancel().catch(() => {});
    }, []);

    const abandonTurn = useCallback(() => {
        turnRef.current += 1;
        partsRef.current = [];
        clearTimer();
        clearSpeakFallback();
        setTvStage(null);
        setState("idle");
        TvSpeech?.cancel().catch(() => {});
    }, []);

    return { state, tvStage, startRecording, stopRecording, cancelRecording, durationMs, abandonTurn, hasPermission };
}
