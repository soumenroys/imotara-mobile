// 29 Nov 2026: on an iPhone Pro Max in landscape the chat's mood chips sat under the Dynamic Island.
import { readFileSync } from "fs";
import { join } from "path";
const NAV = readFileSync(join(__dirname, "..", "navigation/RootNavigator.tsx"), "utf8");
it("every tab keeps clear of the left/right safe-area edges (landscape notch / island)", () => {
  expect(NAV).toContain("sceneStyle: { backgroundColor: colors.surfaceSoft, paddingLeft: insets.left, paddingRight: insets.right },");
});
