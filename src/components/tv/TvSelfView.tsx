// TV self-view (board #290, owner 20 Dec 2026): when a USB webcam is plugged in, the person
// sees their own face while talking to Imotara — "as if I'm in a conversation".
//
// ⛔ PRIVACY: preview ONLY. Nothing is photographed, recorded, stored or sent; the camera
// stream goes to this screen and nowhere else (no takePicture / recordAsync anywhere).
// The caption says so, in the person's language.
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Platform, Text, View } from "react-native";
// 🔴 20 Dec 2026 phone check: expo-camera is linked on ANDROID ONLY (package.json autolinking excludes
// iOS). A top-level import ran its native lookup on iPhone too ⇒ "Cannot find native module
// 'ExpoCamera'" ⇒ the iOS app crashed at launch. Load it only on Android, only when this view is used.
type CameraLib = typeof import("expo-camera");
const Camera: CameraLib | null = Platform.OS === "android" ? (require("expo-camera") as CameraLib) : null;
import { TvSpeech } from "../../../modules/imotara-tv-speech";
import { tvCameraPortTip, tvSelfViewNote } from "../../lib/tv/tvWords";

/** A webcam is on the USB list (independent of the TV's camera system). */
function usbCameraPlugged(): boolean {
    try { return TvSpeech?.usbCameraPlugged() === true; } catch { return false; }
}

/** How long a plugged-in webcam may stay unoffered before the "try another USB port" tip shows.
 *  A re-plugged webcam needed ~25 s to start on the owner's TV (20 Dec) ⇒ wait longer than that. */
export const PORT_TIP_AFTER_MS = 30000;
/** The spinner leaves on "camera ready"; at the latest after this long. */
export const SHOW_ANYWAY_MS = 10000;

function cameraPresent(): boolean {
    // Never blocks: the native side answers from its last background lookup (see hasCamera).
    try { return TvSpeech?.hasCamera() === true; } catch { return false; }
}

/** Diameter of the round self-view — the SAME as the glow circle round the Talk button, so the
 *  two circles match (owner 20 Dec: "both round, same size"). */
export const TV_CIRCLE = 170;
/** A re-plugged webcam needed ~25 s on the owner's TV before it would start. */
export const CAMERA_RETRIES = 15;
export const CAMERA_RETRY_MS = 4000;

export function TvSelfView({ lang }: { lang: string | null | undefined }) {
    if (!Camera) return null; // iPhone / iPad: no camera library linked
    return <TvSelfViewAndroid lang={lang} cam={Camera} />;
}

// 🔴 24 Dec 2026, owner's Haier TV (Android 11, no webcam plugged in): Imotara opened to an EMPTY GREY
// screen, every time, no error anywhere. On-device bisect: the camera-present check (native
// cameraIdList) NEVER returned — the TV's camera service was stuck — so the JS thread froze inside
// the first chat render. Fixed in the native hasCamera (background lookup, never blocks).
// Also: the camera library (permission hook) is touched only once a camera is actually present.
function TvSelfViewAndroid({ lang, cam }: { lang: string | null | undefined; cam: CameraLib }) {
    const [present, setPresent] = useState(cameraPresent);
    // Owner 24 Dec 2026: webcam on the USB list but NOT offered by the TV's camera system for
    // PORT_TIP_AFTER_MS ⇒ a one-line tip (another USB port fixed it on his Haier TV).
    const [portTip, setPortTip] = useState(false);
    const unofferedSince = useRef<number | null>(null);
    // A webcam can be plugged in or out while the app is open — re-check on return to the app.
    useEffect(() => {
        const check = () => {
            const p = cameraPresent();
            setPresent(p);
            if (p || !usbCameraPlugged()) { unofferedSince.current = null; setPortTip(false); return; }
            const now = Date.now();
            if (unofferedSince.current === null) unofferedSince.current = now;
            setPortTip(now - unofferedSince.current >= PORT_TIP_AFTER_MS);
        };
        const sub = AppState.addEventListener("change", (st) => { if (st === "active") check(); });
        // The native check answers from its last background lookup (never blocks) ⇒ the first answer
        // is "no"; look again after 1 s so a plugged-in webcam shows up at once, then every 5 s.
        const first = setTimeout(check, 1000);
        const t = setInterval(check, 5000);
        return () => { sub.remove(); clearTimeout(first); clearInterval(t); };
    }, []);
    if (!present) {
        if (!portTip) return null;
        return (
            <Text style={{ maxWidth: 300, fontSize: 18, lineHeight: 26, color: "rgba(255,255,255,0.92)", textAlign: "center", backgroundColor: "rgba(0,0,0,0.45)", borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10 }}>
                {tvCameraPortTip(lang)}
            </Text>
        );
    }
    return <TvSelfViewLive lang={lang} cam={cam} />;
}

let askedThisAppStart = false;

/** Mounted only while a camera is present (the parent unmounts it when the camera goes away). */
function TvSelfViewLive({ lang, cam }: { lang: string | null | undefined; cam: CameraLib }) {
    const CameraView = cam.CameraView;
    // A camera that is listed but will not open (busy, unplugged mid-start, a TV that lists an
    // HDMI input as a camera) would show a black circle — hide it instead; try again when the
    // camera disappears and comes back (re-plugged).
    const [failed, setFailed] = useState(false);
    // Owner 24 Dec 2026: the circle first showed plain BLACK while the webcam started ⇒ a small
    // spinner sits ON TOP of the camera until it is ready.
    // 🔴 Not opacity: hiding the camera view with opacity 0 (first try, 24 Dec 16:50) left the
    // owner's Haier TV showing a stale white blur instead of the picture — the camera streamed, the
    // screen never updated. ⛔ Never hide/fade the CameraView or its parents; cover it instead.
    const [ready, setReady] = useState(false);
    // Owner's TV 20 Dec 22:11: webcam re-plugged ⇒ "Camera could not be started … read-only
    // collection" for ~25 s after plugging in (3 tries over 9 s all failed, 22:19), then fine.
    // Start it again (fresh camera view) every 4 s for up to a minute.
    const [attempt, setAttempt] = useState(0);
    const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => { if (retryTimer.current) clearTimeout(retryTimer.current); }, []);
    // Safety net: a TV that never sends "camera ready" loses the spinner after SHOW_ANYWAY_MS.
    useEffect(() => {
        if (ready) return;
        const t = setTimeout(() => setReady(true), SHOW_ANYWAY_MS);
        return () => clearTimeout(t);
    }, [ready, attempt]);
    const onCameraError = (msg: string) => {
        console.warn("[TvSelfView] camera error:", msg, "attempt=" + attempt);
        setFailed(true);
        if (attempt < CAMERA_RETRIES) {
            retryTimer.current = setTimeout(() => { setAttempt((n) => n + 1); setReady(false); setFailed(false); }, CAMERA_RETRY_MS);
        }
    };
    const [perm, requestPerm] = cam.useCameraPermissions();

    // Ask ONCE per app start (module flag: a re-plugged camera remounts this view). A "Don't allow"
    // must not bring the question straight back (found on the TV emulator 20 Dec: it re-asked in a loop).
    useEffect(() => {
        if (askedThisAppStart) return;
        if (perm && !perm.granted && perm.canAskAgain) {
            askedThisAppStart = true;
            void requestPerm();
        }
    }, [perm, requestPerm]);

    if (failed || !perm?.granted) return null;
    return (
        <View style={{ alignItems: "center" }}>
            <View style={{ width: TV_CIRCLE, height: TV_CIRCLE, borderRadius: TV_CIRCLE / 2, overflow: "hidden", borderWidth: 3, borderColor: "rgba(255,255,255,0.85)", backgroundColor: "#000" }}>
                <CameraView key={attempt}
                    style={{ flex: 1 }}
                    facing="front"
                    active
                    animateShutter={false}
                    onCameraReady={() => setReady(true)}
                    onMountError={(e) => onCameraError(e?.message ?? "unknown")}
                />
                {ready ? null : (
                    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#000" }}>
                        <ActivityIndicator size="large" color="rgba(255,255,255,0.85)" />
                    </View>
                )}
            </View>
            <Text style={{ marginTop: 8, fontSize: 15, color: "rgba(255,255,255,0.85)", textAlign: "center", opacity: ready ? 1 : 0 }}>{tvSelfViewNote(lang)}</Text>
        </View>
    );
}
