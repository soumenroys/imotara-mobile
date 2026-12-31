// src/components/imotara/CompanionLetterCard.tsx
// Shows a single companion letter with TTS, emoji reaction, and reply capability.

import React, { useState, useCallback } from "react";
import {
    View, Text, TouchableOpacity, TextInput, ScrollView,
  ActivityIndicator, StyleSheet
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ColorPalette } from "../../theme/colors";
import type { CompanionLetter } from "../../lib/imotara/companionLetter";
import { updateLetterInteraction } from "../../lib/imotara/companionLetter";
import { speakMessage, stopSpeaking } from "../../lib/tts/mobileTTS";
import { useAuth } from "../../auth/AuthContext";
import { appAlert } from "../../lib/tv/appAlert";
import { useScreenText, fmt } from "../../lib/lang/screenText";
// Only shown on Trends ⇒ its words live with the Trends screen (keys letter*).
import EN_TRENDS from "../../lib/lang/screenText/trends/en.json";

const EMOJI_REACTIONS = ["❤️", "🥰", "💕", "💜", "💛", "🌟", "✨", "🫂", "🙏", "🕊️"];

type Props = {
  letter: CompanionLetter;
  colors: ColorPalette;
  companionGender?: string;
  lang?: string;
  onUpdate?: (updated: CompanionLetter) => void;
  defaultExpanded?: boolean;
};

export default function CompanionLetterCard({
  letter,
  colors,
  companionGender,
  lang = "en",
  onUpdate,
  defaultExpanded = false,
}: Props) {
  const { accessToken } = useAuth();
  const { t, lang: uiLang } = useScreenText("trends", EN_TRENDS);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [speaking, setSpeaking] = useState(false);
  const [preparingSpeech, setPreparingSpeech] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [reaction, setReaction] = useState<string | undefined>(letter.reaction);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState(letter.reply ?? "");
  const [replySaved, setReplySaved] = useState(!!letter.reply);
  const [savingReply, setSavingReply] = useState(false);

  // English keeps the device's own date format, as before; other languages use their own.
  const dateLoc = uiLang === "en" ? undefined : uiLang;
  const localDate = (ts: number, opts?: Intl.DateTimeFormatOptions) => {
    try { return new Date(ts).toLocaleDateString(dateLoc, opts); } catch { return new Date(ts).toLocaleDateString(undefined, opts); }
  };
  const dateLabel = localDate(letter.generatedAt, {
    day: "numeric", month: "long", year: "numeric",
  });

  const handleTTS = useCallback(async () => {
    if (speaking || preparingSpeech) {
      stopSpeaking();
      setSpeaking(false);
      setPreparingSpeech(false);
      return;
    }
    setPreparingSpeech(true);
    try {
      await speakMessage(
        `letter-${letter.id}`,
        letter.body,
        companionGender,
        lang,
        () => setSpeaking(false),
        1.0,
        1.0,
        accessToken ?? undefined,
        () => { setPreparingSpeech(false); setSpeaking(true); },
      );
    } catch {
      setSpeaking(false);
      setPreparingSpeech(false);
      appAlert(t.letterAudioTitle, t.letterAudioBody);
    }
  }, [speaking, preparingSpeech, letter, companionGender, lang, accessToken, t]);

  const handleReact = useCallback(async (emoji: string) => {
    const next = reaction === emoji ? undefined : emoji;
    setReaction(next);
    setShowReactions(false);
    await updateLetterInteraction(letter.id, { reaction: next ?? null });
    onUpdate?.({ ...letter, reaction: next });
  }, [reaction, letter, onUpdate]);

  const handleSaveReply = useCallback(async () => {
    if (!replyText.trim()) return;
    setSavingReply(true);
    try {
      const now = Date.now();
      await updateLetterInteraction(letter.id, { reply: replyText.trim(), replyAt: now });
      onUpdate?.({ ...letter, reply: replyText.trim(), replyAt: now });
      setReplySaved(true);
      setReplyOpen(false);
    } catch {
      appAlert(t.letterReplyError);
    } finally {
      setSavingReply(false);
    }
  }, [replyText, letter, onUpdate, t]);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: "rgba(167,139,250,0.25)" }]}>
      {/* Header */}
      <TouchableOpacity
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.8}
        style={styles.header}
      >
        <View style={styles.headerLeft}>
          <Text style={{ fontSize: 18 }}>💌</Text>
          <View>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textPrimary }}>
              {fmt(t.letterFrom, { name: letter.companionName })}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>
              {dateLabel}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          {reaction && <Text style={{ fontSize: 16 }}>{reaction}</Text>}
          {replySaved && <Ionicons name="return-down-back" size={14} color={colors.primary} style={{ marginLeft: 4 }} />}
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            color={colors.textSecondary}
            style={{ marginLeft: 6 }}
          />
        </View>
      </TouchableOpacity>

      {expanded && (
        <View>
          {/* Letter body */}
          <ScrollView
            style={[styles.body, { borderColor: colors.border }]}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            <Text style={{ fontSize: 14, color: colors.textPrimary, lineHeight: 22 }}>
              {letter.body}
            </Text>
          </ScrollView>

          {/* Action row */}
          <View style={styles.actions}>
            {/* TTS */}
            <TouchableOpacity
              onPress={handleTTS}
              style={[styles.actionBtn, { backgroundColor: (speaking || preparingSpeech) ? "rgba(99,102,241,0.2)" : colors.surfaceSoft, borderColor: (speaking || preparingSpeech) ? colors.primary : colors.border }]}
            >
              {preparingSpeech ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons
                  name={speaking ? "stop-circle" : "volume-high-outline"}
                  size={16}
                  color={speaking ? colors.primary : colors.textSecondary}
                />
              )}
              <Text style={{ fontSize: 11, color: (speaking || preparingSpeech) ? colors.primary : colors.textSecondary, marginLeft: 4 }}>
                {preparingSpeech ? t.letterPreparing : speaking ? t.letterStop : t.letterListen}
              </Text>
            </TouchableOpacity>

            {/* Reaction */}
            <TouchableOpacity
              onPress={() => setShowReactions((v) => !v)}
              style={[styles.actionBtn, { backgroundColor: colors.surfaceSoft, borderColor: colors.border }]}
            >
              <Text style={{ fontSize: 15 }}>{reaction ?? "🤍"}</Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginLeft: 4 }}>{t.letterReact}</Text>
            </TouchableOpacity>

            {/* Reply */}
            <TouchableOpacity
              onPress={() => setReplyOpen((v) => !v)}
              style={[styles.actionBtn, { backgroundColor: replyOpen ? "rgba(99,102,241,0.15)" : colors.surfaceSoft, borderColor: replyOpen ? colors.primary : colors.border }]}
            >
              <Ionicons name="return-down-back" size={15} color={replyOpen ? colors.primary : colors.textSecondary} />
              <Text style={{ fontSize: 11, color: replyOpen ? colors.primary : colors.textSecondary, marginLeft: 4 }}>
                {replySaved ? t.letterEditReply : t.letterWriteReply}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Emoji reaction picker */}
          {showReactions && (
            <View style={[styles.reactionPicker, { borderColor: colors.border, backgroundColor: colors.surface }]}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {EMOJI_REACTIONS.map((emoji) => (
                  <TouchableOpacity
                    key={emoji}
                    onPress={() => handleReact(emoji)}
                    style={[
                      styles.reactionEmoji,
                      reaction === emoji && { backgroundColor: "rgba(99,102,241,0.2)", borderColor: colors.primary, borderWidth: 1 },
                    ]}
                  >
                    <Text style={{ fontSize: 22 }}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Reply input */}
          {replyOpen && (
            <View style={[styles.replyBox, { borderColor: colors.border }]}>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 8 }}>
                {fmt(t.letterReplyTo, { name: letter.companionName })}
              </Text>
              <TextInput
                value={replyText}
                onChangeText={setReplyText}
                placeholder={fmt(t.letterReplyPlaceholder, { name: letter.companionName })}
                placeholderTextColor={colors.textSecondary}
                multiline
                style={[styles.replyInput, { color: colors.textPrimary, borderColor: colors.border }]}
                textAlignVertical="top"
              />
              <TouchableOpacity
                onPress={handleSaveReply}
                disabled={savingReply || !replyText.trim()}
                style={[styles.saveBtn, { backgroundColor: colors.primary, opacity: replyText.trim() ? 1 : 0.4 }]}
              >
                {savingReply
                  ? <ActivityIndicator size="small" color={colors.onPrimary} />
                  : <Text style={{ fontSize: 13, fontWeight: "700", color: colors.onPrimary }}>{t.letterSaveReply}</Text>
                }
              </TouchableOpacity>
              {replySaved && (
                <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8, textAlign: "center" }}>
                  {fmt(t.letterReplySaved, { date: letter.replyAt ? localDate(letter.replyAt) : "" })}
                </Text>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: "hidden",
  },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 14,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerRight: { flexDirection: "row", alignItems: "center" },
  body: {
    maxHeight: 280, paddingHorizontal: 16, paddingBottom: 12,
    borderTopWidth: 0.5,
  },
  actions: {
    flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingVertical: 12,
    borderTopWidth: 0.5, borderColor: "rgba(255,255,255,0.08)",
  },
  actionBtn: {
    flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: 8, borderRadius: 10, borderWidth: 1,
  },
  reactionPicker: {
    marginHorizontal: 16, marginBottom: 12, padding: 12, borderRadius: 12, borderWidth: 1,
  },
  reactionEmoji: {
    padding: 4, borderRadius: 8,
  },
  replyBox: {
    marginHorizontal: 16, marginBottom: 16, padding: 12, borderRadius: 12, borderWidth: 1,
  },
  replyInput: {
    minHeight: 80, padding: 10, borderRadius: 10, borderWidth: 1,
    fontSize: 13, lineHeight: 20, marginBottom: 10,
  },
  saveBtn: {
    paddingVertical: 10, borderRadius: 10, alignItems: "center",
  },
});
