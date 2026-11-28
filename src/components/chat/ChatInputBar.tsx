// src/components/chat/ChatInputBar.tsx
// Bottom input area for ChatScreen — text field, mic button, send button.

import React from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, Platform, Linking, I18nManager } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ColorPalette } from "../../theme/colors";
import type { InputMode, VoiceFirstStrings } from "../../lib/voiceFirst";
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
  firstTimeTip?: string | null;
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
  firstTimeTip,
  billingIssue,
  billingLang,
  voiceFirst,
}: Props) {
  // Voice panel only while the box is empty: words already in it (a draft, a starter) show the text row.
  const voicePanelShown = !!voiceFirst && voiceFirst.mode === "voice" && !input.trim();
  // Button order for the label language. ⚠️ Reverse only when it DIFFERS from the app's own layout
  // direction: an Arabic/Hebrew/Urdu app already lays rows out right-to-left (I18nManager), and a
  // second "row-reverse" put "Type instead" on the wrong side (seen 28 Nov in the iPhone simulator;
  // and the opposite for the first cold start of Russian after Arabic).
  const voiceRowReversed = !!voiceFirst && voiceFirst.rtl !== I18nManager.isRTL;
  const paddingBottom = 8;
  const isPad = Platform.OS === "ios" && Platform.isPad;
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
      {firstTimeTip ? (
        <Text
          style={{
            fontSize: 11,
            color: colors.textSecondary,
            textAlign: "center",
            marginBottom: 10,
            marginTop: 2,
            fontStyle: "italic",
            lineHeight: 16,
          }}
        >
          {firstTimeTip}
        </Text>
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
        <View style={{ alignItems: "center", paddingVertical: 2 }}>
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
              width: 64,
              height: 64,
              borderRadius: 32,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1,
              backgroundColor: voiceState === "recording" ? "rgba(239,68,68,0.2)" : colors.primary,
              borderColor: voiceState === "recording" ? "rgba(239,68,68,0.6)" : "rgba(255,255,255,0.2)",
            }}
          >
            {voiceState === "transcribing" ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Ionicons
                name={voiceState === "recording" ? "stop-circle-outline" : "mic"}
                size={28}
                color={voiceState === "recording" ? "rgba(239,68,68,0.95)" : "#fff"}
              />
            )}
          </TouchableOpacity>
          <Text style={{ marginTop: 6, fontSize: 12, color: colors.textSecondary, writingDirection: voiceFirst.rtl ? "rtl" : "ltr" }}>
            {voiceState === "recording"
              ? `${voiceFirst.strings.listening} ${Math.round(voiceDurationMs / 1000)}s`
              : voiceState === "transcribing"
              ? "…"
              : voiceFirst.strings.tap}
          </Text>
          <View style={{ flexDirection: voiceRowReversed ? "row-reverse" : "row", marginTop: 8 }}>
            <TouchableOpacity
              onPress={() => voiceFirst.onChooseMode("type")}
              accessibilityRole="button"
              style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, marginHorizontal: 4 }}
            >
              <Ionicons name="keypad-outline" size={14} color={colors.textSecondary} />
              <Text style={{ marginLeft: 6, fontSize: 12, color: colors.textSecondary }}>{voiceFirst.strings.typeInstead}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={voiceFirst.onToggleReadAloud}
              accessibilityRole="switch"
              accessibilityState={{ checked: voiceFirst.readAloud }}
              accessibilityLabel={voiceFirst.readAloud ? voiceFirst.strings.speakerOn : voiceFirst.strings.speakerOff}
              style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: voiceFirst.readAloud ? colors.primary : colors.border, backgroundColor: colors.surfaceSoft, marginHorizontal: 4 }}
            >
              <Ionicons name={voiceFirst.readAloud ? "volume-high-outline" : "volume-mute-outline"} size={14} color={voiceFirst.readAloud ? colors.textPrimary : colors.textSecondary} />
              <Text style={{ marginLeft: 6, fontSize: 12, color: voiceFirst.readAloud ? colors.textPrimary : colors.textSecondary }}>
                {voiceFirst.readAloud ? voiceFirst.strings.speakerOn : voiceFirst.strings.speakerOff}
              </Text>
            </TouchableOpacity>
          </View>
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
            paddingHorizontal: 12,
            paddingVertical: 4,
            minHeight: 40,
            justifyContent: "center",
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
                ? `Recording… ${Math.round(voiceDurationMs / 1000)}s`
                : voiceState === "transcribing"
                ? "Transcribing voice…"
                : firstTimeTip
                ? "Try: 'I've been feeling anxious about work lately'"
                : "Type something you feel…"
            }
            editable={voiceState === "idle"}
            placeholderTextColor={
              voiceState === "recording"
                ? "rgba(239,68,68,0.9)"
                : "rgba(148, 163, 184, 0.9)"
            }
            accessibilityLabel="Type your message"
            accessibilityHint="Send a message to Imotara"
            style={{
              color: colors.textPrimary,
              fontSize: 14,
              maxHeight: 120,
              minHeight: inputHeight,
            }}
          />
        </View>

        {/* Mic button */}
        <TouchableOpacity
          onPress={onMicPress}
          disabled={voiceState === "transcribing"}
          style={{
            paddingHorizontal: 12,
            paddingVertical: 10,
            borderRadius: 999,
            backgroundColor:
              voiceState === "recording"
                ? "rgba(239,68,68,0.2)"
                : colors.surfaceSoft,
            borderWidth: 1,
            borderColor:
              voiceState === "recording"
                ? "rgba(239,68,68,0.6)"
                : colors.border,
            marginRight: 6,
            marginBottom: 0,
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

        {/* Send button */}
        <TouchableOpacity
          onPress={onSend}
          disabled={isSendDisabled}
          accessibilityLabel="Send message"
          accessibilityRole="button"
          style={{
            opacity: isSendDisabled ? 0.4 : 1,
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 999,
            backgroundColor: colors.primary,
            flexShrink: 0,
          }}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }} allowFontScaling={false}>Send</Text>
        </TouchableOpacity>
      </View>
      )}
      {/* #185: from typing, one tap back to voice (only where the microphone can work). */}
      {voiceFirst && voiceFirst.mode === "type" && !input.trim() ? (
        <View style={{ alignItems: "center", marginTop: 6 }}>
          <TouchableOpacity
            onPress={() => voiceFirst.onChooseMode("voice")}
            accessibilityRole="button"
            style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}
          >
            <Ionicons name="mic-outline" size={12} color={colors.textSecondary} />
            <Text style={{ marginLeft: 5, fontSize: 11, color: colors.textSecondary }}>{voiceFirst.strings.useVoice}</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      </View>{/* end iPad centering wrapper */}
    </View>
  );
}
