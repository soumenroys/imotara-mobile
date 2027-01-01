// #361 step 28: is the server's tokens switch on? (false until it answers, and whenever it can't be asked —
// so the app looks exactly as before unless the switch is really on.)
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { onTokensOnChange, tokensOn } from "./tokenStatus";

export function useTokensOn(): boolean {
    const [on, setOn] = useState(false);
    useEffect(() => {
        let alive = true;
        const ask = () => { void tokensOn().then((v) => { if (alive) setOn(v); }); };
        ask();
        const sub = AppState.addEventListener("change", (s) => { if (s === "active") ask(); });
        const off = onTokensOnChange((v) => { if (alive) setOn(v); }); // #361 step 30: sign-in changes it
        return () => { alive = false; sub.remove(); off(); };
    }, []);
    return on;
}
