// src/components/chat/ChatInputBar.tsx
// Bottom input area for ChatScreen — text field, mic button, send button.

import React from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Linking, I18nManager, useWindowDimensions } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import type { ColorPalette } from "../../theme/colors";
import type { InputMode, VoiceFirstStrings } from "../../lib/voiceFirst";
import { getComposerStrings, fillComposer, composerLangOf, COMPOSER_RTL } from "../../lib/welcome/composerStrings";
import { tvUrduStyle } from "../../lib/tv/tvUrduFont";
import { billingBannerText, billingButtonText, billingIsRtl, MANAGE_URL, type BillingIssue } from "../../licensing/billingIssue";

export type VoiceInputState = "idle" | "recording" | "transcribing";

type Props = {
  input: string;
  inputHeight: number;
  isSendDisabled: boolean;
  voiceState: VoiceInputState;
  voiceDurationMs: number;
  colors: ColorPalette;
  onChangeText: (text: string) => void;
  onContentSizeChange: (e: any) => void;
  onSend: () => void;
  onMicPress: () => void;
  /** Before the very first message: the box shows an example. (The "Just talk" line under it was removed — owner 19 Dec 2026, same as web.) */
  firstTime?: boolean;
  /** "Your last payment didn't go through" — store subscription in its grace period (6 Nov 2026). */
  billingIssue?: BillingIssue | null;
  /** The person's chosen language for that notice (#85: 22 languages). */
  billingLang?: string | null;
  /** #185 voice first (owner, 28 Nov 2026). null = the microphone cannot work here (online transcription off). */
  voiceFirst?: {
    mode: InputMode;
    strings: VoiceFirstStrings;
    rtl: boolean;
    readAloud: boolean;
    onChooseMode: (m: InputMode) => void;
    onToggleReadAloud: () => void;
  } | null;
  /** Language for the box's own words (owner 18 Dec 2026: placeholder in 22 languages). English unchanged. */
  composerLang?: string | null;
};

export function ChatInputBar({
  input,
  inputHeight,
  isSendDisabled,
  voiceState,
  voiceDurationMs,
  colors,
  onChangeText,
  onContentSizeChange,
  onSend,
  onMicPress,
  firstTime,
  billingIssue,
  billingLang,
  voiceFirst,
  composerLang,
}: Props) {
  const cs = getComposerStrings(composerLang);
  // Placeholder alignment for ar/ur/he when the app itself is laid out left-to-right
  // (an RTL app already aligns to the right — "right" there would be swapped back to the left).
  const composerRtl = COMPOSER_RTL.has(composerLangOf(composerLang));
  const composerAlign = composerRtl && !I18nManager.isRTL ? ("right" as const) : undefined;
  // Voice panel only while the box is empty: words already in it (a draft, a starter) show the text row.
  const voicePanelShown = !!voiceFirst && voiceFirst.mode === "voice" && !input.trim();
  // Button order for the label language. ⚠️ Reverse only when it DIFFERS from the app's own layout
  // direction: an Arabic/Hebrew/Urdu app already lays rows out right-to-left (I18nManager), and a
  // second "row-reverse" put "Type instead" on the wrong side (seen 28 Nov in the iPhone simulator;
  // and the opposite for the first cold start of Russian after Arabic).
  const voiceRowReversed = !!voiceFirst && voiceFirst.rtl !== I18nManager.isRTL;
  const paddingBottom = 8;
  // Wide screens (iPad, Android tablets, an opened foldable): centred 700-wide column — was iPad-only.
  const isPad = useWindowDimensions().width >= 768;
  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: colors.border,
        backgroundColor: colors.surface,
      }}
    >
      {/* iPad: center content in a max-width column so input doesn't span the full iPad width */}
      <View
        style={{
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom,
          ...(isPad ? { maxWidth: 700, alignSelf: "center", width: "100%" } : {}),
        }}
      >
      {/* 🔑 Grace-period notice — same words and same store link as the website (owner, 6 Nov 2026).
          Calm, one line, one action: only the store can fix a card. */}
      {billingIssue && Date.parse(billingIssue.until) > Date.now() ? (
        <View
          accessibilityRole="alert"
          style={{
            marginBottom: 8,
            padding: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "rgba(245, 158, 11, 0.35)",
            backgroundColor: "rgba(245, 158, 11, 0.12)",
          }}
        >
          <Text style={{ fontSize: 12, lineHeight: 17, color: colors.textPrimary, writingDirection: billingIsRtl(billingLang) ? "rtl" : "ltr", textAlign: billingIsRtl(billingLang) ? "right" : "left" }}>
            {billingBannerText(billingIssue, billingLang)}
          </Text>
          <TouchableOpacity
            accessibilityRole="link"
            onPress={() => { void Linking.openURL(MANAGE_URL[billingIssue.store]); }}
            style={{ marginTop: 6, alignSelf: billingIsRtl(billingLang) ? "flex-end" : "flex-start" }}
          >
            <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary, textDecorationLine: "underline" }}>
              {billingButtonText(billingIssue, billingLang)}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
      {input.length > 800 && (
        <Text
          style={{
            fontSize: 10,
            textAlign: "right",
            marginBottom: 4,
            fontWeight: "600",
            color: input.length > 1800 ? "#f87171" : "#fbbf24",
          }}
        >
          {input.length} / 2000{input.length > 1800 ? " — approaching limit" : ""}
        </Text>
      )}

      {/* 🎤 #185 Voice first — replaces the text row in voice mode. Nothing records until the tap. */}
      {voicePanelShown && voiceFirst ? (
        // One compact row (owner, 29 Nov 2026: "give the messages the room"): [type] [big mic] [speaker].
        <View style={{ flexDirection: voiceRowReversed ? "row-reverse" : "row", alignItems: "center", justifyContent: "center", gap: 32 }}>
          <TouchableOpacity
            onPress={() => voiceFirst.onChooseMode("type")}
            accessibilityRole="button"
            accessibilityLabel={voiceFirst.strings.typeInstead}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft }}
          >
            <Ionicons name="keypad-outline" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
          <View style={{ alignItems: "center" }}>
            <TouchableOpacity
              onPress={onMicPress}
              disabled={voiceState === "transcribing"}
              accessibilityRole="button"
              accessibilityLabel={
                voiceState === "transcribing" ? "Transcribing your recording"
                  : voiceState === "recording" ? voiceFirst.strings.listening
                  : voiceFirst.strings.tap
              }
              accessibilityState={{ disabled: voiceState === "transcribing", busy: voiceState === "transcribing" }}
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                backgroundColor: voiceState === "recording" ? "rgba(239,68,68,0.2)" : colors.primary,
                borderColor: voiceState === "recording" ? "rgba(239,68,68,0.6)" : "rgba(255,255,255,0.2)",
              }}
            >
              {voiceState === "transcribing" ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Ionicons
                  name={voiceState === "recording" ? "stop-circle-outline" : "mic"}
                  size={26}
                  color={voiceState === "recording" ? "rgba(239,68,68,0.95)" : colors.onPrimary}
                />
              )}
            </TouchableOpacity>
            <Text style={[{ marginTop: 3, fontSize: 11, color: colors.textSecondary, writingDirection: voiceFirst.rtl ? "rtl" : "ltr" }, tvUrduStyle(voiceFirst.strings.tap, 11)]}>
              {voiceState === "recording"
                ? `${voiceFirst.strings.listening} ${Math.round(voiceDurationMs / 1000)}s`
                : voiceState === "transcribing"
                ? "…"
                : voiceFirst.strings.tap}
            </Text>
          </View>
          <TouchableOpacity
            onPress={voiceFirst.onToggleReadAloud}
            accessibilityRole="switch"
            accessibilityState={{ checked: voiceFirst.readAloud }}
            accessibilityLabel={voiceFirst.readAloud ? voiceFirst.strings.speakerOn : voiceFirst.strings.speakerOff}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: voiceFirst.readAloud ? colors.primary : colors.border, backgroundColor: colors.surfaceSoft }}
          >
            <Ionicons name={voiceFirst.readAloud ? "volume-high-outline" : "volume-mute-outline"} size={18} color={voiceFirst.readAloud ? colors.textPrimary : colors.textSecondary} />
          </TouchableOpacity>
        </View>
      ) : (
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        {/* Text field */}
        <View
          style={{
            flex: 1,
            flexShrink: 1,
            minWidth: 0,
            marginRight: 8,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surfaceSoft,
            paddingLeft: 12,
            paddingRight: 4,
            paddingVertical: 4,
            minHeight: 40,
            flexDirection: "row",
            alignItems: "flex-end",
            overflow: "hidden",
          }}
        >
          <TextInput
            value={input}
            onChangeText={onChangeText}
            multiline
            onContentSizeChange={onContentSizeChange}
            placeholder={
              voiceState === "recording"
                ? fillComposer(cs.recording, { s: Math.round(voiceDurationMs / 1000) })
                : voiceState === "transcribing"
                ? cs.transcribing
                : firstTime
                ? cs.tryExampleVoice   // the mic is always in the app's box ⇒ "type or speak" (owner 19 Dec 2026)
                : cs.placeholderVoice
            }
            editable={voiceState === "idle"}
            placeholderTextColor={
              voiceState === "recording"
                ? "rgba(239,68,68,0.9)"
                : "rgba(148, 163, 184, 0.9)"
            }
            accessibilityLabel={cs.a11yLabel}
            accessibilityHint="Send a message to Imotara"
            style={{
              flex: 1,
              alignSelf: "center",
              color: colors.textPrimary,
              fontSize: 14,
              maxHeight: 120,
              minHeight: inputHeight,
              ...(composerAlign ? { textAlign: composerAlign } : {}),
              ...(tvUrduStyle(input, 14) ?? {}), // #290: Urdu in Nastaliq on a TV only
            }}
          />
          {/* Mic button — INSIDE the box (owner, 29 Nov 2026, layout A): it fills the box; speak, then edit. */}
          <TouchableOpacity
            onPress={onMicPress}
            disabled={voiceState === "transcribing"}
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              marginLeft: 4,
              marginBottom: 2,
              backgroundColor: voiceState === "recording" ? "rgba(239,68,68,0.2)" : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
            // ⚠️ All three of these must cover "transcribing", not just the
            // recording/idle pair. The button is already disabled and already
            // shows a spinner in that state, so a SIGHTED user can see it is
            // busy — but a screen-reader user was being told "Start voice input,
            // tap to record your message" about a control that does nothing, and
            // given no busy or disabled state at all. Raised by the owner
            // 2026-09-16 as "the mic button does nothing while transcribing".
            accessibilityLabel={
              voiceState === "transcribing"
                ? "Transcribing your recording"
                : voiceState === "recording"
                ? "Stop recording"
                : "Start voice input"
            }
            accessibilityRole="button"
            accessibilityHint={
              voiceState === "transcribing"
                ? "Please wait — your recording is being turned into text"
                : voiceState === "recording"
                ? "Tap to stop and transcribe"
                : "Tap to record your message"
            }
            accessibilityState={{
              disabled: voiceState === "transcribing",
              busy: voiceState === "transcribing",
            }}
          >
            {voiceState === "transcribing" ? (
              <ActivityIndicator size="small" color={colors.textSecondary} />
            ) : (
              <Ionicons
                name={voiceState === "recording" ? "stop-circle-outline" : "mic-outline"}
                size={18}
                color={voiceState === "recording" ? "rgba(239,68,68,0.9)" : colors.textPrimary}
              />
            )}
          </TouchableOpacity>
        </View>

        {/* ONE round button (layout A): while the box is EMPTY in typing mode it is "talk out loud" — switches to
            voice mode (waveform); with text it is Send (arrow). */}
        {voiceFirst && voiceFirst.mode === "type" && !input.trim() && voiceState === "idle" ? (
          <TouchableOpacity
            onPress={() => voiceFirst.onChooseMode("voice")}
            accessibilityLabel={voiceFirst.strings.useVoice}
            accessibilityRole="button"
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, flexShrink: 0 }}
          >
            <MaterialCommunityIcons name="waveform" size={22} color={colors.onPrimary} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={onSend}
            disabled={isSendDisabled}
            accessibilityLabel="Send message"
            accessibilityRole="button"
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, opacity: isSendDisabled ? 0.4 : 1, flexShrink: 0 }}
          >
            <Ionicons name="send" size={18} color={colors.onPrimary} style={{ marginLeft: 2 }} />
          </TouchableOpacity>
        )}
      </View>
      )}
      </View>{/* end iPad centering wrapper */}
    </View>
  );
}
