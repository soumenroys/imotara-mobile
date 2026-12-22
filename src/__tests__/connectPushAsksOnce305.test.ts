// #305 (7): the companion dashboard must never raise the notification prompt a
// second time — not while one is open, and not after the person said No.
import * as fs from "fs";
import * as path from "path";

const store: Record<string, string> = {};
jest.mock("@react-native-async-storage/async-storage", () => ({
    getItem: jest.fn(async (k: string) => store[k] ?? null),
    setItem: jest.fn(async (k: string, v: string) => { store[k] = v; }),
}));

import { CONNECT_PUSH_DECLINED_KEY, ensureConnectPushPermission } from "../screens/connect/connectPushPermission";

function fakeNotifications(initial: { status: string; canAskAgain?: boolean }, answer: string) {
    let current = { ...initial };
    const requestPermissionsAsync = jest.fn(async () => {
        await new Promise((r) => setTimeout(r, 5));
        current = { status: answer, canAskAgain: true };
        return current;
    });
    return { getPermissionsAsync: jest.fn(async () => current), requestPermissionsAsync };
}

beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; });

test("two calls while the prompt is open share ONE prompt", async () => {
    const n = fakeNotifications({ status: "undetermined", canAskAgain: true }, "granted");
    const [a, b] = await Promise.all([ensureConnectPushPermission(n), ensureConnectPushPermission(n)]);
    expect(a && b).toBe(true);
    expect(n.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});

test("after a No, re-opening the dashboard never asks again", async () => {
    const n = fakeNotifications({ status: "undetermined", canAskAgain: true }, "denied");
    expect(await ensureConnectPushPermission(n)).toBe(false);
    expect(store[CONNECT_PUSH_DECLINED_KEY]).toBe("1");
    expect(await ensureConnectPushPermission(n)).toBe(false);
    expect(n.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});

test("already granted ⇒ no prompt; canAskAgain=false is not trusted before the first ask", async () => {
    const g = fakeNotifications({ status: "granted" }, "granted");
    expect(await ensureConnectPushPermission(g)).toBe(true);
    expect(g.requestPermissionsAsync).not.toHaveBeenCalled();
    const fresh = fakeNotifications({ status: "denied", canAskAgain: false }, "granted");
    expect(await ensureConnectPushPermission(fresh)).toBe(true);
    expect(fresh.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});

test("ConnectScreen never calls requestPermissionsAsync directly for push", () => {
    const src = fs.readFileSync(path.join(__dirname, "../screens/connect/ConnectScreen.tsx"), "utf8");
    expect(src).not.toMatch(/Notifications\.requestPermissionsAsync\(/);
    expect((src.match(/ensureConnectPushPermission\(Notifications\)/g) ?? []).length).toBe(2);
});
