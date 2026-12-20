import fs from "fs";
import path from "path";

const plugin = require("../../plugins/withAndroidTv");

const ROOT = path.join(__dirname, "..", "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");

/**
 * Why this exists — 20 Dec 2026 (#290): on the Google TV emulator and on the
 * owner's own Haier TV the phone app ran, but the TV home screen did not list
 * it (no LEANBACK_LAUNCHER, no banner). Play also refuses a TV release without
 * both. The phone launcher entry must stay exactly as it is.
 */

const manifest = () => ({
    manifest: {
        $: { "xmlns:android": "http://schemas.android.com/apk/res/android" },
        application: [
            {
                $: { "android:name": ".MainApplication" },
                activity: [
                    {
                        $: { "android:name": ".MainActivity" },
                        "intent-filter": [
                            {
                                action: [{ $: { "android:name": "android.intent.action.MAIN" } }],
                                category: [{ $: { "android:name": "android.intent.category.LAUNCHER" } }],
                            },
                            {
                                action: [{ $: { "android:name": "android.intent.action.VIEW" } }],
                                category: [{ $: { "android:name": "android.intent.category.BROWSABLE" } }],
                            },
                        ],
                    },
                ],
            },
        ],
    },
});

const cats = (f: any) => (f.category || []).map((c: any) => c.$["android:name"]);

describe("the Android TV plugin (#290)", () => {
    it("is registered in app.json", () => {
        const app = JSON.parse(read("app.json"));
        expect(app.expo.plugins).toContain("./plugins/withAndroidTv");
    });

    it("declares leanback as OPTIONAL so phones still see the app on Play", () => {
        const out = plugin.addTvSupport(manifest());
        const f = out.manifest["uses-feature"].find((x: any) => x.$["android:name"] === "android.software.leanback");
        expect(f.$["android:required"]).toBe("false");
    });

    it("adds the TV launcher entry next to the phone launcher entry", () => {
        const out = plugin.addTvSupport(manifest());
        const [launcher, view] = out.manifest.application[0].activity[0]["intent-filter"];
        expect(cats(launcher)).toEqual([
            "android.intent.category.LAUNCHER",
            "android.intent.category.LEANBACK_LAUNCHER",
        ]);
        // the deep-link filter is not touched
        expect(cats(view)).toEqual(["android.intent.category.BROWSABLE"]);
    });

    it("sets the TV banner and the banner file exists at 320×180", () => {
        const out = plugin.addTvSupport(manifest());
        expect(out.manifest.application[0].$["android:banner"]).toBe("@drawable/tv_banner");
        const png = fs.readFileSync(path.join(ROOT, plugin.BANNER_SRC));
        // PNG IHDR: width at byte 16, height at byte 20 (big-endian)
        expect(png.readUInt32BE(16)).toBe(320);
        expect(png.readUInt32BE(20)).toBe(180);
    });

    it("is idempotent (running prebuild twice adds nothing twice)", () => {
        const once = plugin.addTvSupport(manifest());
        const twice = plugin.addTvSupport(once);
        expect(cats(twice.manifest.application[0].activity[0]["intent-filter"][0])).toHaveLength(2);
        expect(twice.manifest["uses-feature"]).toHaveLength(1);
    });

    it("fails loudly if prebuild ever stops producing a launcher activity", () => {
        const m = manifest();
        m.manifest.application[0].activity[0]["intent-filter"] = [];
        expect(() => plugin.addTvSupport(m)).toThrow(/MAIN\/LAUNCHER/);
    });
});
