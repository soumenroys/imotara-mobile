// #185 voice first (owner, 28 Nov 2026) — the app's message box, same words and rules as the website.
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { VOICE_FIRST, getVoiceFirstStrings, initialInputMode, voiceReadAloudOn, INPUT_MODE_KEY, VOICE_READ_ALOUD_KEY } from "../lib/voiceFirst";

const src = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");
const CHAT = src("screens/ChatScreen.tsx");
const BAR = src("components/chat/ChatInputBar.tsx");
const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "ru", "zh", "ja", "es", "fr", "de", "pt", "id", "he"];

describe("#185 words — 22 languages, the same as the website", () => {
  it("every language has every label, none empty", () => {
    expect(Object.keys(VOICE_FIRST).sort()).toEqual([...LANGS].sort());
    for (const l of LANGS) for (const v of Object.values(VOICE_FIRST[l])) expect(v.trim().length).toBeGreaterThan(0);
  });
  it("no 'AI' anywhere the person reads", () => {
    for (const l of LANGS) for (const v of Object.values(VOICE_FIRST[l])) expect(v).not.toMatch(/\bAI\b/);
  });
  it("a regional code falls to its language, an unknown one to English", () => {
    expect(getVoiceFirstStrings("bn-IN").tap).toBe(VOICE_FIRST.bn.tap);
    expect(getVoiceFirstStrings("xx").tap).toBe(VOICE_FIRST.en.tap);
    expect(getVoiceFirstStrings(null).tap).toBe(VOICE_FIRST.en.tap);
  });
  const web = join(__dirname, "../../../imotaraapp/src/lib/imotara/voiceFirstStrings.ts");
  (existsSync(web) ? it : it.skip)("…and the website file has exactly the same words and rules", () => {
    const w = readFileSync(web, "utf8");
    const a = src("lib/voiceFirst.ts");
    expect(a.slice(a.indexOf("export type InputMode"))).toBe(w.slice(w.indexOf("export type InputMode")));
  });
});

describe("#185 rules", () => {
  it("voice by default where the microphone can work; a saved choice always wins", () => {
    expect(initialInputMode({ saved: null, speechSupported: true, lang: "bn" })).toBe("voice");
    expect(initialInputMode({ saved: "type", speechSupported: true, lang: "bn" })).toBe("type");
    expect(initialInputMode({ saved: "voice", speechSupported: true, lang: "pa" })).toBe("voice");
  });
  it("typing stays the default for Punjabi and Odia, and when online transcription is off", () => {
    expect(initialInputMode({ saved: null, speechSupported: true, lang: "pa" })).toBe("type");
    expect(initialInputMode({ saved: null, speechSupported: true, lang: "or" })).toBe("type");
    expect(initialInputMode({ saved: null, speechSupported: false, lang: "en" })).toBe("type");
  });
  it("the speaker is on unless switched off", () => {
    expect(voiceReadAloudOn(null)).toBe(true);
    expect(voiceReadAloudOn("1")).toBe(true);
    expect(voiceReadAloudOn("0")).toBe(false);
  });
});

describe("#185 wiring in the chat screen", () => {
  it("the mode and the speaker are read with the other settings (one list, re-read on focus)", () => {
    const loader = CHAT.slice(CHAT.indexOf("const loadChatSettings = useCallback"), CHAT.indexOf("setRelationshipBackdrop(get("));
    expect(loader).toContain("INPUT_MODE_KEY,");
    expect(loader).toContain("VOICE_READ_ALOUD_KEY,");
    expect(loader).toContain("setSavedInputMode(get(INPUT_MODE_KEY));");
    expect(INPUT_MODE_KEY).toBe("imotara.inputMode.v1");
    expect(VOICE_READ_ALOUD_KEY).toBe("imotara.voiceMode.readAloud.v1");
  });
  it("the microphone counts as available only with online transcription on", () => {
    expect(CHAT).toContain("speechSupported: voiceCloudTranscription,");
    expect(CHAT).toContain("voiceFirst={voiceCloudTranscription ? {");
  });
  it("in voice mode speaking sends — through the Auto-send path, after the confirm question if that is on", () => {
    expect(CHAT).toContain('if (voiceAutoSendRef.current || inputModeRef.current === "voice") {');
    // confirm still comes first, hands-free still comes before both
    const t = CHAT.slice(CHAT.indexOf("const onTranscript = useCallback"));
    expect(t.indexOf("if (handsfreeRef.current)")).toBeLessThan(t.indexOf("const deliver = () =>"));
    expect(t.indexOf("const deliver = () =>")).toBeLessThan(t.indexOf("if (voiceConfirmRef.current)"));
  });
  it("in voice mode replies are read aloud unless the speaker is off — the same speakMessage as before", () => {
    // 13 Dec 2026: the same rule, now in shouldReadReplyAloud — shared with Option A's early speech.
    expect(CHAT).toContain('return handsfreeRef.current || autoRead === "1" || (inputModeRef.current === "voice" && voiceReadAloudRef.current);');
    expect(CHAT).toContain("if ((await shouldReadReplyAloud()) && botMessage.text) {");
    expect(CHAT).toContain("if (!(await shouldReadReplyAloud())) return null;");
  });
  it("automatic reading says 'voice not available' once per language per session; a speaker tap still says it every time", () => {
    // 13 Dec 2026: the once-only notice moved into autoNoVoiceNotice, shared by BOTH automatic paths
    // (speakReplyIfEnabled and Option A's early speech) — same words, same guard.
    const helper = CHAT.slice(CHAT.indexOf("const autoNoVoiceNotice = (l: string) => {"));
    const body = helper.slice(0, helper.indexOf("};"));
    expect(body).toContain("if (noVoiceToldRef.current.has(l)) return;");
    expect(body).toContain("noVoiceToldRef.current.add(l);");
    const auto = CHAT.slice(CHAT.indexOf("const speakReplyIfEnabled = async ("));
    expect(auto.slice(0, auto.indexOf("mapUserEmotionForTTS(emotion),"))).toContain("() => autoNoVoiceNotice(l),");
    expect(CHAT).toContain("onUnavailable: () => autoNoVoiceNotice(l),");
    // the two manual (tap) paths are untouched: plain toast, no once-only guard
    expect(CHAT.match(/noVoiceToldRef\.current\.has/g)).toHaveLength(1);
    expect(CHAT.match(/toastRef\.current\?\.show\("Voice not available for this language/g)).toHaveLength(3);
  });
  it("leaving voice while recording stops the microphone; every switch is counted", () => {
    expect(CHAT).toContain('if (m === "type" && voiceStateRef.current === "recording") void handleMicPress();');
    expect(CHAT).toContain('void tallyFunnel(m === "voice" ? "input_mode_voice" : "input_mode_type");');
  });
});

describe("#185 the message box", () => {
  it("the voice panel shows only while the box is empty, and its big button is the same mic handler", () => {
    expect(BAR).toContain('const voicePanelShown = !!voiceFirst && voiceFirst.mode === "voice" && !input.trim();');
    const panel = BAR.slice(BAR.indexOf("{voicePanelShown && voiceFirst ? ("), BAR.indexOf("{/* Text field */}"));
    expect(panel).toContain("onPress={onMicPress}");
    expect(panel).toContain('onPress={() => voiceFirst.onChooseMode("type")}');
    expect(panel).toContain("onPress={voiceFirst.onToggleReadAloud}");
  });
  it("RTL button order follows the language WITHOUT double-flipping an app already laid out right-to-left", () => {
    expect(BAR).toContain("const voiceRowReversed = !!voiceFirst && voiceFirst.rtl !== I18nManager.isRTL;");
    expect(BAR).toContain('flexDirection: voiceRowReversed ? "row-reverse" : "row"');
    expect(BAR).not.toContain('flexDirection: voiceFirst.rtl ? "row-reverse"');
  });
  it("29 Nov layout: voice panel is ONE row — type · big mic · speaker", () => {
    const panel = BAR.slice(BAR.indexOf("{voicePanelShown && voiceFirst ? ("), BAR.indexOf("{/* Text field */}"));
    expect(panel).toContain('flexDirection: voiceRowReversed ? "row-reverse" : "row", alignItems: "center", justifyContent: "center", gap: 32');
    expect(panel).not.toContain("marginTop: 8 }}>"); // the old second line of buttons
  });
  it("29 Nov layout A: the mic is INSIDE the box; ONE round button — waveform (talk out loud) when empty, send arrow with text", () => {
    const field = BAR.slice(BAR.indexOf("{/* Text field */}"), BAR.indexOf("{/* ONE round button"));
    expect(field).toContain("<TextInput"); // the box…
    expect(field).toContain("{/* Mic button — INSIDE the box"); // …holds the dictation mic (speak, then edit)
    expect(field).toContain('"Start voice input"'); // its screen-reader words are unchanged
    expect(BAR).toContain('voiceFirst && voiceFirst.mode === "type" && !input.trim() && voiceState === "idle" ? (');
    expect(BAR).toContain('<MaterialCommunityIcons name="waveform"');
    expect(BAR).toContain('accessibilityLabel="Send message"');
    expect(BAR).not.toContain("{voiceFirst.strings.useVoice}</Text>"); // no capsule line under the box
  });
  it("from typing, one tap back to voice", () => {
    expect(BAR).toContain('onPress={() => voiceFirst.onChooseMode("voice")}');
  });
});
