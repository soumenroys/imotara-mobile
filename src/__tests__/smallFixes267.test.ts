// #267 A, B, H, #214b ③ — wiring checks (the screens are too large to render in jest).
import fs from "fs";
import path from "path";
import { syncDotState, SYNC_BEHIND_AFTER_MS } from "../lib/chat/syncDot";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

describe("#267 B sync dot with cloud backup off", () => {
  const old = [{ isSynced: false, timestamp: 0 }];
  it("an old unsynced message is 'behind' only while backup is on", () => {
    expect(syncDotState(old, null, SYNC_BEHIND_AFTER_MS + 1, true)).toBe("behind");
    expect(syncDotState(old, null, SYNC_BEHIND_AFTER_MS + 1, false)).toBe("ok");
    expect(syncDotState(old, "failed", SYNC_BEHIND_AFTER_MS + 1, false)).toBe("ok");
  });
  it("the default (no 4th argument) behaves as before", () => {
    expect(syncDotState(old, null, SYNC_BEHIND_AFTER_MS + 1)).toBe("behind");
  });
  it("History shows the backup-off line instead of the countdown", () => {
    const h = read("screens/HistoryScreen.tsx");
    expect(h).toContain("{!cloudBackupOn ? (");
    // #364: the words live in the History en.json; the backup-off branch shows that key.
    const i = h.indexOf("{!cloudBackupOn ? (");
    expect(h.slice(i, i + 300)).toContain("{t.backupOffNote}");
    expect(read("lib/lang/screenText/history/en.json")).toContain("Cloud backup is off — your chats stay on this phone.");
  });
});

describe("#267 A 'Back to chat' after a purchase", () => {
  it("the sheet calls onBackToChat; Settings goes to Chat; the plan panel closes", () => {
    expect(read("components/imotara/UpgradeSheet.tsx")).toContain("onClose(); onBackToChat?.();");
    expect(read("screens/SettingsScreen.tsx")).toContain('onBackToChat={() => navigation.navigate("Chat")}');
    expect(read("components/imotara/PlanSupportQuickPanel.tsx")).toContain("onBackToChat={onClose}");
  });
});

describe("#267 H + #214b ③ chat header", () => {
  const chat = read("screens/ChatScreen.tsx");
  it("the 🔔 sheet is phone-sized on wide screens", () => {
    const i = chat.indexOf('testID="capsule-bell-sheet"');
    expect(chat.slice(i, i + 600)).toContain("winWidth >= 768 ? { width: 440");
  });
  it("the ⓘ card uses the approved strings in the chat language, not on TV", () => {
    expect(chat).toContain('testID="why-different-card"');
    expect(chat).toContain("const t = getDifferentStrings(chatSurface);");
    expect(chat).toContain("{!Platform.isTV && (");
  });
});
