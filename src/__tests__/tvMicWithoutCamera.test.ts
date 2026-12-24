// #290 (owner 20 Dec 2026): before the TV release — "if there is no camera, or someone only
// plugs a USB microphone in, it must detect it and work. Camera if possible, else the mic."
import * as fs from "fs";
import * as path from "path";
import { isDeadMic, DEAD_MIC_DB } from "../hooks/useVoiceInput";
import { tvMicKind, TV_DEAD_MIC_MS } from "../hooks/useTvMicInput";
import { TV_NO_MIC, tvNoMic } from "../lib/tv/tvWords";

const src = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];

describe("TV microphone without a camera", () => {
    it("a USB mic is used whether or not a camera exists; otherwise the remote", () => {
        expect(tvMicKind("11")).toBe("usb");
        expect(tvMicKind(null)).toBe("remote");
        const hook = src("hooks/useTvMicInput.ts");
        expect(hook).not.toMatch(/hasCamera/); // mic choice never depends on the camera
        expect(hook).toMatch(/usbMicId\(\)/);   // read fresh at every Talk press (plug in any time)
    });

    it("native USB mic search accepts a plain USB mic and a USB headset, not only webcams", () => {
        const kt = fs.readFileSync(path.join(__dirname, "../../modules/imotara-tv-speech/android/src/main/java/expo/modules/imotaratvspeech/ImotaraTvSpeechModule.kt"), "utf8");
        expect(kt).toMatch(/TYPE_USB_DEVICE/);
        expect(kt).toMatch(/TYPE_USB_HEADSET/);
    });
});

describe("dead microphone (remote without a mic, nothing plugged in)", () => {
    it("only pure digital silence counts — a quiet room never does", () => {
        expect(isDeadMic([])).toBe(false);                       // device does not meter ⇒ cannot tell
        expect(isDeadMic([-160, -160, -160, -160])).toBe(false); // too few readings
        expect(isDeadMic([-160, -160, -160, -160, -160])).toBe(true);
        expect(isDeadMic([-160, -160, -160, -160, -95])).toBe(false);   // any real noise ⇒ a mic is there
        expect(isDeadMic(Array(20).fill(-70))).toBe(false);             // quiet room
        expect(DEAD_MIC_DB).toBeLessThanOrEqual(-100);
    });

    it("TV gives up after 4 s, phones never (no deadMicMs passed)", () => {
        expect(TV_DEAD_MIC_MS).toBe(4000);
        expect(src("hooks/useTvMicInput.ts")).toMatch(/deadMicMs: TV_DEAD_MIC_MS/);
        const v = src("hooks/useVoiceInput.ts");
        expect(v).toMatch(/useRef\(opts\?\.deadMicMs \?\? 0\)/);
        expect(v).toMatch(/deadMicMsRef\.current > 0 &&/);
        // the dead-mic turn says why instead of the generic alert
        expect(v.indexOf("onDeadMicRef.current?.()")).toBeLessThan(v.lastIndexOf('"Couldn\'t transcribe"'));
        expect(src("screens/ChatScreen.tsx")).toMatch(/onDeadMic: handleDeadMic/);
    });

    it("the hint exists in all 22 languages + English, in their own words", () => {
        for (const l of LANGS) {
            expect(TV_NO_MIC[l]?.length).toBeGreaterThan(20);
            if (l !== "en") expect(TV_NO_MIC[l]).not.toBe(TV_NO_MIC.en);
            expect(TV_NO_MIC[l]).toMatch(/USB/);
        }
        expect(tvNoMic("bn-IN")).toBe(TV_NO_MIC.bn);
        expect(tvNoMic("xx")).toBe(TV_NO_MIC.en);
    });
});

describe("camera that will not open", () => {
    it("hides the circle instead of showing black, and retries after re-plug", () => {
        const s = src("components/tv/TvSelfView.tsx");
        expect(s).toMatch(/onMountError=\{\(e\) => onCameraError\(/);
        expect(s).toMatch(/const onCameraError = [\s\S]*?setFailed\(true\)/);
        // owner's TV 20 Dec: first start after re-plug fails ⇒ retried up to 3 times with a fresh view
        expect(s).toMatch(/if \(attempt < CAMERA_RETRIES\)/);
        expect(s).toMatch(/CAMERA_RETRIES = 15;/);
        expect(s).toMatch(/CAMERA_RETRY_MS = 4000;/);
        expect(s).toMatch(/<CameraView key=\{attempt\}/);
        // camera gone ⇒ the live view unmounts, so a re-plug starts fresh (failed/attempt reset) — 24 Dec split
        expect(s).toMatch(/if \(!present\) \{[\s\S]*?\}\s*return <TvSelfViewLive/);
        expect(s).toMatch(/if \(failed \|\| !perm\?\.granted\) return null;/);
    });
});

describe("Talk pressed while the microphone is still opening (owner's TV: 2–8 s)", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { tvTalkPhase } = require("../components/tv/TvSidePanel");
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { TV_ONE_MOMENT } = require("../lib/tv/tvWords");
    it("shows 'One moment…' until the mic is really open, then listening", () => {
        expect(tvTalkPhase("idle", false, false, true)).toBe("starting");
        expect(tvTalkPhase("recording", false, false, true)).toBe("listening");
        expect(tvTalkPhase("idle", false, false)).toBe("idle"); // phones / not starting: unchanged
    });
    it("'One moment…' exists in all 22 languages + English", () => {
        for (const l of LANGS) expect(TV_ONE_MOMENT[l]).toMatch(/…$/);
    });
    it("a second OK while starting is ignored (no second recording)", () => {
        const s = src("hooks/useTvMicInput.ts");
        expect(s).toMatch(/if \(startingRef\.current\) return false;/);
        expect(s).toMatch(/finally \{\s*startingRef\.current = false;\s*setStarting\(false\);/);
        expect(src("screens/ChatScreen.tsx").match(/voiceInput\.starting === true/g)?.length).toBe(2);
    });
});
