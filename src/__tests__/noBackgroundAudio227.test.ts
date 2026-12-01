/**
 * #227 (1 Dec 2026): Apple REJECTED iPhone 1.7.7 under guideline 2.5.4 — "The app declares support for audio
 * in the UIBackgroundModes key, but we are unable to play any audible content when the app is running in the
 * background." Imotara reads replies aloud only while it is open.
 *
 * The flag came from expo-audio's config plugin, whose `enableBackgroundPlayback` DEFAULTS TO TRUE and was
 * applied without ever being listed in app.json. We told Apple we would remove it — these tests keep it gone.
 */
import fs from "fs";
import path from "path";

const root = path.join(__dirname, "..", "..");

describe("#227 no background audio mode", () => {
  it("app.json configures expo-audio with background playback OFF", () => {
    const plugins: unknown[] = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8")).expo.plugins;
    // ⚠️ app.json once listed expo-audio TWICE — the second entry (mic text only) re-added the background mode.
    const entries = plugins.filter((p) => p === "expo-audio" || (Array.isArray(p) && p[0] === "expo-audio"));
    expect(entries).toHaveLength(1);
    const audio = entries[0] as [string, Record<string, unknown>] | undefined;
    expect(Array.isArray(audio)).toBe(true);
    expect(audio![1].enableBackgroundPlayback).toBe(false);
    expect(audio![1].enableBackgroundRecording ?? false).toBe(false);
    // The plugin also writes the microphone text — it must stay the one we wrote, never the library default.
    expect(String(audio![1].microphonePermission)).toMatch(/^Imotara uses the microphone/);
  });

  it("no infoPlist entry declares a background mode by hand", () => {
    const ios = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8")).expo.ios ?? {};
    expect(ios.infoPlist?.UIBackgroundModes).toBeUndefined();
  });

  it("spoken replies never ask to keep playing in the background", () => {
    const src = fs.readFileSync(path.join(root, "src/lib/tts/mobileTTS.ts"), "utf8");
    expect(src).not.toMatch(/staysActiveInBackground:\s*true/);
  });
});
