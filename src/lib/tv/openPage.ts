// #368 (31 Dec 2026): Android TV has no web browser — WebBrowser.openBrowserAsync() did NOTHING on the Google TV
// emulator (Crisis & safety, Privacy Policy, Terms). On the TV these pages open inside the app instead
// (TvPageHost, Back closes it). Phones and tablets keep the in-app browser sheet.
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";

type Listener = (url: string) => void;
const listeners = new Set<Listener>();

export function subscribeTvPages(fn: Listener): () => void {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
}

/** Open an Imotara web page: inside the app on the TV, in the browser sheet everywhere else. */
export function openPage(url: string): void {
    if (Platform.isTV && listeners.size > 0) { listeners.forEach((l) => l(url)); return; }
    void WebBrowser.openBrowserAsync(url).catch(() => {});
}
