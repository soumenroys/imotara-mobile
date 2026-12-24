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
        expect(outer).toMatch(/if \(!present\) return null;/);
        // first answer is "no" (no blocking lookup yet) ⇒ re-check soon so a real webcam still shows quickly
        expect(outer).toMatch(/setTimeout\(\(\) => setPresent\(cameraPresent\(\)\), 1000\)/);
    });
});
