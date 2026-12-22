// #305 (7): the companion dashboard asked for notification permission TWICE.
// Each mount of the dashboard (and each session screen) called
// requestPermissionsAsync() on its own, so leaving and re-opening the
// dashboard raised the system prompt again after the person had said No
// (Android shows it a second time before it stops on its own).
//
// One shared ask for every Connect push-token path:
//   • already granted            → true, no prompt
//   • OS says it can't ask again → false, no prompt
//   • we already asked and the person said No (remembered on the device)
//                                → false, no prompt — they can turn it on in
//                                  device settings; we never nag
//   • otherwise ask ONCE; calls that arrive while the prompt is open share
//     the same answer instead of opening a second prompt.
import AsyncStorage from "@react-native-async-storage/async-storage";

export const CONNECT_PUSH_DECLINED_KEY = "imotara.connect.pushPermissionDeclined.v1";

type NotificationsLike = {
    getPermissionsAsync: () => Promise<{ status: string; canAskAgain?: boolean }>;
    requestPermissionsAsync: () => Promise<{ status: string; canAskAgain?: boolean }>;
};

let inFlight: Promise<boolean> | null = null;

export function ensureConnectPushPermission(Notifications: NotificationsLike): Promise<boolean> {
    if (inFlight) return inFlight;
    inFlight = (async () => {
        try {
            const existing = await Notifications.getPermissionsAsync();
            if (existing.status === "granted") return true;
            if (existing.canAskAgain === false) return false;
            if ((await AsyncStorage.getItem(CONNECT_PUSH_DECLINED_KEY)) === "1") return false;
            const res = await Notifications.requestPermissionsAsync();
            if (res.status === "granted") return true;
            await AsyncStorage.setItem(CONNECT_PUSH_DECLINED_KEY, "1");
            return false;
        } catch {
            return false;
        } finally {
            inFlight = null;
        }
    })();
    return inFlight;
}
