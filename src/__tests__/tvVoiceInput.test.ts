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

// #290 (20 Dec): TV remote focus — buttons and text boxes show where the remote is, popups can be
// entered and left. Every piece is TV-only so phones and tablets are untouched.
describe("TV remote focus (phones untouched)", () => {
    const fs = require("fs");
    const path = require("path");
    const root = path.join(__dirname, "..", "..");
    const patch = fs.readFileSync(path.join(root, "patches", "react-native+0.88.1.patch"), "utf8");

    it("the React Native patch only adds TV-gated focus rings", () => {
        const added = patch.split("\n").filter((l: string) => l.startsWith("+") && !l.startsWith("+++"));
        const code = added.map((l: string) => l.slice(1).trim()).filter((l: string) => l && !l.startsWith("//"));
        // every state change and style use sits behind Platform.isTV
        expect(patch).toMatch(/if \(Platform\.isTV\) \{\n-.*\n\+\s*this\.setState\(\{imotaraTvFocused: true\}\)/);
        expect(patch).toMatch(/if \(Platform\.isTV\) \{\n-.*\n\+\s*this\.setState\(\{imotaraTvFocused: false\}\)/);
        expect(patch).toMatch(/if \(Platform\.isTV\) \{\s*\n\+\s*setImotaraTvFocused\(true\)/);
        expect(code.join("\n")).toMatch(/Platform\.isTV && this\.state\.imotaraTvFocused === true/);
        expect(code.join("\n")).toMatch(/Platform\.isTV && imotaraTvFocused/);
        expect(code.join("\n")).toMatch(/\.\.\.\(Platform\.isTV \? \{onFocus, onBlur\} : null\)/);
        // only these two files are patched
        const files = patch.split("\n").filter((l: string) => l.startsWith("diff --git")).length;
        expect(files).toBe(2);
    });

    it("tvFocus helpers are empty objects off TV", () => {
        const src = fs.readFileSync(path.join(root, "src", "lib", "tv", "tvFocus.ts"), "utf8");
        expect(src).toMatch(/tvNotFocusable[^=]*= Platform\.isTV[\s\S]*?: \{\};/);
        expect(src).toMatch(/tvFirstFocus[^=]*= Platform\.isTV \? \{ hasTVPreferredFocus: true \} : \{\};/);
    });

    it("sign-in popups keep their backdrop out of the remote's way and start on a button", () => {
        for (const f of ["EmailSignInSheet.tsx", "SignInPrompt.tsx"]) {
            const src = fs.readFileSync(path.join(root, "src", "auth", f), "utf8");
            expect(src).toMatch(/<Pressable style=\{styles\.backdrop\} onPress=\{\w+\} \{\.\.\.tvNotFocusable\}>/);
            expect(src).toContain("{...tvFirstFocus}");
        }
        const sheet = fs.readFileSync(path.join(root, "src", "auth", "EmailSignInSheet.tsx"), "utf8");
        // hand-wired arrows exist only on TV
        expect(sheet).toMatch(/if \(!Platform\.isTV\) return;/);
        const wired = sheet.match(/nextFocus(Up|Down): tvArrowTags/g) ?? [];
        expect(wired.length).toBeGreaterThanOrEqual(5);
        for (const m of sheet.matchAll(/\{\.\.\.\(([^?]+)\? \{ nextFocus/g)) expect(m[1]).toMatch(/^Platform\.isTV && /);
    });
});

/**
 * #290 (20 Dec 2026): QR sign-in — the TV shows a code, the phone signs in any way
 * (Google included) and approves; the TV gets a one-time sign-in. Phones untouched.
 */
describe("TV sign-in with the phone (QR)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { TV_PHONE_SIGN_IN, tvPhoneSignInWords } = require("../lib/tv/tvWords");
    const screen = read("src/components/tv/TvPhoneSignIn.tsx");
    const app = read("App.tsx");
    const prompt = read("src/auth/SignInPrompt.tsx");
    const settings = read("src/screens/SettingsScreen.tsx");
    const auth = read("src/auth/AuthContext.tsx");
    const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];

    it("every word is written for all 22 languages + English", () => {
        const keys = Object.keys(TV_PHONE_SIGN_IN.en);
        for (const l of LANGS) {
            expect(TV_PHONE_SIGN_IN[l]).toBeDefined();
            for (const k of keys) expect(String(TV_PHONE_SIGN_IN[l][k]).trim().length).toBeGreaterThan(0);
        }
        expect(tvPhoneSignInWords("xx")).toBe(TV_PHONE_SIGN_IN.en);
        expect(tvPhoneSignInWords("bn-IN")).toBe(TV_PHONE_SIGN_IN.bn);
    });

    it("the screen is mounted only on a TV", () => {
        expect(app).toMatch(/\{Platform\.isTV \? <TvPhoneSignIn \/> : null\}/);
    });

    it("the Google buttons open it only on a TV; phones keep Google", () => {
        expect(prompt).toMatch(/Platform\.isTV \? \([\s\S]{0,400}openTvPhoneSignIn\(\)/);
        expect(prompt).toMatch(/onPress=\{handleGoogle\}/);
        expect(settings).toMatch(/onPress=\{Platform\.isTV \? \(\) => openTvPhoneSignIn\(\) : async \(\) => \{ try \{ await signInWithGoogle\(\)/);
    });

    it("signs in with the one-time token, and never logs a code or token", () => {
        expect(auth).toMatch(/verifyOtp\(\{ token_hash: tokenHash, type: "email" \}\)/);
        const logs = screen.match(/console\.(log|warn|error)\([^)]*\)/g) ?? [];
        for (const l of logs) expect(l).not.toMatch(/userCode|deviceCode|tokenHash|token_hash|qrPng/);
    });
});

/**
 * #290 (owner 20 Dec 2026): the forest spirit in the TV's Talk circle — mouth follows the voice,
 * still while the mic is live, phones untouched.
 */
describe("TV forest spirit", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const lvl = require("../lib/tv/tvTalkLevel");
    const av = read("src/lib/audio/av.ts");
    const tts = read("src/lib/tts/mobileTTS.ts");
    const spirit = read("src/components/tv/TvSpirit.tsx");

    it("loudness ⇒ mouth: silence closed, loud open, quiet voices still move", () => {
        expect(lvl.rmsOf([])).toBe(0);
        expect(lvl.rmsOf([0.5, -0.5])).toBeCloseTo(0.5);
        expect(lvl.mouthFromLevel(0.001, 0.3).mouth).toBe(0);
        expect(lvl.mouthFromLevel(0.3, 0.3).mouth).toBe(2);
        expect(lvl.mouthFromLevel(0.1, 0.3).mouth).toBe(1);
        // a quiet voice: the peak adapts, so the mouth still opens
        let peak = 0.05, opened = false;
        for (let i = 0; i < 30; i++) { const r = lvl.mouthFromLevel(0.04, peak); peak = r.peak; if (r.mouth === 2) opened = true; }
        expect(opened).toBe(true);
    });

    it("never moves while listening (TV drops speech if it draws then)", () => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { spiritFrame } = require("../components/tv/TvSpirit");
        expect(spiritFrame("listening", 2, true)).toBe(0);
        expect(spiritFrame("speaking", 2, false)).toBe(2);
        expect(spiritFrame("idle", 2, false)).toBe(0);
        expect(spiritFrame("thinking", 0, true)).toBe(3);
        expect(spirit).toMatch(/if \(phase === "listening"\) \{ setBlink\(false\); return; \}/);
    });

    it("loudness is read only on a TV, only for replies, numbers only", () => {
        expect(av).toMatch(/if \(initial\.tvTalkLevel && Platform\.isTV\) sound\.startTalkLevel\(\);/);
        expect((tts.match(/tvTalkLevel: true/g) ?? []).length).toBe(2);
        expect(av).not.toMatch(/console\.\w+\([^)]*frames/);
    });
});

/** #290 (owner 20 Dec 2026): TV idle ⇒ fresh screen, chat stays in History. */
describe("TV idle clear", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { shouldIdleClear, TV_IDLE_CLEAR_MS } = require("../hooks/useTvIdleClear");
    const chat = read("src/screens/ChatScreen.tsx");

    it("clears only after 2 quiet minutes, never while busy or with nothing said", () => {
        expect(TV_IDLE_CLEAR_MS).toBe(120_000);
        expect(shouldIdleClear(120_000, 0, false, true)).toBe(true);
        expect(shouldIdleClear(119_000, 0, false, true)).toBe(false);
        expect(shouldIdleClear(999_000, 0, true, true)).toBe(false);   // talking / waiting / speaking
        expect(shouldIdleClear(999_000, 0, false, false)).toBe(false); // only the greeting on screen
    });

    it("is TV only and uses '+ New' (history kept), never a delete", () => {
        expect(chat).toMatch(/useTvIdleClear\(\{\n\s+enabled: Platform\.isTV,/);
        const block = chat.slice(chat.indexOf("useTvIdleClear({"), chat.indexOf("useTvIdleClear({") + 700);
        expect(block).toMatch(/startNewThread\(\)/);
        expect(block).not.toMatch(/clearHistory|deleteThread|deleteFromHistory/);
    });
});

/** #290 (owner 20 Dec 2026): mock-up C — the voice-first TV screen, a second mode beside B. */
describe("TV voice-first screen (mode C)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { parseTvScreenMode } = require("../lib/tv/tvScreenMode");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { TV_VOICE_FIRST, tvVoiceFirstWords } = require("../lib/tv/tvWords");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { tvReplyFit, tvCrisisLine, TV_REPLY_BOX } = require("../components/tv/TvVoiceFirst");
    const chat = read("src/screens/ChatScreen.tsx");
    const settings = read("src/screens/SettingsScreen.tsx");
    const nav = read("src/navigation/RootNavigator.tsx");
    const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];

    it("starts in chat + picture (B); only 'voice' switches to C", () => {
        expect(parseTvScreenMode(null)).toBe("chat");
        expect(parseTvScreenMode("junk")).toBe("chat");
        expect(parseTvScreenMode("voice")).toBe("voice");
        expect(parseTvScreenMode("chat")).toBe("chat");
    });

    it("has every word in all 22 languages", () => {
        for (const l of LANGS) {
            const w = TV_VOICE_FIRST[l];
            expect(w).toBeTruthy();
            for (const k of ["wholeChat", "youSaid", "voiceFirst", "setting", "modeChat", "modeVoice"]) {
                expect(typeof w[k]).toBe("string");
                expect(w[k].trim().length).toBeGreaterThan(0);
            }
        }
        expect(tvVoiceFirstWords("bn-IN")).toBe(TV_VOICE_FIRST.bn);
        expect(tvVoiceFirstWords("xx")).toBe(TV_VOICE_FIRST.en);
    });

    it("reply text shrinks to fit the box, never past 18, and fits the room it is given", () => {
        const H = TV_REPLY_BOX.height - 36;
        expect(tvReplyFit("a".repeat(40), H).size).toBe(42);
        const mid = tvReplyFit("word ".repeat(40), H);
        expect(mid.size).toBeLessThan(42);
        expect(mid.size).toBeGreaterThanOrEqual(20);
        const huge = tvReplyFit("word ".repeat(400), H);
        expect(huge.size).toBe(18);
        for (const len of [20, 80, 160, 260, 400, 900]) {
            const f = tvReplyFit("x".repeat(len), H);
            expect(f.lines * f.size * 1.3).toBeLessThanOrEqual(H + 0.01);
        }
        // Chinese / Japanese letters are wider ⇒ smaller for the same length
        expect(tvReplyFit("你".repeat(60), H).size).toBeLessThan(tvReplyFit("a".repeat(60), H).size);
    });

    it("always shows a help line when numbers exist", () => {
        const line = tvCrisisLine({ emergency: { label: "Emergency", contact: "112" }, primary: [{ label: "Tele-MANAS", contact: "14416" }] });
        expect(line).toContain("112");
        expect(line).toContain("14416");
    });

    it("is TV only, and the phone screen is untouched", () => {
        expect(chat).toMatch(/const tvVoiceOn = Platform\.isTV && tvScreenMode === "voice" && !tvWholeChat;/);
        expect(chat).toMatch(/\{tvVoiceOn && tvVoiceView \? \(?\s*<TvVoiceFirst/);
        expect(settings).toMatch(/\{Platform\.isTV \? \(\(\) => \{\s+const tvW = tvVoiceFirstWords/);
        expect(nav).toMatch(/Platform\.isTV && tvVoiceVisible \? \{ display: "none" as const \} : \{\}/);
    });

    it("the crisis card is never hidden on the voice-first screen", () => {
        const view = chat.slice(chat.indexOf("const tvVoiceView"), chat.indexOf("const tvVoiceView") + 2000);
        expect(view).toMatch(/detectMobileCrisisTier\(/);
        // shown from the person's own message, even before a reply arrives
        expect(view).toMatch(/if \(u && !\(answered && b && dismissedCrisisCards\.has\(b\.id\)\)\) \{/);
    });
});

/** #290 (owner 20 Dec 2026): Urdu in Nastaliq on the TV — the TV has no Nastaliq font of its own. */
describe("TV Urdu font (Nastaliq)", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { isUrduText, tvUrduStyle, __setTvUrduLoadedForTest, TV_URDU_LINE } = require("../lib/tv/tvUrduFont");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { tvReplyFit, TV_REPLY_BOX } = require("../components/tv/TvVoiceFirst");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Platform } = require("react-native");

    it("the font and its licence are bundled", () => {
        const ttf = fs.statSync(path.join(process.cwd(), "assets/fonts/NotoNastaliqUrdu.ttf"));
        expect(ttf.size).toBeGreaterThan(500_000);
        expect(read("assets/fonts/NotoNastaliqUrdu-OFL.txt")).toMatch(/SIL Open Font License/);
        expect(read("App.tsx")).toMatch(/void loadTvUrduFont\(\)/);
    });

    it("knows Urdu from Arabic", () => {
        expect(isUrduText("آپ کیسے ہیں؟")).toBe(true);          // Urdu letters ک ی ہ
        expect(isUrduText("میں ٹھیک ہوں")).toBe(true);
        expect(isUrduText("كيف حالك؟")).toBe(false);            // Arabic ك ي
        expect(isUrduText("كيف حالك؟", "ur")).toBe(true);        // Urdu setting + right-to-left text
        expect(isUrduText("hello", "ur")).toBe(false);
        expect(isUrduText("", "ur")).toBe(false);
    });

    it("never touches phones, and only Urdu text on a TV", () => {
        const was = Platform.isTV;
        __setTvUrduLoadedForTest(true);
        try {
            Object.defineProperty(Platform, "isTV", { value: false, configurable: true });
            expect(tvUrduStyle("آپ کیسے ہیں؟", 20)).toBeNull();
            Object.defineProperty(Platform, "isTV", { value: true, configurable: true });
            expect(tvUrduStyle("آپ کیسے ہیں؟", 20)).toEqual({ fontFamily: "NotoNastaliqUrdu", lineHeight: 40, fontWeight: "normal" });
            expect(tvUrduStyle("كيف حالك؟", 20)).toBeNull();
            expect(tvUrduStyle("আমি ভালো আছি", 20, "ur")).toBeNull();
            __setTvUrduLoadedForTest(false);
            expect(tvUrduStyle("آپ کیسے ہیں؟", 20)).toBeNull(); // not loaded ⇒ system font, as before
        } finally {
            Object.defineProperty(Platform, "isTV", { value: was, configurable: true });
            __setTvUrduLoadedForTest(false);
        }
    });

    it("taller Nastaliq lines still fit the voice-first box", () => {
        const H = TV_REPLY_BOX.height - 48;
        for (const len of [20, 80, 160, 300, 700]) {
            const f = tvReplyFit("ک".repeat(len), H, TV_REPLY_BOX.width, TV_URDU_LINE);
            expect(f.lines * f.size * TV_URDU_LINE).toBeLessThanOrEqual(H + 0.01);
        }
    });

    it("every Urdu style goes through the TV-only helper", () => {
        for (const f of ["src/screens/ChatScreen.tsx", "src/components/chat/ChatInputBar.tsx", "src/components/tv/TvVoiceFirst.tsx", "src/components/tv/TvSidePanel.tsx"]) {
            const src = read(f);
            expect(src).not.toMatch(/fontFamily: TV_URDU_FONT|"NotoNastaliqUrdu"/);
            expect(src).toMatch(/tvUrduStyle\(/);
        }
    });
});
