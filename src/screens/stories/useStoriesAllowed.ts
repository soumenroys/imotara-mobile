// #364 (owner 31 Dec 2026): Stories in the app — shown only when the website says it is switched on
// (/api/stories/on → { on: true }), exactly like the website's ☰ tile. Phones/iPad: a ☰ tile; TV: a bottom-bar tab.
// Asking sends no personal data and never makes a guest account (#352).
import { useEffect, useState } from "react";
import { buildApiUrl } from "../../config/api";

export function isStoriesOnReply(body: unknown): boolean {
    return !!body && typeof body === "object" && (body as { on?: unknown }).on === true;
}

export function useStoriesAllowed(): boolean {
    const [ok, setOk] = useState(false);
    useEffect(() => {
        let live = true;
        fetch(buildApiUrl("/api/stories/on"))
            .then((r) => (r.ok ? r.json() : null))
            .then((b) => { if (live) setOk(isStoriesOnReply(b)); })
            .catch(() => { if (live) setOk(false); });
        return () => { live = false; };
    }, []);
    return ok;
}
