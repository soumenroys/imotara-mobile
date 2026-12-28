// #358 (owner 28 Dec 2026: free, ☰ menu, voice guided): "Yoga & mudras" shows in the phone ☰ menu only when
// the website says it is switched on (/api/yoga/on → { on: true }), exactly like the website's ☰ row.
// Asking sends no personal data and never makes a guest account (#352).
// Owner 29 Dec 2026 (option A): TV too — there it is a "Yoga" tab in the TV bottom bar (next to Stars).
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { buildApiUrl } from "../../config/api";

/** Phones and iPad: the ☰ row. TV: a tab in the bottom bar. Both follow the website's switch. */
export function yogaMenuPossible(_isTV: boolean = Platform.isTV === true): boolean {
    return true;
}

export function isYogaOnReply(body: unknown): boolean {
    return !!body && typeof body === "object" && (body as { on?: unknown }).on === true;
}

export function useYogaAllowed(): boolean {
    const [ok, setOk] = useState(false);
    useEffect(() => {
        if (!yogaMenuPossible()) { setOk(false); return; }
        let live = true;
        fetch(buildApiUrl("/api/yoga/on"))
            .then((r) => (r.ok ? r.json() : null))
            .then((b) => { if (live) setOk(isYogaOnReply(b)); })
            .catch(() => { if (live) setOk(false); });
        return () => { live = false; };
    }, []);
    return ok;
}
