/**
 * #332 (owner OK 25 Dec 2026) — app side of the Connect gaps.
 */
import { readFileSync } from "fs";
import { join } from "path";

const read = (p: string) => readFileSync(join(__dirname, "..", "..", p), "utf8");
const CONNECT = read("src/screens/connect/ConnectScreen.tsx");

describe("#332 app", () => {
    it("P7: the companion's session screen says 'still here'; the user sees they are not charged", () => {
        expect(CONNECT).toMatch(/\/presence`\), \{\s*method: "POST"/);
        expect(CONNECT).toMatch(/if \(!accessToken \|\| session\.user_id === userId\) return;/);
        expect(CONNECT.match(/setCompanionAway\(d\?\.companion_away === true\)/g)?.length).toBe(3);
        expect(CONNECT).toMatch(/companionAway && isActive && !isConsultantView/);
    });

    it("D2c: a failed options call retries and says so — the Doctor option isn't silently hidden", () => {
        expect(CONNECT).toMatch(/for \(let i = 0; i < 3 && active; i\+\+\)/);
        expect(CONNECT).toMatch(/optionsFailed && \(/);
    });

    it("F7: eligibility required unless family-only (same as web + server)", () => {
        expect(CONNECT).toMatch(/\.\.\.\(!familyOnly \? \["eligibility"\] : \[\]\)/);
    });

    it("F6: sign-out forgets this device's push address first", () => {
        const auth = read("src/auth/AuthContext.tsx");
        const i = auth.indexOf("await forgetPushToken(");
        expect(i).toBeGreaterThan(0);
        expect(i).toBeLessThan(auth.indexOf("await supabase.auth.signOut();"));
        expect(CONNECT).toMatch(/await forgetPushToken\(data\?\.session\?\.access_token\); supabase\.auth\.signOut\(\)/);
        expect(read("src/auth/forgetPushToken.ts")).toMatch(/method: "DELETE"/);
        expect(read("src/auth/forgetPushToken.ts")).not.toMatch(/requestPermissionsAsync/);
    });

    it("F1: family calls ring app-wide; quiet while Family itself is open", () => {
        expect(read("src/navigation/RootNavigator.tsx")).toMatch(/useFamilyRing\(openFamilyCall\);/);
        const ring = read("src/screens/connect/family/familyRing.ts");
        expect(ring).toMatch(/addNotificationReceivedListener/);
        expect(ring).toMatch(/isFamilyScreenOpen\(\)\) return/);
        expect(read("src/screens/connect/family/FamilyModal.tsx")).toMatch(/setFamilyScreenOpen\(visible\)/);
    });

    it("F1: the prompt names the caller when known", () => {
        jest.isolateModules(() => {
            jest.doMock("../lib/supabase/client", () => ({ supabase: {} }));
            jest.doMock("../lib/tv/appAlert", () => ({ appAlert: jest.fn() }));
            const { ringText } = require("../screens/connect/family/familyRing");
            expect(ringText("Asha", "video")).toBe("Asha wants to talk (video call).");
            expect(ringText(undefined, "chat")).toBe("Your family member wants to talk (chat).");
        });
    });

    it("F4: a family-request tap opens Family", () => {
        expect(read("src/navigation/RootNavigator.tsx")).toMatch(/openFamilyCall\(isRequest \? "open" : data!\.call_id!\)/);
        expect(CONNECT).toMatch(/openFamily\(id === "open" \? null : id\)/);
    });

    it("review: sign-out waits at most 4 s for the WHOLE forget step", () => {
        const f = read("src/auth/forgetPushToken.ts");
        expect(f).toMatch(/await Promise\.race\(\[\s*forget\(accessToken\),\s*new Promise<void>\(\(resolve\) => setTimeout\(resolve, LIMIT_MS\)\)/);
    });

    it("review: after a sign-in, someone with family gets their push address back — never a permission prompt", () => {
        const ring = read("src/screens/connect/family/familyRing.ts");
        expect(ring).toMatch(/if \(hasFamily && pushFor\.current !== s\.user\.id\)/);
        expect(ring).toMatch(/getPermissionsAsync\(\);\s*if \(!perm\?\.granted\) return null;/);
        expect(ring).toMatch(/void rememberPushAddress\(s\.access_token, "family"\)/);
        expect(ring).not.toMatch(/requestPermissionsAsync/);
    });

    it("review: a tapped family call is never prompted again", () => {
        expect(read("src/navigation/RootNavigator.tsx")).toMatch(/if \(!isRequest\) markFamilyCallShown\(data!\.call_id!\)/);
        expect(read("src/screens/connect/family/familyRing.ts")).toMatch(/wasFamilyCallShown\(callId\)/);
        const flag = read("src/screens/connect/family/familyScreenFlag.ts");
        expect(flag).not.toMatch(/^import /m);
    });

    it("review: the user is told when the session ended because the companion left", () => {
        expect(CONNECT.match(/if \(d\?\.reason === "companion_left"\) setCompanionLeft\(true\);/g)?.length).toBe(3);
        expect(CONNECT).toMatch(/Minutes you did not use stay in your balance\./);
    });

    it("small fix: a companion gets new-request notifications back after signing in (no prompt)", () => {
        const ring = read("src/screens/connect/family/familyRing.ts");
        expect(ring).toMatch(/if \(companionFor\.current !== s\.user\.id\) \{\s*companionFor\.current = s\.user\.id;\s*void rememberPushAddress\(s\.access_token, "companion"\);/);
        expect(ring).toMatch(/"\/api\/connect\/consultant\/profile"/);
        expect(ring).toMatch(/\{ expo_push_token: pushToken \}/);
    });

    it("small fix: Answer on a prompt whose call has ended says so, never opens a dead call", () => {
        const ring = read("src/screens/connect/family/familyRing.ts");
        expect(ring).toMatch(/void stillOpen\(callId\)\.then\(\(open\) => \{/);
        expect(ring).toMatch(/if \(open === false\) \{\s*appAlert\("Family", CALL_ENDED_TEXT/);
        expect(ring).toMatch(/This call has ended\. You can call them back from Family\./);
    });

    it("small fix: a family call that arrives while the app is open gets no banner on top of the prompt", () => {
        const h = read("src/notifications/checkInReminder.ts");
        expect(h).toMatch(/const inApp = n\?\.request\?\.content\?\.data\?\.type === "family_call";/);
        expect(h).toMatch(/shouldShowBanner: !inApp/);
        expect(h).toMatch(/shouldShowAlert: !inApp/);
    });
});
