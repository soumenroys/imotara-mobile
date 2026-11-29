// #207 (owner, 29 Nov 2026): the app is NO LONGER mirrored for Arabic/Hebrew/Urdu — its own labels
// are English, so a mirrored screen looked broken. Replies and translated cards set their own
// direction. Whole-screen mirroring returns only once the labels are translated.
// (History: 2026-08-14 this file guarded the toneContext.user.preferredLang path that forced RTL.)

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import AsyncStorage from "@react-native-async-storage/async-storage";
import { I18nManager } from "react-native";
import { readFileSync } from "fs";
import { join } from "path";
import { syncI18nManagerFromStoredSettings } from "../lib/rtl";
import { textIsRtl } from "../lib/lang/rtlLangs";

const STORAGE_KEY = "imotara_settings_v1";
const payload = (preferredLang: string) =>
  JSON.stringify({ toneContext: { user: { name: "", preferredLang }, companion: { enabled: false } } });

describe("#207 no whole-screen mirroring", () => {
  afterEach(async () => {
    await AsyncStorage.clear();
    jest.restoreAllMocks();
  });

  it.each(["ar", "he", "ur", "en", "bn"])("stored %s ⇒ never forces right-to-left", async (lang) => {
    await AsyncStorage.setItem(STORAGE_KEY, payload(lang));
    const allow = jest.spyOn(I18nManager, "allowRTL").mockImplementation(() => {});
    const force = jest.spyOn(I18nManager, "forceRTL").mockImplementation(() => {});
    Object.defineProperty(I18nManager, "isRTL", { value: false, configurable: true });
    await syncI18nManagerFromStoredSettings();
    expect(allow).toHaveBeenCalledWith(false);
    expect(force).not.toHaveBeenCalledWith(true);
    expect(force).not.toHaveBeenCalled(); // already left-to-right: nothing to undo
  });

  it("someone already mirrored by 1.5.8–1.7.7 is reset (takes effect next launch)", async () => {
    await AsyncStorage.setItem(STORAGE_KEY, payload("ar"));
    jest.spyOn(I18nManager, "allowRTL").mockImplementation(() => {});
    const force = jest.spyOn(I18nManager, "forceRTL").mockImplementation(() => {});
    Object.defineProperty(I18nManager, "isRTL", { value: true, configurable: true });
    await syncI18nManagerFromStoredSettings();
    expect(force).toHaveBeenCalledWith(false);
  });

  it("⚠️ a FRESH install (nothing saved) on an Arabic-language phone is also kept left-to-right", async () => {
    const allow = jest.spyOn(I18nManager, "allowRTL").mockImplementation(() => {});
    const force = jest.spyOn(I18nManager, "forceRTL").mockImplementation(() => {});
    Object.defineProperty(I18nManager, "isRTL", { value: true, configurable: true });
    await syncI18nManagerFromStoredSettings();
    expect(allow).toHaveBeenCalledWith(false);
    expect(force).toHaveBeenCalledWith(false);
  });

  it("never throws into app start", async () => {
    jest.spyOn(I18nManager, "allowRTL").mockImplementation(() => { throw new Error("native"); });
    await expect(syncI18nManagerFromStoredSettings()).resolves.toBeUndefined();
  });
});

describe("#207 each message lines up by its own text", () => {
  it("Arabic, Hebrew, Urdu ⇒ right-to-left, by the first letter", () => {
    for (const t of ["أنا متعب اليوم", "אני עייף היום", "میں آج تھکا ہوا ہوں", "  123 😊 مرحبا", "«مرحبا» hello"])
      expect([t, textIsRtl(t)]).toEqual([t, true]);
  });
  it("everything else stays as it was", () => {
    for (const t of ["I'm tired today", "আমি আজ ক্লান্ত", "मैं थका हूँ", "Hello مرحبا", "123 😊", "", null, undefined])
      expect([t, textIsRtl(t as string)]).toEqual([t, false]);
  });
  it("the reply and its follow-up line both use it", () => {
    const page = readFileSync(join(__dirname, "../screens/ChatScreen.tsx"), "utf8");
    expect(page).toContain('textIsRtl(message.text) ? { textAlign: "right", writingDirection: "rtl" } : null');
    expect(page).toContain('textIsRtl(message.followUp) ? { textAlign: "right", writingDirection: "rtl" } : null');
  });
});
