// #290 (owner 20 Dec 2026, picked option E): the forest spirit in the TV's Talk circle.
//  · speaking  → mouth follows the loudness of Imotara's voice (tvTalkLevel); if no loudness
//                arrives (device voice), a gentle talking rhythm instead
//  · listening → COMPLETELY STILL: any drawing while the mic is live made the owner's TV drop
//                the person's speech (see TvSidePanel's still-glow note)
//  · idle / thinking → calm, blinks now and then
// All four pictures are always mounted and only their opacity changes — no image decoding mid-talk.
import React, { useEffect, useRef, useState } from "react";
import { Image, View } from "react-native";
import { onTalkLevel, mouthFromLevel, TALK_RHYTHM, type Mouth } from "../../lib/tv/tvTalkLevel";
import type { TvTalkPhase } from "./TvSidePanel";

const FRAMES = [
    require("../../../assets/tv/spirit_0.jpg"),
    require("../../../assets/tv/spirit_1.jpg"),
    require("../../../assets/tv/spirit_2.jpg"),
] as const;
const BLINK = require("../../../assets/tv/spirit_blink.jpg");

/** Which picture shows: 0/1/2 = mouth, 3 = blink. Pure — exported for tests. */
export function spiritFrame(phase: TvTalkPhase, mouth: Mouth, blink: boolean): 0 | 1 | 2 | 3 {
    if (phase === "listening") return 0;
    if (blink) return 3;
    return phase === "speaking" ? mouth : 0;
}

export function TvSpirit({ phase, size }: { phase: TvTalkPhase; size: number }) {
    const [mouth, setMouth] = useState<Mouth>(0);
    const [blink, setBlink] = useState(false);
    const lastLevelAt = useRef(0);

    // Mouth while speaking: loudness first, rhythm when none arrives for 0.5 s.
    useEffect(() => {
        if (phase !== "speaking") { setMouth(0); return; }
        let peak = 0.05;
        let step = 0;
        const off = onTalkLevel((level) => {
            lastLevelAt.current = Date.now();
            const r = mouthFromLevel(level, peak);
            peak = r.peak;
            setMouth((m) => (m === r.mouth ? m : r.mouth));
        });
        const t = setInterval(() => {
            if (Date.now() - lastLevelAt.current < 500) return;
            const m = TALK_RHYTHM[step++ % TALK_RHYTHM.length];
            setMouth((p) => (p === m ? p : m));
        }, 130);
        return () => { off(); clearInterval(t); setMouth(0); };
    }, [phase]);

    // Blink every 3.5–6.5 s — never while the mic is live.
    useEffect(() => {
        if (phase === "listening") { setBlink(false); return; }
        let alive = true;
        let t: ReturnType<typeof setTimeout>;
        const next = () => {
            t = setTimeout(() => {
                if (!alive) return;
                setBlink(true);
                t = setTimeout(() => { if (!alive) return; setBlink(false); next(); }, 150);
            }, 3500 + Math.random() * 3000);
        };
        next();
        return () => { alive = false; clearTimeout(t); setBlink(false); };
    }, [phase]);

    const shown = spiritFrame(phase, mouth, blink);
    const pics = [...FRAMES, BLINK];
    return (
        <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: "#1c2a4a" }}>
            {pics.map((src, i) => (
                <Image
                    key={i}
                    source={src}
                    fadeDuration={0}
                    style={{ position: "absolute", top: 0, left: 0, width: size, height: size, opacity: shown === i ? 1 : 0 }}
                />
            ))}
        </View>
    );
}
