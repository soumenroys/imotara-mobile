// 🔑 Owner, 29 Nov 2026: the first spoken sentence was mis-heard with the language on "Auto" (Bengali came back
// in Tamil/Telugu script). Ask once, at the first mic tap, which language will be spoken.
import { readFileSync } from "fs";
import { join } from "path";
import { needsVoiceLangChoice, LANG_NATIVE_NAMES, VOICE_FIRST, VOICE_LANG_ASKED_KEY } from "../lib/voiceFirst";
const CHAT = readFileSync(join(__dirname, "..", "screens/ChatScreen.tsx"), "utf8");

describe("ask which language will be spoken — once", () => {
  it("only while no language is chosen and it was never answered", () => {
    expect(needsVoiceLangChoice("auto", null)).toBe(true);
    expect(needsVoiceLangChoice(undefined, null)).toBe(true);
    expect(needsVoiceLangChoice("", null)).toBe(true);
    expect(needsVoiceLangChoice("auto", "1")).toBe(false); // answered (incl. "Mixed / not sure")
    expect(needsVoiceLangChoice("bn", null)).toBe(false);  // a language is already chosen
    expect(VOICE_LANG_ASKED_KEY).toBe("imotara.voiceLangAsked.v1");
  });
  it("offers all 22 languages in their own scripts, and the question + 'mixed' in all 22", () => {
    expect(LANG_NATIVE_NAMES.map((l) => l.code).sort()).toEqual(Object.keys(VOICE_FIRST).sort());
    for (const [l, v] of Object.entries(VOICE_FIRST)) {
      expect(v.whichLang.trim().length, ).toBeGreaterThan(0);
      expect(v.mixedLang.trim().length).toBeGreaterThan(0);
      expect(v.whichLang).not.toMatch(/\bAI\b/);
      void l;
    }
  });
  it("the mic asks BEFORE recording, and only when needed", () => {
    const mic = CHAT.slice(CHAT.indexOf("const handleMicPress = useCallback"), CHAT.indexOf("}, []); // intentional [] — state via voiceStateRef"));
    const ask = mic.indexOf("if (needsVoiceLangRef.current) { setAskVoiceLang(true); return; }");
    expect(ask).toBeGreaterThan(-1);
    expect(ask).toBeLessThan(mic.indexOf("startRecording()"));
  });
  it("never asks before the saved answer has loaded", () => {
    expect(CHAT).toContain('const [voiceLangAsked, setVoiceLangAsked] = useState<string | null>("1");');
    expect(CHAT).toContain("setVoiceLangAsked(get(VOICE_LANG_ASKED_KEY));");
  });
  it("the answer becomes the person's language, is remembered, and the recording then starts", () => {
    const pick = CHAT.slice(CHAT.indexOf("const pickVoiceLang = (code: string | null) => {"), CHAT.indexOf("{/* 🔑 Owner, 29 Nov 2026: asked once"));
    expect(pick).toContain("preferredLang: code as any");
    expect(pick).toContain('void AsyncStorage.setItem(VOICE_LANG_ASKED_KEY, "1")');
    expect(pick).toContain("void handleMicPress();");
  });
});
