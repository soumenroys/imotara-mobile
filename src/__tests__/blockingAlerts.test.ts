// UX-18: informational failures became non-blocking toasts, but a few alerts
// must stay modal. This test guards the ones we deliberately kept, so a future
// "convert the remaining alerts" sweep cannot silently downgrade them.
//
// The rule: an alert stays blocking when missing it would leave the user with a
// false belief about their data (a delete that did not happen), or when it asks
// the user to make an irreversible choice.

import fs from "fs";
import { withEnglishWords } from "./settingsWordsInEnglish";
import path from "path";

const read = (rel: string) =>
    fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

describe("alerts that must stay blocking", () => {
    const settings = withEnglishWords(read("screens/SettingsScreen.tsx"));
    const trends = read("screens/TrendsScreen.tsx");

    it("keeps the remote-delete failure paths as modal alerts", () => {
        // The success path shows appAlert("Done", "Remote data has been deleted.").
        // If the failure path were a toast the user could miss, they would walk
        // away believing their synced data is gone when it is not.
        expect(settings).toContain(
            'appAlert("Error", "Could not delete remote data. Please try again.");',
        );
        expect(settings).toContain(
            'appAlert("Error", "Could not reach the server. Please try again.");',
        );
    });

    it("keeps irreversible confirmations as modal alerts", () => {
        // #364: the words moved to screenText/trends/en.json; the calls must still be modal appAlerts.
        expect(trends).toContain("appAlert(t.journalDeleteTitle, t.cannotUndo, [");
        expect(trends).toContain("appAlert(t.futureDeleteTitle, t.cannotUndo, [");
        const en = JSON.parse(read("lib/lang/screenText/trends/en.json"));
        expect(en.journalDeleteTitle).toBe("Delete entry?");
        expect(en.futureDeleteTitle).toBe("Delete this letter?");
        expect(en.cannotUndo).toBe("This cannot be undone.");
    });
});

describe("informational failures are toasts, not alerts", () => {
    const settings = withEnglishWords(read("screens/SettingsScreen.tsx"));
    const trends = read("screens/TrendsScreen.tsx");

    it.each([
        ["SettingsScreen", "Export unavailable"],
        ["SettingsScreen", "Export failed"],
        ["TrendsScreen", "Nothing to export"],
    ])("%s no longer raises an alert titled %s", (screen, title) => {
        const src = screen === "SettingsScreen" ? settings : trends;
        expect(src).not.toContain(`appAlert("${title}"`);
    });

    it("every screen that calls notify() also mounts a Toast to receive it", () => {
        for (const [name, src] of [["SettingsScreen", settings], ["TrendsScreen", trends]] as const) {
            if (!/\bnotify\(/.test(src)) continue;
            expect(src).toMatch(/<Toast ref=\{toastRef\}\s*\/>/);
            expect(src).toContain("useRef<ToastHandle>(null)");
        }
    });
});
