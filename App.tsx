// App.tsx
import { loadTvUrduFont } from "./src/lib/tv/tvUrduFont";
import React, { useEffect } from "react";
import { noteVisit, reportVisit } from "./src/lib/analytics/visitTally";
import { startConnectivityWatch } from "./src/lib/network/online";
import { startDiagnosticsLog } from "./src/lib/diagnostics/fileLog";
import { sweepAudioCaches } from "./src/lib/audioCacheSweeper";
import { StatusBar } from "expo-status-bar";
import { Platform, View, Text, TouchableOpacity, Linking, AppState } from "react-native";
import RootNavigator from "./src/navigation/RootNavigator";
import { rearmAfterSnooze } from "./src/notifications/checkInReminder";
import { ensureDailyReminderScheduled } from "./src/notifications/checkInInvite";
import ConsentGateMount from "./src/components/legal/ConsentGateMount";
import AgeSignalGate from "./src/components/age/AgeSignalGate";
import AgeSignalTeenSync from "./src/components/age/AgeSignalTeenSync";
import AppThemeProvider from "./src/theme/AppThemeProvider";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import HistoryProvider from "./src/state/HistoryContext";
import { SettingsProvider } from "./src/state/SettingsContext";
import { AuthProvider } from "./src/auth/AuthContext";
import EmailSignInSheet from "./src/auth/EmailSignInSheet";
import TvPhoneSignIn from "./src/components/tv/TvPhoneSignIn";
import TvAlertHost from "./src/components/tv/TvAlertHost";
import TvPageHost from "./src/components/tv/TvPageHost";
import TokensHost from "./src/components/imotara/TokensHost";
import ChangesNoticeModal from "./src/notice/ChangesNoticeModal";
import Constants from "expo-constants";
import * as Sentry from "@sentry/react-native";

// ✅ API base URL (fail-fast in prod; friendly screen here)
import { IMOTARA_API_BASE_URL } from "./src/config/api";

function buildCrashMailto(error: Error, componentStack: string): string {
  const version =
    (Constants as any)?.expoConfig?.version ??
    (Constants as any)?.manifest2?.extra?.expoClient?.version ??
    "unknown";
  const subject = encodeURIComponent("[Imotara] Crash Report");
  const body = encodeURIComponent(
    `App version: ${version}\nPlatform: ${Platform.OS} ${Platform.Version}\n\nError: ${error.name}: ${error.message}\n\nStack:\n${error.stack ?? ""}\n\nComponent stack:${componentStack}`
  );
  return `mailto:info@imotara.com?subject=${subject}&body=${body}`;
}

// ── Error boundary ─────────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null; componentStack: string }
> {
  state = { error: null, componentStack: "" };
  static getDerivedStateFromError(e: Error) { return { error: e }; }
  componentDidCatch(e: Error, info: React.ErrorInfo) {
    console.error("[imotara] ErrorBoundary caught:", e, info.componentStack);
    // P2-10 (code_review_audit_2026_08_14 finding F2): previously the only
    // way a crash was ever reported was the user manually tapping "Send
    // crash report" below — no automatic telemetry at all. captureException
    // no-ops safely when Sentry was never initialized (no
    // EXPO_PUBLIC_SENTRY_DSN configured) — see src/lib/sentry.ts.
    Sentry.captureException(e, { contexts: { react: { componentStack: info.componentStack } } });
    this.setState({ componentStack: info.componentStack ?? "" });
  }
  render() {
    if (this.state.error) {
      const mailtoUrl = buildCrashMailto(this.state.error, this.state.componentStack);
      return (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, backgroundColor: "#0f172a" }}>
          <Text style={{ fontSize: 36, marginBottom: 16 }}>💔</Text>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#f1f5f9", marginBottom: 8, textAlign: "center" }}>
            Something went wrong
          </Text>
          <Text style={{ fontSize: 13, color: "#94a3b8", textAlign: "center", marginBottom: 28, lineHeight: 20 }}>
            Imotara ran into an unexpected error. Your data is safe — tap below to restart.
          </Text>
          <TouchableOpacity
            onPress={() => this.setState({ error: null, componentStack: "" })}
            style={{ paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999, backgroundColor: "rgba(56,189,248,0.18)", borderWidth: 1, borderColor: "rgba(56,189,248,0.4)", marginBottom: 14 }}
          >
            <Text style={{ fontSize: 14, fontWeight: "600", color: "#38bdf8" }}>Restart app</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Linking.openURL(mailtoUrl).catch(() => {})}
            style={{ paddingHorizontal: 24, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" }}
          >
            <Text style={{ fontSize: 13, color: "#94a3b8" }}>Send crash report</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  // Force evaluation early so we can show a friendly screen if misconfigured.
  // This preserves dev experience and prevents silent localhost fallback in prod.
  let apiBase: string | null = null;
  try {
    apiBase = IMOTARA_API_BASE_URL;
  } catch (e) {
    apiBase = null;
  }

  if (!__DEV__ && !apiBase) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 10 }}>
          App Configuration Error
        </Text>
        <Text style={{ fontSize: 14, opacity: 0.8, textAlign: "center" }}>
          Missing EXPO_PUBLIC_IMOTARA_API_BASE_URL. Please set it in the
          production build environment (EAS/Expo env vars).
        </Text>
      </View>
    );
  }

  return (
    <AppThemeProvider>
      <ThemeProvider>
      {/* 🔴 ConsentGateMount WRAPS the app — it does not sit beside it.
          Until Terms/Privacy are accepted it renders the gate and NOTHING ELSE;
          none of the providers below are even mounted.

          It used to be a sibling <Modal> after RootNavigator, on the assumption
          that later in the tree meant on top. A wiped Android emulator proved
          otherwise on 2026-10-13: SignInPrompt's own modal covered it, because
          Android stacks modals by RUNTIME PRESENTATION ORDER. A person on a
          fresh install could reach sign-in, and create an account, without ever
          passing the gate.

          ⛔ Do not move this back inside. A gate that renders alongside the app
          can always be raced by another overlay; a gate the app mounts BEHIND
          cannot. It sits inside ThemeProvider because the gate uses useColors. */}
      <ConsentGateMount>
      {/* #159: the OS age signal. Inside the consent gate, outside everything
          else — an under-13 stop screen must be mounted INSTEAD of the app. */}
      <AgeSignalGate>
      {/* Settings MUST wrap HistoryProvider because HistoryProvider calls useSettings() */}
      <AuthProvider>
      <SettingsProvider>
        <HistoryProvider>
          {/* No root-level KeyboardAvoidingView here — Chat/Settings/Connect each
              handle their own keyboard avoidance locally. A second wrapper here
              double-applied the keyboard-height shrink on top of theirs, which
              on short-screen devices squeezed the tab bar enough to make its
              icons/labels overlap when the keyboard was open. */}
          <RootNavigator />
          {/* #134: the one email sign-in sheet every sign-in place opens */}
          <EmailSignInSheet />
          {/* #290: TV only — "sign in with your phone" (QR), the way Google sign-in reaches a TV */}
          {Platform.isTV ? <TvPhoneSignIn /> : null}
          {/* #325: TV only — app questions with the main button focused for the remote */}
          {Platform.isTV ? <TvAlertHost /> : null}
          {/* #361 step 32: the full "What's changing" notice (phones, tablets, TV) — before TvPageHost so Terms/Privacy open on top of it */}
          <ChangesNoticeModal />
          {/* #368: TV only — Imotara pages (crisis & safety, privacy, terms) inside the app; the TV has no browser */}
          {Platform.isTV ? <TvPageHost /> : null}
          {/* #361 step 28: the Tokens screen + the app-wide store listener for token packs (phones, tablets, TV) */}
          <TokensHost />

          <ThemedStatusBar />
          <AgeSignalTeenSync />
        </HistoryProvider>
      </SettingsProvider>
      </AuthProvider>
      </AgeSignalGate>
      </ConsentGateMount>
      </ThemeProvider>
    </AppThemeProvider>
  );
}

/**
 * Status bar text follows the APP's theme, not "auto".
 * ⚠️ SDK 58 (#125): style="auto" stopped following our in-app Appearance override on
 * iOS — dark theme showed dark clock/battery on the dark background (seen on the
 * simulator, 21 Nov 2026). Our theme knows the truth, so it decides.
 */
function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}

export default function App() {
  // Start listening before anything can make a request. Without this the
  // connectivity state stays "unknown" forever, every fetch behaves exactly
  // as it did before, and the offline short-circuit never fires (UX-10).
  useEffect(() => startConnectivityWatch(), []);
  // #290: Urdu in Nastaliq on a TV (TV only — phones use their own system font).
  useEffect(() => { void loadTvUrduFont(); }, []);

  // Give debug output somewhere to go. ⛔ A no-op unless the logging flag is
  // set, which no store profile sets — this neither registers a sink nor
  // creates a file in a production build.
  //
  // 🔴 It exists because `console.log` output does NOT reach the iOS device
  // log in a Release build (measured 2026-10-10, with the flag provably on),
  // so a failure reported from a phone left no app-level trace at all.
  useEffect(() => startDiagnosticsLog(), []);

  // Clear out voice recordings and exports that nothing else will. The
  // recording hook deletes its own file on every exit path it controls; what
  // it cannot cover is the app being KILLED mid-turn, which leaves the .m4a
  // on disk with nobody left to come back for it. Startup is the one moment
  // we know no turn is in flight. Age-gated well beyond any in-use window,
  // never throws, and deliberately not awaited — storage housekeeping must
  // not delay the first screen.
  useEffect(() => { void sweepAudioCaches(); }, []);

  // Re-arm the daily reminder when a pause has expired.
  // ⚠️ Nothing else can do this: snoozing CANCELS the scheduled notification,
  // so there is no pending event left to wake us up and put it back. Without
  // this, a 3-day pause would be permanent — which is exactly the free-tier
  // trap the owner's snooze-only decision is meant not to be.
  // 🔴 The daily check-in is ON by default but was only ever SCHEDULED when
  // someone touched its switch in Settings — so almost nobody received it
  // (25 Oct 2026). Schedule it at launch when the OS already allows
  // notifications. ⛔ Never asks for permission here ⇒ notifications/checkInInvite.
  useEffect(() => {
    void rearmAfterSnooze().then(() => ensureDailyReminderScheduled());
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") void rearmAfterSnooze();
    });
    return () => sub.remove();
  }, []);

  // #77d: the anonymous visit tally — a visit starts/continues when the app is
  // in front, and its size (messages, minutes) is reported when it goes away.
  useEffect(() => {
    void noteVisit();
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") void noteVisit();
      else if (next === "background") void reportVisit();
    });
    return () => sub.remove();
  }, []);

  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
