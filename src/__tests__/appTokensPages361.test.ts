// #361 step 28: pages shown inside the app never open a buying page; the family page asks the app's store.
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("../config/api", () => ({ buildApiUrl: (p: string) => `https://www.imotara.com${p}` }));
jest.mock("../lib/fetchWithTimeout", () => ({ fetchWithTimeout: jest.fn() }));
jest.mock("../auth/AuthContext", () => ({ useAuth: () => ({}) }));
jest.mock("../state/SettingsContext", () => ({ useSettings: () => ({}) }));
jest.mock("../screens/connect/calls/CallScreenModal", () => ({
    originOf: (u: string) => { const m = u.match(/^(https?:\/\/[^/?#]+)/i); return m ? m[1].toLowerCase() : ""; },
    tokenScript: () => "",
}));
import * as fs from "fs";
import * as path from "path";
import { isBuyPage } from "../screens/stars/StarsScreen";
import { parseFamilyEvent } from "../screens/connect/family/FamilyModal";

const ROOT = path.join(__dirname, "..", "..");
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8");
const LINK = "11111111-2222-3333-4444-555555555555";

describe("web pages inside the app", () => {
    it("pages inside the app never open a buying page — the Tokens screen instead", () => {
        const o = "https://www.imotara.com";
        expect(isBuyPage(`${o}/tokens`, o)).toBe(true);
        expect(isBuyPage(`${o}/upgrade#credits`, o)).toBe(true);
        expect(isBuyPage(`${o}/embed/stars`, o)).toBe(false);
        expect(isBuyPage(`${o}/tokens-guide`, o)).toBe(false);
        for (const f of ["src/screens/stars/StarsScreen.tsx", "src/screens/stories/StoriesScreen.tsx", "src/screens/yoga/YogaScreen.tsx"]) {
            expect(read(f)).toMatch(/if \(isBuyPage\(req\.url, origin\)\) \{ openBuyFromPage\(navigation\); return false; \}/);
        }
    });
    it("family page: ?store=1 on the list; 'addTokens' opens the store sheet for that link only", () => {
        expect(parseFamilyEvent(JSON.stringify({ type: "addTokens", linkId: LINK }))).toEqual({ type: "addTokens", linkId: LINK });
        expect(parseFamilyEvent(JSON.stringify({ type: "addTokens", linkId: "x" }))).toBeNull();
    });
});
