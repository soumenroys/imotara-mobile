import fs from "fs";
import path from "path";

const ROOT = path.join(__dirname, "..", "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

/**
 * #290 (20 Dec 2026): on TV, voice goes through the system speech service
 * (the remote's mic). Phones must keep the old record → transcribe path, and
 * the TV path must never log or keep what the person said.
 */
describe("TV voice input wiring (#290)", () => {
    const chat = read("src/screens/ChatScreen.tsx");
    const hook = read("src/hooks/useTvVoiceInput.ts");
    const kt = read("modules/imotara-tv-speech/android/src/main/java/expo/modules/imotaratvspeech/ImotaraTvSpeechModule.kt");

    it("ChatScreen picks the TV hook ONLY on a TV, once per process", () => {
        expect(chat).toMatch(/const useDeviceVoiceInput = Platform\.isTV \? useTvVoiceInput : useVoiceInput;/);
        expect(chat).toMatch(/const voiceInput = useDeviceVoiceInput\(/);
        expect(chat).not.toMatch(/const voiceInput = useVoiceInput\(/);
    });

    it("the TV hook never logs the words", () => {
        // the only console lines are about codes / start failures, never `text`/`clean`
        for (const line of hook.split("\n").filter((l) => /console\./.test(l))) {
            expect(line).not.toMatch(/\btext\b|\bclean\b/);
        }
    });

    it("the native module keeps no audio and logs nothing", () => {
        expect(kt).not.toMatch(/Log\.[dviwe]\(/);
        expect(kt).not.toMatch(/FileOutputStream|AudioRecord|MediaRecorder/);
    });

    it("drops a result that arrives after the turn was abandoned", () => {
        expect(hook).toMatch(/activeTurnRef\.current !== turnRef\.current\) return;/);
        expect(hook).toMatch(/const abandonTurn = useCallback\(\(\) => \{\s*turnRef\.current \+= 1;/);
    });
});
