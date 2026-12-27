// 29 Nov 2026: on an iPhone Pro Max in landscape the chat's mood chips sat under the Dynamic Island.
import { readFileSync } from "fs";
import { join } from "path";
const NAV = readFileSync(join(__dirname, "..", "navigation/RootNavigator.tsx"), "utf8");
it("every tab keeps clear of the left/right safe-area edges (landscape notch / island)", () => {
  expect(NAV).toMatch(/sceneStyle: \{\s*backgroundColor: colors\.surfaceSoft, paddingLeft: insets\.left, paddingRight: insets\.right,/);
});

const CHAT = readFileSync(join(__dirname, "..", "screens/ChatScreen.tsx"), "utf8");
const BAR = readFileSync(join(__dirname, "..", "components/chat/ChatInputBar.tsx"), "utf8");
it("any wide screen (iPad, Android tablet, opened foldable) gets the centred chat column — not iPad only", () => {
  expect(CHAT).toContain("const isPad = winWidth >= 768;");
  expect(BAR).toContain("const isPad = useWindowDimensions().width >= 768;");
  // TV (#290) gets its own 64% column first; phones and tablets keep exactly this rule.
  expect(CHAT).toContain('<View style={Platform.isTV ? { flex: 1, width: "64%" } : isPad ? { flex: 1, maxWidth: 700, width: "100%", alignSelf: "center" } : { flex: 1 }}>');
});
