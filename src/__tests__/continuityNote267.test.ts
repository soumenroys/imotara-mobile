// #267 C: "This conversation is now part of your Emotion History." follows the conversation language.
import { continuityNoteText, CONTINUITY_NOTE_LANGS } from "../lib/chat/continuityNote";

const ALL_22 = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];

describe("#267 C continuity note", () => {
  it("has all 22 languages, each different from English (except English)", () => {
    expect([...CONTINUITY_NOTE_LANGS].sort()).toEqual([...ALL_22].sort());
    for (const l of ALL_22.filter((x) => x !== "en")) {
      expect(continuityNoteText(l)).not.toBe(continuityNoteText("en"));
    }
  });
  it("region tags and unknown languages fall back sensibly", () => {
    expect(continuityNoteText("bn-IN")).toBe(continuityNoteText("bn"));
    expect(continuityNoteText("xx")).toBe("This conversation is now part of your Emotion History.");
    expect(continuityNoteText(undefined)).toBe("This conversation is now part of your Emotion History.");
  });
  it("never says 'AI' in any language", () => {
    for (const l of ALL_22) expect(continuityNoteText(l)).not.toMatch(/\bAI\b/);
  });
});
