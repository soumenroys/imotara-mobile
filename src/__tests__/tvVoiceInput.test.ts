import fs from "fs";
import path from "path";

const ROOT = path.join(__dirname, "..", "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

/**
 * #290 (20 Dec 2026): TV voice = the PHONE recording path (useVoiceInput) with a
 * different mic — a USB webcam/mic when plugged in, else the remote's mic.
 * Phones must be untouched; the TV parts must never log words or keep pictures.
 */
describe("TV voice + self-view (#290)", () => {
    const chat = read("src/screens/ChatScreen.tsx");
    const hook = read("src/hooks/useTvMicInput.ts");
    const av = read("src/lib/audio/av.ts");
    const kt = read("modules/imotara-tv-speech/android/src/main/java/expo/modules/imotaratvspeech/ImotaraTvSpeechModule.kt");
    const selfView = read("src/components/tv/TvSelfView.tsx");

    it("ChatScreen picks the TV hook ONLY on a TV, once per process", () => {
        expect(chat).toMatch(/const useDeviceVoiceInput = Platform\.isTV \? useTvMicInput : useVoiceInput;/);
        expect(chat).toMatch(/const voiceInput = useDeviceVoiceInput\(/);
        expect(chat).not.toMatch(/const voiceInput = useVoiceInput\(/);
    });

    it("the TV hook is the phone hook + a mic choice (same transcription, same quality)", () => {
        expect(hook).toMatch(/const inner = useVoiceInput\(onTranscript, apiBaseUrl, tvOpts\);/);
        expect(hook).toMatch(/setPreferredRecordingInput\(usb\);/);
        for (const line of hook.split("\n").filter((l) => /console\./.test(l))) {
            expect(line).not.toMatch(/\btext\b|transcript/i);
        }
    });

    it("phones never get a preferred input: it starts null and only the TV hook sets it", () => {
        expect(av).toMatch(/let preferredInputUid: string \| null = null;/);
        const setters = [chat, read("src/hooks/useVoiceInput.ts")].filter((s) => /setPreferredRecordingInput/.test(s));
        expect(setters).toHaveLength(0);
    });

    it("forgiving auto-stop is TV-only: phones never pass quietStopMs / noSpeechStopMs", () => {
        expect(chat).not.toMatch(/quietStopMs|noSpeechStopMs/);
        const { TV_QUIET_STOP_MS, TV_NO_SPEECH_STOP_MS } = require("../hooks/useTvMicInput");
        expect(TV_QUIET_STOP_MS).toBeGreaterThanOrEqual(6000);   // longer than a thinking pause
        expect(TV_NO_SPEECH_STOP_MS).toBeGreaterThanOrEqual(10000);
        const voice = read("src/hooks/useVoiceInput.ts");
        // without the TV options a manual turn is still never metered-gated (always uploaded)
        expect(voice).toMatch(/const metered = autoStopOnSilenceRef\.current \|\| quietStopMsRef\.current > 0;/);
        expect(voice).toMatch(/useRef\(opts\?\.quietStopMs \?\? 0\)/);
    });

    it("TV + USB mic records with the plain mic source (the speech source also woke the remote)", () => {
        expect(av).toMatch(/withVoiceSource\(options, preferredInputUid \? "default" : "voice_recognition"\)/);
    });

    it("tvMicKind: USB when a USB mic id exists, else the remote", () => {
        const { tvMicKind } = require("../hooks/useTvMicInput");
        expect(tvMicKind("17")).toBe("usb");
        expect(tvMicKind(null)).toBe("remote");
        expect(tvMicKind(undefined)).toBe("remote");
    });

    it("the native module reads device lists only — no audio, no pictures, no logs", () => {
        expect(kt).not.toMatch(/Log\.[dviwe]\(/);
        expect(kt).not.toMatch(/FileOutputStream|AudioRecord|MediaRecorder|openCamera|ImageReader/);
    });

    it("the self-view is a preview only: never takes a picture or records", () => {
        const code = selfView.split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
        expect(code).not.toMatch(/takePicture|recordAsync|takePictureAsync|onPictureSaved/);
        expect(selfView).toMatch(/<CameraView\b/);
    });
});

describe("TV words — all 22 languages + English", () => {
    const w = require("../lib/tv/tvWords");
    const { LANG_NATIVE_NAMES } = require("../lib/voiceFirst");
    it("keep-talking and self-view note exist everywhere, never 'AI'", () => {
        for (const table of [w.TV_KEEP_TALKING, w.TV_SELF_VIEW_NOTE]) {
            for (const l of LANG_NATIVE_NAMES) {
                expect(table[l.code]).toBeTruthy();
                expect(table[l.code]).not.toMatch(/\bAI\b/);
            }
        }
        for (const l of LANG_NATIVE_NAMES) expect(w.TV_KEEP_TALKING[l.code]).toContain("OK");
        expect(w.tvSelfViewNote("bn-IN")).toBe(w.TV_SELF_VIEW_NOTE.bn);
        expect(w.tvKeepTalking("auto")).toBe(w.TV_KEEP_TALKING.en);
    });
});
