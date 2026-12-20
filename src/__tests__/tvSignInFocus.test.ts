// #290 (owner 20 Dec): on a TV, chat ••• → "Sign in" must land ON "Sign in with your phone"
// (it opened Settings at the top with the button off-screen and nothing focused). Phones unchanged.
import fs from "fs";
import path from "path";
import { TV_SIGNIN_FOCUS } from "../lib/tv/tvPhoneSignInBus";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const CHAT = read("screens/ChatScreen.tsx");
const SETTINGS = read("screens/SettingsScreen.tsx");

describe("TV sign-in focus", () => {
  it("chat menu passes the focus id on a TV only; phones still open Settings plainly", () => {
    expect(TV_SIGNIN_FOCUS).toBe("tv_signin");
    expect(CHAT).toContain('if (Platform.isTV) navigation.navigate("Settings", { focus: TV_SIGNIN_FOCUS });');
    expect(CHAT).toContain('else navigation.navigate("Settings");');
  });
  it("Settings scrolls to the button and gives it TV focus once", () => {
    expect(SETTINGS).toContain("if (Platform.isTV && focusId === TV_SIGNIN_FOCUS)");
    expect(SETTINGS).toContain('handleSearchSelect("plan", TV_SIGNIN_FOCUS);');
    expect(SETTINGS).toContain("<View ref={itemRef(TV_SIGNIN_FOCUS)} collapsable={false}>");
    expect(SETTINGS).toContain("hasTVPreferredFocus={Platform.isTV && tvSignInFocus}");
    expect(SETTINGS).toContain("setTimeout(() => setTvSignInFocus(false), 2000)");
  });
  it("after signing in from Settings, a TV goes back to the chat (signed-out → signed-in only, Settings in front)", () => {
    expect(SETTINGS).toContain("const tvWasSignedOut = React.useRef(!accessToken);");
    expect(SETTINGS).toContain("if (!Platform.isTV || !wasOut || !accessToken) return;");
    expect(SETTINGS).toContain("if (navigation.isFocused?.() === false) return;");
    expect(SETTINGS).toContain('navigation.navigate("Chat");');
  });
});

