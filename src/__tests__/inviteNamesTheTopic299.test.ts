// #299 (owner 21 Dec 2026): the check-in invite shows "About: <topic>" under the question —
// same words and rules as the website (closed topic list, 22 languages, never after a crisis).
import fs from "fs";
import path from "path";
import { INVITE_TOPIC_LEAD, inviteTopicLine } from "../lib/welcome/inviteTopicLine";
import { SESSION_TOPICS, TOPIC_LABELS } from "../lib/welcome/welcomeBackTopic";
import { onLastSessionSaved, writeLastSession } from "../lib/welcome/lastSession";

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "ru", "zh", "ja", "es", "fr", "de", "pt", "id", "he"];
const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", "..", p), "utf8");

describe("#299 the app invite names the topic", () => {
    it("22 languages, every topic", () => {
        expect(Object.keys(INVITE_TOPIC_LEAD).sort()).toEqual([...LANGS].sort());
        for (const l of LANGS) for (const t of SESSION_TOPICS) expect(inviteTopicLine(l, t)!.endsWith(TOPIC_LABELS[l][t])).toBe(true);
        expect(inviteTopicLine("en", "work")).toBe("About: work");
        expect(inviteTopicLine("bn", "work")).toBe("বিষয়: কাজ");
        expect(inviteTopicLine("en", "none")).toBeNull();
        expect(inviteTopicLine("en", null)).toBeNull();
    });

    it("is the same file as the website's (apart from the import and the header line)", () => {
        const webPath = path.join(__dirname, "..", "..", "..", "imotaraapp", "src", "lib", "imotara", "inviteTopicLine.ts");
        if (!fs.existsSync(webPath)) return;
        const body = (s: string) => s.split("\n").filter((l) => !l.startsWith("import") && !l.startsWith("// src/")).join("\n");
        expect(body(read("src/lib/welcome/inviteTopicLine.ts"))).toBe(body(fs.readFileSync(webPath, "utf8")));
    });

    it("the open card hears a saved topic; a crisis clears it", async () => {
        const seen: Array<string | null> = [];
        const off = onLastSessionSaved((s) => seen.push(s.crisis ? null : s.topic));
        await writeLastSession({ threadId: "t1", topic: "work", at: 1, userMessages: 2, crisis: false });
        await writeLastSession({ threadId: "t1", topic: null, at: 2, userMessages: 3, crisis: true });
        off();
        await writeLastSession({ threadId: "t1", topic: "sleep", at: 3, userMessages: 6, crisis: false });
        expect(seen).toEqual(["work", null]);
        const card = read("src/components/imotara/CheckInInviteCard.tsx");
        expect(card).toMatch(/setTopic\(s\.crisis \? null : s\.topic\)/);
        expect(card).toMatch(/s\.threadId !== props\.threadId/);
        expect(read("src/screens/ChatScreen.tsx")).toMatch(/threadId=\{message\.inviteThreadId\}/);
    });
});
