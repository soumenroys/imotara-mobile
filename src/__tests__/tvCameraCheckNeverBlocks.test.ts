// 24 Dec 2026, owner's Haier TV: Imotara opened to an empty grey screen. The TV's camera service
// was stuck, cameraIdList never returned, and hasCamera() asked it on the JS thread ⇒ the first
// chat render froze. These guards keep the camera lookup off the calling thread for good.
import * as fs from "fs";
import * as path from "path";

const kt = fs.readFileSync(
    path.join(__dirname, "../../modules/imotara-tv-speech/android/src/main/java/expo/modules/imotaratvspeech/ImotaraTvSpeechModule.kt"),
    "utf8",
);
const selfView = fs.readFileSync(path.join(__dirname, "../components/tv/TvSelfView.tsx"), "utf8");

function hasCameraBody(): string {
    const start = kt.indexOf('Function("hasCamera")');
    expect(start).toBeGreaterThan(-1);
    const end = kt.indexOf("\n    }\n", start); // the Function's own closing brace
    return kt.slice(start, end);
}

describe("TV camera check never blocks the app", () => {
    it("cameraIdList is read only inside a background thread", () => {
        const body = hasCameraBody();
        const thread = body.indexOf("Thread(");
        const lookup = body.indexOf("cameraIdList");
        expect(thread).toBeGreaterThan(-1);
        expect(lookup).toBeGreaterThan(thread); // the lookup sits inside the thread, not before it
        expect(body).toMatch(/compareAndSet\(false, true\)/); // one lookup at a time — a stuck service holds one thread only
        expect(body).toMatch(/isDaemon = true/);
    });

    it("the answer is returned at once from the last lookup", () => {
        expect(hasCameraBody().trimEnd().endsWith("lastHasCamera")).toBe(true);
        expect(kt).toMatch(/@Volatile private var lastHasCamera = false/);
    });

    it("the camera library is touched only once a camera is present", () => {
        const outer = selfView.slice(selfView.indexOf("function TvSelfViewAndroid"), selfView.indexOf("function TvSelfViewLive"));
        expect(outer).not.toMatch(/cam\.use|cam\.CameraView|useCameraPermissions/);
        expect(outer).toMatch(/if \(!present\) \{\s*if \(!portTip\) return null;/); // no camera ⇒ nothing, or only the port tip
        // first answer is "no" (no blocking lookup yet) ⇒ re-check soon so a real webcam still shows quickly
        expect(outer).toMatch(/setTimeout\(check, 1000\)/);
    });
});

// Owner 24 Dec 2026 (after his Haier TV needed another USB port): hide the black circle until the
// picture is ready, and tell the person to try another port when the TV never offers the webcam.
describe("TV webcam: no black circle, and the USB port tip", () => {
    const w = require("../lib/tv/tvWords");
    const { LANG_NATIVE_NAMES } = require("../lib/voiceFirst");

    it("the port tip exists in every language, names USB, never says 'AI'", () => {
        expect(LANG_NATIVE_NAMES.length).toBe(22);
        for (const l of LANG_NATIVE_NAMES) {
            const t = w.TV_CAMERA_PORT_TIP[l.code];
            expect(t).toBeTruthy();
            expect(t).toContain("USB");
            expect(t).not.toMatch(/\bAI\b/);
        }
        expect(w.tvCameraPortTip("bn-IN")).toBe(w.TV_CAMERA_PORT_TIP.bn);
        expect(w.tvCameraPortTip("auto")).toBe(w.TV_CAMERA_PORT_TIP.en);
    });

    it("the webcam is spotted from the USB list, never from the camera service", () => {
        const start = kt.indexOf('Function("usbCameraPlugged")');
        expect(start).toBeGreaterThan(-1);
        const body = kt.slice(start, kt.indexOf("\n    }\n", start));
        expect(body).toMatch(/USB_SERVICE/);
        expect(body).toMatch(/USB_CLASS_VIDEO/);
        expect(body).not.toMatch(/cameraIdList|CAMERA_SERVICE|openDevice/); // lists only, opens nothing
    });

    it("the tip waits longer than a re-plugged webcam needs to start (~25 s)", () => {
        const m = selfView.match(/PORT_TIP_AFTER_MS = (\d+);/);
        expect(Number(m?.[1])).toBeGreaterThanOrEqual(30000);
        expect(selfView).toMatch(/if \(p \|\| !usbCameraPlugged\(\)\) \{ unofferedSince\.current = null; setPortTip\(false\); return; \}/);
    });

    it("a spinner covers the circle until the camera is ready (10 s at the latest), and again on each retry", () => {
        // 🔴 24 Dec: opacity 0 on the camera's parent froze the picture (white blur) on the owner's TV
        const live = selfView.slice(selfView.indexOf("function TvSelfViewLive"));
        const circle = live.slice(live.indexOf("return ("));
        expect(circle).not.toMatch(/<View style=\{\{[^}]*opacity/); // no View around the camera is faded
        expect(circle).toMatch(/\{ready \? null : \([\s\S]*?<ActivityIndicator/);
        expect(circle.indexOf("<ActivityIndicator")).toBeGreaterThan(circle.indexOf("<CameraView")); // drawn ON TOP
        expect(selfView).toMatch(/onCameraReady=\{\(\) => setReady\(true\)\}/);
        expect(selfView).toMatch(/SHOW_ANYWAY_MS = 10000;/);
        expect(selfView).toMatch(/setAttempt\(\(n\) => n \+ 1\); setReady\(false\);/);
    });
});
