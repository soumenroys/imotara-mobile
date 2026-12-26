// #334: the "✨ Stars" tab shows only when the server says THIS account may see Your stars
// (same rule as the website menu: /api/astro/access — internal accounts now, everyone once "on").
// Phones/tablets only for now: TV comes in the update after (owner 26 Dec: check every TV size first).
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { buildApiUrl } from "../../config/api";

// #334 TV (owner 26 Dec 2026, option A): TVs too — the page has a remote-friendly layout there.
export function starsTabPossible(_isTV: boolean = Platform.isTV === true): boolean {
    return true;
}

export function useStarsAllowed(token: string | null): boolean {
    const [ok, setOk] = useState(false);
    useEffect(() => {
        if (!token || !starsTabPossible()) { setOk(false); return; }
        let live = true;
        fetch(buildApiUrl("/api/astro/access"), { headers: { Authorization: `Bearer ${token}` } })
            .then((r) => { if (live) setOk(r.ok); })
            .catch(() => { if (live) setOk(false); });
        return () => { live = false; };
    }, [token]);
    return ok;
}
