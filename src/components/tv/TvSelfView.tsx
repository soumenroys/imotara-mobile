// TV self-view (board #290, owner 20 Dec 2026): when a USB webcam is plugged in, the person
// sees their own face while talking to Imotara — "as if I'm in a conversation".
//
// ⛔ PRIVACY: preview ONLY. Nothing is photographed, recorded, stored or sent; the camera
// stream goes to this screen and nowhere else (no takePicture / recordAsync anywhere).
// The caption says so, in the person's language.
import React, { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { TvSpeech } from "../../../modules/imotara-tv-speech";
import { tvSelfViewNote } from "../../lib/tv/tvWords";

function cameraPresent(): boolean {
    try { return TvSpeech?.hasCamera() === true; } catch { return false; }
}

/** Diameter of the round self-view — the SAME as the glow circle round the Talk button, so the
 *  two circles match (owner 20 Dec: "both round, same size"). */
export const TV_CIRCLE = 170;

export function TvSelfView({ lang }: { lang: string | null | undefined }) {
    const [present, setPresent] = useState(cameraPresent);
    const [perm, requestPerm] = useCameraPermissions();

    // A webcam can be plugged in or out while the app is open — re-check on return to the app.
    useEffect(() => {
        const sub = AppState.addEventListener("change", (st) => { if (st === "active") setPresent(cameraPresent()); });
        const t = setInterval(() => setPresent(cameraPresent()), 5000);
        return () => { sub.remove(); clearInterval(t); };
    }, []);

    // Ask ONCE per app start. A "Don't allow" must not bring the question straight back
    // (found on the TV emulator 20 Dec: it re-asked in a loop).
    const askedRef = useRef(false);
    useEffect(() => {
        if (askedRef.current) return;
        if (present && perm && !perm.granted && perm.canAskAgain) {
            askedRef.current = true;
            void requestPerm();
        }
    }, [present, perm, requestPerm]);

    if (!present || !perm?.granted) return null;
    return (
        <View style={{ alignItems: "center" }}>
            <View style={{ width: TV_CIRCLE, height: TV_CIRCLE, borderRadius: TV_CIRCLE / 2, overflow: "hidden", borderWidth: 3, borderColor: "rgba(255,255,255,0.85)", backgroundColor: "#000" }}>
                <CameraView
                    style={{ flex: 1 }}
                    facing="front"
                    active
                    animateShutter={false}
                    onCameraReady={() => console.log("[TvSelfView] camera ready")}
                    onMountError={(e) => console.warn("[TvSelfView] camera error:", e?.message ?? "unknown")}
                />
            </View>
            <Text style={{ marginTop: 8, fontSize: 15, color: "rgba(255,255,255,0.85)", textAlign: "center" }}>{tvSelfViewNote(lang)}</Text>
        </View>
    );
}
