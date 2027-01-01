// src/screens/TrendsScreen.tsx
// Emotion trends — local history analysis, no external chart library needed.
// Shows: streak, weekly emotion frequency bars, dominant emotion per day, summary.

import React, { useMemo, useState, useEffect, useCallback, useRef } from "react";
import { concreteLang } from "../api/aiClient";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import { View, Text, ScrollView, TouchableOpacity, Share, TextInput, RefreshControl, useWindowDimensions, Modal } from "react-native";
import { StatusFallback } from "../components/imotara/StatusLine";
import { haptic } from "../lib/haptics";
import CompanionLetterCard from "../components/imotara/CompanionLetterCard";
import FeatureDiscoveryCard from "../components/imotara/FeatureDiscoveryCard";
import { loadLetterArchive, type CompanionLetter } from "../lib/imotara/companionLetter";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useHistoryStore } from "../state/HistoryContext";
import { useColors, useTheme } from "../theme/ThemeContext";
import { Toast, type ToastHandle } from "../components/ui/Toast";
import { loadPendingInsights, clearPendingInsight, clearBadge, type InsightPayload } from "../lib/pendingInsights";
import { CompanionInsightCard } from "../components/imotara/CompanionInsightCard";
import { useSettings } from "../state/SettingsContext";
import { gate } from "../licensing/featureGates";
import { useAuth } from "../auth/AuthContext";
import {
  loadStoredYearReview,
  generateYearReview,
  reviewYear,
  type YearReview,
} from "../lib/imotara/yearInReview";
import { tvNotFocusable } from "../lib/tv/tvFocus";
import { appAlert } from "../lib/tv/appAlert";
import { useScreenText, fmt } from "../lib/lang/screenText";
import EN_TRENDS from "../lib/lang/screenText/trends/en.json";

// #364: every word on this screen lives in src/lib/lang/screenText/trends/<lang>.json (en.json = source).
type TT = typeof EN_TRENDS;
type TrendsKey = keyof TT;
const promptKeys = (prefix: string, n: number): TrendsKey[] =>
  Array.from({ length: n }, (_, i) => `${prefix}${i + 1}` as TrendsKey);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Dates in the person's language; English keeps the "en-IN" format this screen always used. */
function fmtDate(d: Date | number, lang: string, opts: Intl.DateTimeFormatOptions): string {
  try {
    return new Date(d).toLocaleDateString(lang === "en" ? "en-IN" : lang, opts);
  } catch {
    return new Date(d).toLocaleDateString("en-IN", opts);
  }
}

const WEEKDAY_INITIALS_EN = ["M", "T", "W", "T", "F", "S", "S"];
/** Mon→Sun one-letter day names for the heatmap header. */
function weekdayInitials(lang: string): string[] {
  if (lang === "en") return WEEKDAY_INITIALS_EN;
  try {
    // 1 Jan 2024 was a Monday.
    return Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(lang, { weekday: "narrow" }));
  } catch {
    return WEEKDAY_INITIALS_EN;
  }
}

/** "{a} text {b}" with React nodes in the slots (styled words inside one translatable sentence). */
function fmtNodes(s: string, vars: Record<string, React.ReactNode>): React.ReactNode[] {
  return s.split(/\{(\w+)\}/).map((part, i) =>
    i % 2 === 0 ? part : <React.Fragment key={i}>{part in vars ? vars[part] : `{${part}}`}</React.Fragment>,
  );
}

// ── Quick Mood Check-in ─────────────────────────────────────────────────────────
const FEEL_EMOTIONS: { key: EmotionBucket; emoji: string; label: string }[] = [
  { key: "joy",      emoji: "😄", label: "Joy" },
  { key: "hopeful",  emoji: "💚", label: "Hopeful" },
  { key: "sadness",  emoji: "💙", label: "Sad" },
  { key: "stressed", emoji: "💛", label: "Stressed" },
  { key: "anger",    emoji: "❤️", label: "Angry" },
  { key: "confused", emoji: "🟣", label: "Confused" },
  { key: "neutral",  emoji: "⚪️", label: "Neutral" },
  { key: "hopeful",  emoji: "🙏", label: "Grateful" },
];

// Deduplicated for rendering (Grateful uses hopeful bucket internally)
// `label` is the internal English value (saved with the check-in); `name` is the shown word.
const FEEL_BUTTONS: { bucket: EmotionBucket; icon: string; label: string; name: TrendsKey; placeholder: TrendsKey }[] = [
  { bucket: "joy",      icon: "happy-outline",         label: "Joy",      name: "emotionJoy",      placeholder: "feelNotePlaceholderJoy" },
  { bucket: "hopeful",  icon: "leaf-outline",          label: "Hopeful",  name: "emotionHopeful",  placeholder: "feelNotePlaceholderHopeful" },
  { bucket: "hopeful",  icon: "heart-outline",         label: "Grateful", name: "emotionGrateful", placeholder: "feelNotePlaceholderGrateful" },
  { bucket: "sadness",  icon: "sad-outline",           label: "Sad",      name: "emotionSadness",  placeholder: "feelNotePlaceholderSadness" },
  { bucket: "stressed", icon: "flash-outline",         label: "Stressed", name: "emotionStressed", placeholder: "feelNotePlaceholderStressed" },
  { bucket: "anger",    icon: "flame-outline",         label: "Angry",    name: "emotionAnger",    placeholder: "feelNotePlaceholderAnger" },
  { bucket: "confused", icon: "help-circle-outline",   label: "Confused", name: "emotionConfused", placeholder: "feelNotePlaceholderConfused" },
  { bucket: "neutral",  icon: "remove-circle-outline", label: "Neutral",  name: "emotionNeutral",  placeholder: "feelNotePlaceholderNeutral" },
];

function FeelSection({
  colors,
  onCheckin,
}: {
  colors: ReturnType<typeof useColors>;
  onCheckin: (emotion: EmotionBucket, label: string, note: string) => void;
}) {
  const { t } = useScreenText("trends", EN_TRENDS);
  const [selected, setSelected] = useState<{ bucket: EmotionBucket; label: string } | null>(null);
  const selectedBtn = selected ? FEEL_BUTTONS.find((b) => b.label === selected.label) : undefined;
  const [note, setNote] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  function handleSave() {
    if (!selected) return;
    onCheckin(selected.bucket, selected.label, note.trim());
    setSelected(null);
    setNote("");
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
    // Was Vibration.vibrate([0, 8, 40, 8]) — a pattern, so silent on iOS,
    // and it ignored the user's haptic setting entirely.
    haptic.receive();
  }

  return (
    <View style={{ marginBottom: 24 }}>
      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
        {t.feelTitle}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {FEEL_BUTTONS.map((btn) => {
          const isActive = selected?.label === btn.label;
          return (
            <TouchableOpacity
              key={btn.label}
              onPress={() => setSelected(isActive ? null : { bucket: btn.bucket, label: btn.label })}
              accessibilityLabel={t[btn.name]}
              accessibilityRole="button"
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 12,
                paddingVertical: 9,
                borderRadius: 12,
                borderWidth: 1.5, minHeight: 40,
                borderColor: isActive ? EMOTION_META[btn.bucket].color : colors.border,
                backgroundColor: isActive
                  ? EMOTION_META[btn.bucket].color.replace(/[\d.]+\)$/, "0.18)")
                  : "transparent",
              }}
            >
              <Ionicons name={btn.icon as any} size={16} color={isActive ? "#fff" : EMOTION_META[btn.bucket].iconColor} />
              <Text style={{ fontSize: 13, color: isActive ? colors.textPrimary : colors.textSecondary, fontWeight: isActive ? "600" : "400" }}>
                {t[btn.name]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {selected && (
        <View style={{ borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12 }}>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>
            {t.feelNoteLabel}
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={selectedBtn ? t[selectedBtn.placeholder] : undefined}
            placeholderTextColor={colors.textSecondary}
            multiline
            returnKeyType="default"
            style={{
              color: colors.textPrimary,
              fontSize: 14,
              lineHeight: 20,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surfaceSoft,
              padding: 10,
              minHeight: 64,
              textAlignVertical: "top",
              marginBottom: 10,
            }}
          />
          <TouchableOpacity
            onPress={handleSave}
            style={{ borderRadius: 999, paddingVertical: 10, paddingHorizontal: 20, backgroundColor: colors.primary, alignItems: "center" }}
          >
            <Text style={{ fontSize: 14, fontWeight: "700", color: colors.onPrimary }}>{t.feelLog}</Text>
          </TouchableOpacity>
        </View>
      )}

      {justSaved && (
        <Text style={{ marginTop: 8, fontSize: 12, color: colors.textSecondary, textAlign: "center" }}>
          {t.feelLogged}
        </Text>
      )}
    </View>
  );
}

// ── Reflection Journal ──────────────────────────────────────────────────────────
const JOURNAL_KEY = "imotara.journal.v1";

type JournalEntry = {
  id: string;
  prompt: string;
  body: string;
  createdAt: number;
};

const JOURNAL_PROMPT_KEYS = promptKeys("journalPrompt", 15);

async function loadJournal(): Promise<JournalEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(JOURNAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

async function saveJournal(entries: JournalEntry[]): Promise<void> {
  await AsyncStorage.setItem(JOURNAL_KEY, JSON.stringify(entries));
}

const THEME_STOP_WORDS = new Set([
  "i","me","my","the","a","an","and","or","but","in","on","at","to","for",
  "of","with","is","are","was","were","it","this","that","have","had","has",
  "do","did","be","been","so","am","not","no","you","we","they","he","she",
  "what","when","how","why","if","can","will","just","more","about","there",
  "from","than","like","your","its","their","really","very","much","still",
  "even","feel","feels","felt","feeling","time","day","days","week","know",
  "think","want","need","get","got","make","made","could","would","should",
  "im","ive","dont","cant","wont","thats","theres","heres","going",
]);

function computeThemes(entries: JournalEntry[]): string[] {
  if (entries.length < 3) return [];
  const wordCount: Record<string, number> = {};
  for (const entry of entries) {
    const words = entry.body.toLowerCase().match(/\b[a-z]{4,}\b/g) ?? [];
    for (const w of words) {
      if (!THEME_STOP_WORDS.has(w)) wordCount[w] = (wordCount[w] ?? 0) + 1;
    }
  }
  return Object.entries(wordCount)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word]) => word);
}

const JOURNAL_EMOTION_PROMPT_KEYS: Record<string, TrendsKey[]> = Object.fromEntries(
  (["sadness", "stressed", "anger", "confused", "hopeful", "joy"] as const).map(
    (e) => [e, promptKeys(`journalPrompt${cap(e)}`, 5)],
  ),
);

function JournalSection({ colors, topEmotion, notify }: {
  colors: ReturnType<typeof useColors>;
  topEmotion?: EmotionBucket;
  // Owned by TrendsScreenContent: one Toast per screen, passed down explicitly
  // rather than through the shared bus, which ConnectScreen already holds.
  notify: (message: string, kind?: "error" | "info" | "success") => void;
}) {
  const { t, lang } = useScreenText("trends", EN_TRENDS);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [expandedEntry, setExpandedEntry] = useState<JournalEntry | null>(null);

  const dayIndex = Math.floor(Date.now() / 86400000);
  const emotionBank = topEmotion && topEmotion !== "neutral" ? JOURNAL_EMOTION_PROMPT_KEYS[topEmotion] : undefined;
  const todayPrompt = t[emotionBank
    ? emotionBank[dayIndex % emotionBank.length]
    : JOURNAL_PROMPT_KEYS[dayIndex % JOURNAL_PROMPT_KEYS.length]];
  const todayKey = new Date().toISOString().slice(0, 10);
  const hasEntryToday = entries.some((e) => new Date(e.createdAt).toISOString().slice(0, 10) === todayKey);

  useEffect(() => {
    loadJournal().then(setEntries);
  }, []);

  const handleSave = async () => {
    const trimmed = body.trim();
    if (!trimmed) return;
    let next: JournalEntry[];
    if (editingId) {
      next = entries.map((e) => e.id === editingId ? { ...e, body: trimmed } : e);
    } else {
      const entry: JournalEntry = {
        id: `j-${Date.now()}`,
        prompt: todayPrompt,
        body: trimmed,
        createdAt: Date.now(),
      };
      next = [entry, ...entries];
    }
    setEntries(next);
    await saveJournal(next);
    setBody("");
    setEditingId(null);
    setShowForm(false);
  };

  const handleEdit = (entry: JournalEntry) => {
    setEditingId(entry.id);
    setBody(entry.body);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    appAlert(t.journalDeleteTitle, t.cannotUndo, [
      { text: t.cancel, style: "cancel" },
      {
        text: t.delete, style: "destructive",
        onPress: async () => {
          const next = entries.filter((e) => e.id !== id);
          setEntries(next);
          await saveJournal(next);
        },
      },
    ]);
  };

  const handleExport = async () => {
    if (entries.length === 0) { notify(t.journalExportEmpty, "info"); return; }
    const lines = entries.map((e) => {
      const date = fmtDate(e.createdAt, lang, { day: "numeric", month: "long", year: "numeric" });
      return fmt(t.journalExportEntry, { date, prompt: e.prompt, body: e.body });
    });
    try {
      await Share.share({ message: [t.journalExportHeading, "=".repeat(32), "", ...lines].join("\n\n"), title: t.shareTitle });
    } catch {}
  };

  const recent = entries.slice(0, 5);
  const themes = useMemo(() => computeThemes(entries), [entries]);

  return (
    <View style={{ marginTop: 28 }}>
      <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1 }}>
            {t.journalTitle}
          </Text>
          {emotionBank && topEmotion && (
            <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: EMOTION_META[topEmotion].color.replace(/[\d.]+\)$/, "0.18)"), borderWidth: 1, borderColor: EMOTION_META[topEmotion].color }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                <Ionicons name={EMOTION_META[topEmotion].icon as any} size={9} color={colors.textPrimary} />
                <Text style={{ fontSize: 9, color: colors.textPrimary, fontWeight: "600" }}>{t.journalMoodMatched}</Text>
              </View>
            </View>
          )}
        </View>
        {entries.length > 0 && (
          <TouchableOpacity onPress={handleExport} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={{ fontSize: 12, color: colors.primary, fontWeight: "600" }}>{t.journalExport}</Text>
            <Text style={{ fontSize: 13 }}>↗</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Today's prompt + write CTA */}
      {!showForm && (
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 14, marginBottom: 10 }}>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 6 }}>{t.journalTodayPrompt}</Text>
          <Text style={{ fontSize: 14, color: colors.textPrimary, lineHeight: 20, fontStyle: "italic", marginBottom: 12 }}>
            {fmt(t.quoted, { text: todayPrompt })}
          </Text>
          <TouchableOpacity
            onPress={() => { setEditingId(null); setBody(""); setShowForm(true); }}
            style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.primary }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.onPrimary }}>
              {hasEntryToday ? t.journalWriteAnother : t.journalWriteNow}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Write / edit form */}
      {showForm && (
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 14, marginBottom: 10 }}>
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: 8, fontStyle: "italic" }}>
            {editingId ? t.journalEditEntry : fmt(t.quoted, { text: todayPrompt })}
          </Text>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={t.journalPlaceholder}
            placeholderTextColor={colors.textSecondary}
            multiline
            returnKeyType="default"
            style={{
              minHeight: 100,
              color: colors.textPrimary,
              fontSize: 14,
              lineHeight: 22,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surfaceSoft,
              padding: 10,
              marginBottom: 10,
              textAlignVertical: "top",
            }}
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TouchableOpacity onPress={handleSave} disabled={!body.trim()}
              style={{ flex: 1, borderRadius: 999, paddingVertical: 9, backgroundColor: body.trim() ? colors.primary : "rgba(148,163,184,0.2)", alignItems: "center" }}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: body.trim() ? colors.onPrimary : colors.textSecondary }}>{t.save}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setShowForm(false); setEditingId(null); setBody(""); }}
              style={{ flex: 1, borderRadius: 999, paddingVertical: 9, borderWidth: 1, borderColor: colors.border, alignItems: "center" }}>
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>{t.cancel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Past entries */}
      {recent.map((entry) => {
        const dateStr = fmtDate(entry.createdAt, lang, { day: "numeric", month: "short" });
        const isLong = entry.body.length > 200;
        return (
          <TouchableOpacity
            key={entry.id}
            activeOpacity={isLong ? 0.7 : 1}
            onPress={isLong ? () => setExpandedEntry(entry) : undefined}
            style={{ borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, padding: 12, marginBottom: 8 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>{dateStr}</Text>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity onPress={() => handleEdit(entry)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={{ fontSize: 11, color: colors.primary }}>{t.edit}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(entry.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={{ fontSize: 11, color: colors.dangerSoft }}>{t.delete}</Text>
                </TouchableOpacity>
              </View>
            </View>
            <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: "italic", marginBottom: 4 }} numberOfLines={1}>
              {entry.prompt}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 18 }} numberOfLines={4}>
              {entry.body}
            </Text>
            {isLong && (
              <Text style={{ fontSize: 11, color: colors.primary, marginTop: 4 }}>{t.readMore}</Text>
            )}
          </TouchableOpacity>
        );
      })}

      {/* Full-entry modal */}
      <Modal supportedOrientations={["portrait", "landscape"]}
        visible={expandedEntry !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setExpandedEntry(null)}
      >
        <TouchableOpacity
          {...tvNotFocusable}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 24 }}
          activeOpacity={1}
          onPress={() => setExpandedEntry(null)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}} {...tvNotFocusable}>
            <View style={{ backgroundColor: colors.surface, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: colors.border }}>
              {expandedEntry && (
                <>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6 }}>
                    {fmtDate(expandedEntry.createdAt, lang, { day: "numeric", month: "long", year: "numeric" })}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: "italic", marginBottom: 12 }}>
                    {expandedEntry.prompt}
                  </Text>
                  <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                    <Text style={{ fontSize: 14, color: colors.textPrimary, lineHeight: 22 }}>
                      {expandedEntry.body}
                    </Text>
                  </ScrollView>
                  <TouchableOpacity
                    onPress={() => setExpandedEntry(null)}
                    style={{ alignSelf: "flex-end", marginTop: 16, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border }}
                  >
                    <Text style={{ fontSize: 13, color: colors.textPrimary }}>{t.close}</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Recurring journal themes */}
      {themes.length > 0 && (
        <View style={{ marginTop: 16, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12 }}>
          <Text style={{ fontSize: 10, fontWeight: "700", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>
            {t.journalThemesTitle}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {themes.map((theme) => (
              <View key={theme} style={{ borderRadius: 999, borderWidth: 1, borderColor: "rgba(99,102,241,0.3)", backgroundColor: "rgba(99,102,241,0.1)", paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ fontSize: 11, color: colors.indigoSoft, textTransform: "capitalize" }}>{theme}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontSize: 10, color: colors.textSecondary, marginTop: 8 }}>
            {t.journalThemesNote}
          </Text>
        </View>
      )}
    </View>
  );
}

// ── Future Letters ─────────────────────────────────────────────────────────────
const FUTURE_LETTERS_KEY = "imotara.futureletters.v1";

type FutureLetter = {
  id: string;
  body: string;
  createdAt: number;
  unlockAt: number;
  unlocked: boolean;
};

async function loadFutureLetters(): Promise<FutureLetter[]> {
  try {
    const raw = await AsyncStorage.getItem(FUTURE_LETTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

async function saveFutureLetters(letters: FutureLetter[]): Promise<void> {
  await AsyncStorage.setItem(FUTURE_LETTERS_KEY, JSON.stringify(letters));
}

function FutureLetterSection({ colors }: { colors: ReturnType<typeof useColors> }) {
  const { t } = useScreenText("trends", EN_TRENDS);
  const [letters, setLetters] = useState<FutureLetter[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [body, setBody] = useState("");
  const [days, setDays] = useState(30);
  const [revealedId, setRevealedId] = useState<string | null>(null);
  const now = Date.now();

  useEffect(() => {
    loadFutureLetters().then((loaded) => {
      // Mark newly unlocked letters
      const updated = loaded.map((l) => ({ ...l, unlocked: l.unlocked || l.unlockAt <= Date.now() }));
      setLetters(updated);
    });
  }, []);

  function handleSave() {
    const text = body.trim();
    if (!text) return;
    const letter: FutureLetter = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      body: text,
      createdAt: now,
      unlockAt: now + days * 86_400_000,
      unlocked: false,
    };
    const updated = [letter, ...letters];
    setLetters(updated);
    saveFutureLetters(updated);
    setBody("");
    setShowForm(false);
  }

  function handleDelete(id: string) {
    appAlert(t.futureDeleteTitle, t.cannotUndo, [
      { text: t.cancel, style: "cancel" },
      { text: t.delete, style: "destructive", onPress: () => {
        const updated = letters.filter((l) => l.id !== id);
        setLetters(updated);
        saveFutureLetters(updated);
      }},
    ]);
  }

  const unlocked = letters.filter((l) => l.unlocked);
  const locked = letters.filter((l) => !l.unlocked);

  return (
    <View style={{ marginTop: 28 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <View>
          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1 }}>
            {t.futureTitle}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2, opacity: 0.7 }}>
            {t.futureSub}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setShowForm((v) => !v)}
          style={{ borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <Text style={{ fontSize: 12, color: colors.textPrimary }}>{showForm ? t.cancel : t.futureWrite}</Text>
        </TouchableOpacity>
      </View>

      {showForm && (
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 14, marginBottom: 12 }}>
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={t.futurePlaceholder}
            placeholderTextColor={colors.textSecondary}
            multiline
            returnKeyType="default"
            numberOfLines={5}
            style={{ fontSize: 13, color: colors.textPrimary, minHeight: 90, textAlignVertical: "top", marginBottom: 12 }}
          />
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 8 }}>{t.futureUnlockIn}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {[7, 30, 90, 180, 365].map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => setDays(d)}
                style={{
                  borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 9, minHeight: 40,
                  borderColor: days === d ? colors.primary : colors.border,
                  backgroundColor: days === d ? colors.primaryTint : "transparent",
                }}
              >
                <Text style={{ fontSize: 11, color: days === d ? colors.primary : colors.textSecondary }}>
                  {d === 365 ? t.futureOneYear : fmt(t.futureDaysShort, { n: d })}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            onPress={handleSave}
            disabled={!body.trim()}
            style={{ borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: body.trim() ? colors.primary : colors.surfaceSoft, alignSelf: "flex-end", opacity: body.trim() ? 1 : 0.5 }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: body.trim() ? colors.onPrimary : colors.textSecondary }}>{t.futureSeal}</Text>
          </TouchableOpacity>
        </View>
      )}

      {unlocked.map((l) => (
        <View key={l.id} style={{ borderRadius: 14, borderWidth: 1, borderColor: "rgba(52,211,153,0.35)", backgroundColor: "rgba(52,211,153,0.06)", padding: 14, marginBottom: 8 }}>
          <Text style={{ fontSize: 11, fontWeight: "600", color: colors.success, marginBottom: 6 }}>
            {fmt(t.futureUnlocked, { n: Math.round((now - l.createdAt) / 86_400_000) })}
          </Text>
          {revealedId === l.id ? (
            <>
              <Text style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 20 }}>{l.body}</Text>
              <TouchableOpacity onPress={() => handleDelete(l.id)} style={{ marginTop: 8 }}>
                <Text style={{ fontSize: 11, color: "rgba(248,113,113,0.8)" }}>{t.delete}</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity onPress={() => setRevealedId(l.id)}>
              <Text style={{ fontSize: 12, color: colors.primary }}>{t.futureOpen}</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}

      {locked.map((l) => {
        const daysLeft = Math.ceil((l.unlockAt - now) / 86_400_000);
        return (
          <View key={l.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8 }}>
            <View>
              <Text style={{ fontSize: 12, color: colors.textPrimary }}>{t.futureSealed}</Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                {fmt(daysLeft !== 1 ? t.futureUnlocksIn : t.futureUnlocksInOne, { n: daysLeft })}
              </Text>
            </View>
            <TouchableOpacity onPress={() => handleDelete(l.id)}>
              <Text style={{ fontSize: 11, color: "rgba(248,113,113,0.8)" }}>{t.delete}</Text>
            </TouchableOpacity>
          </View>
        );
      })}

      {letters.length === 0 && !showForm && (
        <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: "italic" }}>
          {t.futureEmpty}
        </Text>
      )}
    </View>
  );
}

// ── Radar chart (zero-dep, pure RN Views) ──────────────────────────────────────
function LineSegment({
  x1, y1, x2, y2, color, thickness = 1,
}: { x1: number; y1: number; x2: number; y2: number; color: string; thickness?: number }) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length < 0.5) return null;
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  return (
    <View
      style={{
        position: "absolute",
        width: length,
        height: thickness,
        left: midX - length / 2,
        top: midY - thickness / 2,
        backgroundColor: color,
        transform: [{ rotate: `${angle}deg` }],
      }}
    />
  );
}

type EmotionBucket =
  | "sadness"
  | "stressed"
  | "anger"
  | "confused"
  | "hopeful"
  | "joy"
  | "neutral";

// `label` = the en.json key of the shown name (emoLabel); ids are unchanged.
const EMOTION_META: Record<EmotionBucket, { emoji: string; icon: string; iconColor: string; color: string; label: TrendsKey }> = {
  sadness:  { emoji: "💙", icon: "sad-outline",          iconColor: "#60a5fa", color: "rgba(37,99,235,0.70)",   label: "emotionSadness" },
  stressed: { emoji: "💛", icon: "flash-outline",         iconColor: "#facc15", color: "rgba(202,138,4,0.70)",   label: "emotionStressed" },
  anger:    { emoji: "❤️", icon: "flame-outline",         iconColor: "#f87171", color: "rgba(220,38,38,0.70)",   label: "emotionAnger" },
  confused: { emoji: "🟣", icon: "help-circle-outline",   iconColor: "#c084fc", color: "rgba(124,58,237,0.70)",  label: "emotionConfused" },
  hopeful:  { emoji: "💚", icon: "leaf-outline",          iconColor: "#4ade80", color: "rgba(5,150,105,0.70)",   label: "emotionHopeful" },
  joy:      { emoji: "😄", icon: "happy-outline",         iconColor: "#facc15", color: "rgba(250,204,21,0.80)",  label: "emotionJoy" },
  neutral:  { emoji: "⚪️", icon: "remove-circle-outline", iconColor: "#94a3b8", color: "rgba(100,116,139,0.55)", label: "emotionNeutral" },
};
const emoLabel = (t: TT, b: EmotionBucket) => t[EMOTION_META[b].label];

// 6-axis radar — joy(top), hopeful(top-right), sadness(bottom-right),
// stressed(bottom), anger(bottom-left), confused(top-left)
const RADAR_AXES: { key: EmotionBucket; angleDeg: number }[] = [
  { key: "joy",      angleDeg: -90  },
  { key: "hopeful",  angleDeg: -30  },
  { key: "sadness",  angleDeg:  30  },
  { key: "stressed", angleDeg:  90  },
  { key: "anger",    angleDeg:  150 },
  { key: "confused", angleDeg: -150 },
];

const EmotionRadarChart = React.memo(function EmotionRadarChart({
  weekFreq,
  maxCount,
  colors,
}: {
  weekFreq: Partial<Record<EmotionBucket, number>>;
  maxCount: number;
  colors: ReturnType<typeof useColors>;
}) {
  const { t } = useScreenText("trends", EN_TRENDS);
  const SIZE = 220;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const MAX_R = 78;

  const toXY = (angleDeg: number, r: number) => ({
    x: CX + r * Math.cos((angleDeg * Math.PI) / 180),
    y: CY + r * Math.sin((angleDeg * Math.PI) / 180),
  });

  const dataPoints = RADAR_AXES.map(({ key, angleDeg }) => {
    const count = weekFreq[key] ?? 0;
    const v = maxCount > 0 ? Math.min(1, count / maxCount) : 0;
    return { ...toXY(angleDeg, MAX_R * Math.max(0.06, v)), key, v };
  });

  const spokeEnds = RADAR_AXES.map(({ angleDeg }) => toXY(angleDeg, MAX_R));

  return (
    <View style={{ width: SIZE, height: SIZE, position: "relative", alignSelf: "center" }}>
      {/* Concentric rings */}
      {[0.33, 0.66, 1.0].map((r, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            width: MAX_R * 2 * r,
            height: MAX_R * 2 * r,
            borderRadius: MAX_R * r,
            borderWidth: 1,
            borderColor: "rgba(148,163,184,0.18)",
            left: CX - MAX_R * r,
            top: CY - MAX_R * r,
          }}
        />
      ))}

      {/* Spoke lines */}
      {spokeEnds.map((end, i) => (
        <LineSegment key={i} x1={CX} y1={CY} x2={end.x} y2={end.y} color="rgba(148,163,184,0.2)" />
      ))}

      {/* Data polygon edges */}
      {dataPoints.map((pt, i) => {
        const next = dataPoints[(i + 1) % dataPoints.length];
        return (
          <LineSegment key={i} x1={pt.x} y1={pt.y} x2={next.x} y2={next.y} color="rgba(99,102,241,0.65)" thickness={2} />
        );
      })}

      {/* Data dots */}
      {dataPoints.map((pt, i) => {
        const meta = EMOTION_META[pt.key];
        return (
          <View
            key={i}
            style={{
              position: "absolute",
              width: 10, height: 10, borderRadius: 5,
              backgroundColor: meta.color,
              left: pt.x - 5,
              top: pt.y - 5,
              borderWidth: 1.5,
              borderColor: "#fff",
            }}
          />
        );
      })}

      {/* Axis labels */}
      {RADAR_AXES.map(({ key, angleDeg }, i) => {
        const pos = toXY(angleDeg, MAX_R + 22);
        const meta = EMOTION_META[key];
        return (
          <View key={i} style={{ position: "absolute", left: pos.x - 26, top: pos.y - 10, width: 52, alignItems: "center" }}>
            <Ionicons name={meta.icon as any} size={10} color={meta.iconColor} />
            <Text style={{ fontSize: 9, color: colors.textSecondary, textAlign: "center" }}>{emoLabel(t, key)}</Text>
          </View>
        );
      })}
    </View>
  );
});

// ── 30-day mood line chart ──────────────────────────────────────────────────────
const EMOTION_VALENCE: Record<EmotionBucket, number> = {
  joy:      1.00,
  hopeful:  0.80,
  neutral:  0.50,
  confused: 0.40,
  stressed: 0.28,
  anger:    0.20,
  sadness:  0.10,
};

const MoodLineChart = React.memo(function MoodLineChart({
  data,
  colors,
}: {
  data: { key: string; dominant: EmotionBucket; count: number }[];
  colors: ReturnType<typeof useColors>;
}) {
  const { t, lang } = useScreenText("trends", EN_TRENDS);
  const { width: screenW } = useWindowDimensions();
  const W = screenW - 56; // 16px scroll padding each side + 12px card padding each side
  const H = 120;
  const PAD_X = 20;
  const PAD_Y = 12;
  const LABEL_H = 16;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_Y * 2 - LABEL_H;

  const hasData = data.some((d) => d.count > 0);
  if (!hasData) {
    return (
      <View style={{ height: H, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontSize: 11, color: colors.textSecondary, fontStyle: "italic" }}>
          {t.moodChartEmpty}
        </Text>
      </View>
    );
  }

  const n = data.length;
  const pts = data.map((d, i) => {
    const val = d.count === 0 ? null : EMOTION_VALENCE[d.dominant];
    const x = PAD_X + (i / (n - 1)) * plotW;
    const y = val == null ? null : PAD_Y + (1 - val) * plotH;
    return { x, y, count: d.count, dominant: d.dominant };
  });

  const segments: { x1: number; y1: number; x2: number; y2: number; dominant: EmotionBucket }[] = [];
  let prev: { x: number; y: number; dominant: EmotionBucket } | null = null;
  for (const pt of pts) {
    if (pt.y != null) {
      if (prev) {
        segments.push({ x1: prev.x, y1: prev.y, x2: pt.x, y2: pt.y, dominant: pt.dominant });
      }
      prev = { x: pt.x, y: pt.y, dominant: pt.dominant };
    }
  }

  // Date labels at day 0, ~10, ~20, 29
  const labelIdxs = [0, 9, 19, 29].filter((i) => i < n);

  return (
    <View style={{ width: W, alignSelf: "center" }}>
      <View style={{ width: W, height: H, position: "relative" }}>
        {/* Y-axis labels */}
        {([[t.moodAxisHi, 0.95], [t.moodAxisMid, 0.5], [t.moodAxisLo, 0.05]] as [string, number][]).map(([label, v], i) => {
          const y = PAD_Y + (1 - v) * plotH;
          return (
            <View key={i}>
              <View style={{ position: "absolute", left: PAD_X, right: PAD_X, top: y, height: 1, backgroundColor: "rgba(148,163,184,0.10)" }} />
              <Text style={{ position: "absolute", fontSize: 8, left: 0, top: y - 5, color: "rgba(148,163,184,0.55)" }}>{label}</Text>
            </View>
          );
        })}

        {/* Line segments */}
        {segments.map((seg, i) => (
          <LineSegment
            key={i}
            x1={seg.x1} y1={seg.y1}
            x2={seg.x2} y2={seg.y2}
            color={EMOTION_META[seg.dominant].color}
            thickness={2}
          />
        ))}

        {/* Data dots */}
        {pts.filter((pt) => pt.y != null).map((pt, i) => (
          <View
            key={i}
            style={{
              position: "absolute",
              width: 6, height: 6, borderRadius: 3,
              backgroundColor: EMOTION_META[pt.dominant].color,
              left: pt.x - 3,
              top: pt.y! - 3,
              borderWidth: 1,
              borderColor: colors.surface,
            }}
          />
        ))}

        {/* X-axis date labels */}
        {labelIdxs.map((idx) => {
          const d = new Date();
          d.setHours(0, 0, 0, 0);
          d.setDate(d.getDate() - (n - 1 - idx));
          const label = fmtDate(d, lang, { day: "numeric", month: "short" });
          const x = PAD_X + (idx / (n - 1)) * plotW;
          return (
            <Text
              key={idx}
              style={{ position: "absolute", fontSize: 8, color: colors.textSecondary, left: x - 14, top: H - LABEL_H, width: 30, textAlign: "center" }}
            >
              {label}
            </Text>
          );
        })}
      </View>
    </View>
  );
});

function mapEmotionToKey(raw?: string): EmotionBucket {
  if (!raw) return "neutral";
  const s = raw.toLowerCase();
  if (s.includes("sad") || s.includes("low") || s.includes("lonely") || s.includes("depress")) return "sadness";
  if (s.includes("stress") || s.includes("tense") || s.includes("anxious") || s.includes("worried") || s.includes("panic")) return "stressed";
  if (s.includes("ang") || s.includes("frustrat") || s.includes("upset") || s.includes("irritat")) return "anger";
  if (s.includes("confus") || s.includes("stuck") || s.includes("unsure") || s.includes("numb")) return "confused";
  if (s.includes("hope") || s.includes("grateful") || s.includes("relief") || s.includes("light")) return "hopeful";
  if (s.includes("joy") || s.includes("happy") || s.includes("excit") || s.includes("playful")) return "joy";
  return "neutral";
}

function dayLabel(date: Date, t: TT, lang: string, short = false): string {
  const today = new Date();
  const diff = Math.floor((today.getTime() - date.getTime()) / 86_400_000);
  if (diff === 0) return t.today;
  if (diff === 1) return t.yesterday;
  // short = the weekday alone (the 7-day dots); was the first word of "Wed 31".
  return fmtDate(date, lang, short ? { weekday: "short" } : { weekday: "short", day: "numeric" });
}

function toDateKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function todayKey(): string {
  return toDateKey(Date.now());
}

/** Returns consecutive-day streak ending today (or yesterday). */
function computeStreak(activeDays: Set<string>): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = toDateKey(d.getTime());
    if (activeDays.has(key)) {
      streak++;
    } else {
      // Allow today to be empty (user hasn't chatted yet today)
      if (i === 0) continue;
      break;
    }
  }
  return streak;
}

// ── EN-4: 30-Day Reflection Challenge ────────────────────────────────────────
const CHALLENGE_KEY_MOBILE = "imotara.challenge30.v1";
const CHALLENGE_PROMPT_KEYS = promptKeys("challengePrompt", 30);

type ChallengeStateMobile = { startDate: string; completedDays: number[] };

async function loadChallengeMobile(): Promise<ChallengeStateMobile> {
  try {
    const raw = await AsyncStorage.getItem(CHALLENGE_KEY_MOBILE);
    if (raw) {
      const p = JSON.parse(raw);
      if (p?.startDate && Array.isArray(p.completedDays)) return p;
    }
  } catch {}
  return { startDate: new Date().toISOString().slice(0, 10), completedDays: [] };
}

async function saveChallengeMobile(state: ChallengeStateMobile) {
  try { await AsyncStorage.setItem(CHALLENGE_KEY_MOBILE, JSON.stringify(state)); } catch {}
}

function getChallengeDayMobile(startDate: string): number {
  const start = new Date(startDate).setHours(0, 0, 0, 0);
  const today = new Date().setHours(0, 0, 0, 0);
  return Math.floor((today - start) / 86_400_000);
}

function ChallengeWidget({ colors }: { colors: any }) {
  const { t } = useScreenText("trends", EN_TRENDS);
  const [challenge, setChallenge] = useState<ChallengeStateMobile | null>(null);

  useEffect(() => {
    loadChallengeMobile().then(setChallenge);
  }, []);

  async function startChallenge() {
    const next: ChallengeStateMobile = { startDate: new Date().toISOString().slice(0, 10), completedDays: [] };
    await saveChallengeMobile(next);
    setChallenge(next);
  }

  async function markToday() {
    if (!challenge) return;
    const day = getChallengeDayMobile(challenge.startDate);
    if (challenge.completedDays.includes(day)) return;
    const next = { ...challenge, completedDays: [...challenge.completedDays, day] };
    await saveChallengeMobile(next);
    setChallenge(next);
  }

  if (!challenge) return null;

  const dayIndex = getChallengeDayMobile(challenge.startDate);
  const currentDay = Math.min(dayIndex, 29);
  const isComplete = dayIndex >= 30;
  const todayDone = challenge.completedDays.includes(dayIndex);
  const totalDone = challenge.completedDays.length;
  const prompt = t[CHALLENGE_PROMPT_KEYS[currentDay] ?? CHALLENGE_PROMPT_KEYS[29]];

  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 14, marginBottom: 12, marginTop: 4 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <View>
          <Text style={{ fontSize: 9, fontWeight: "700", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 2 }}>{t.challengeTitle}</Text>
          <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary }}>
            {isComplete ? t.challengeComplete : fmt(t.challengeDay, { n: currentDay + 1 })}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 11, color: colors.textSecondary }}>{totalDone}/30</Text>
          <TouchableOpacity onPress={startChallenge}>
            <Text style={{ fontSize: 10, color: colors.textSecondary, textDecorationLine: "underline" }}>{t.challengeRestart}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Progress dots */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginBottom: 10 }}>
        {Array.from({ length: 30 }, (_, i) => {
          const done = challenge.completedDays.includes(i);
          const isToday = i === dayIndex && dayIndex < 30;
          const isFuture = i > dayIndex;
          return (
            <View
              key={i}
              style={{
                width: 12, height: 12, borderRadius: 6,
                backgroundColor: done ? "#10b981" : isToday ? "#6366f1" : colors.surfaceSoft,
                borderWidth: isToday ? 1.5 : 0,
                borderColor: isToday ? "rgba(99,102,241,0.5)" : "transparent",
              }}
            />
          );
        })}
      </View>

      {!isComplete && (
        <>
          <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18, fontStyle: "italic", marginBottom: 10 }}>
            {fmt(t.quotedCurly, { text: prompt })}
          </Text>
          {!todayDone ? (
            <TouchableOpacity
              onPress={markToday}
              style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, borderColor: "rgba(16,185,129,0.35)", backgroundColor: "rgba(16,185,129,0.1)" }}
            >
              <Ionicons name="checkmark-outline" size={13} color={colors.successSoft} />
              <Text style={{ fontSize: 11, fontWeight: "600", color: colors.successSoft }}>{t.challengeMark}</Text>
            </TouchableOpacity>
          ) : (
            <Text style={{ fontSize: 11, color: colors.successSoft }}>{t.challengeMarked}</Text>
          )}
        </>
      )}
    </View>
  );
}

// ── Letters from Imotara ─────────────────────────────────────────────────────

function LettersFromImotara({ colors, companionGender, lang }: { colors: any; companionGender?: string; lang?: string }) {
  const { t } = useScreenText("trends", EN_TRENDS);
  const [letters, setLetters] = useState<CompanionLetter[]>([]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    loadLetterArchive().then((archive) => {
      // Show newest first
      setLetters([...archive].reverse());
    });
  }, []);

  if (letters.length === 0) return null;

  return (
    <View style={{ marginTop: 24 }}>
      <TouchableOpacity
        onPress={() => setExpanded((v) => !v)}
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}
        activeOpacity={0.7}
      >
        <View>
          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1 }}>
            {t.lettersTitle}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
            {fmt(letters.length !== 1 ? t.lettersCount : t.lettersCountOne, { n: letters.length })}
          </Text>
        </View>
        <Ionicons name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.textSecondary} />
      </TouchableOpacity>

      {expanded && (
        <View>
          {letters.map((letter, i) => (
            <CompanionLetterCard
              key={letter.id}
              letter={letter}
              colors={colors}
              companionGender={companionGender}
              lang={lang}
              defaultExpanded={i === 0}
              onUpdate={(updated) => {
                setLetters((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
              }}
            />
          ))}
        </View>
      )}

      {!expanded && letters[0] && (
        <CompanionLetterCard
          letter={letters[0]}
          colors={colors}
          companionGender={companionGender}
          lang={lang}
          defaultExpanded={false}
          onUpdate={(updated) => {
            setLetters((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
          }}
        />
      )}
    </View>
  );
}

// ── TrendsScreen shell ────────────────────────────────────────────────────────
// Defers the heavy content mount until after tab-switch animation completes,
// preventing blank frames caused by 43 hook initialisations firing simultaneously.
// useFocusEffect + setTimeout is reliable in production Hermes builds unlike
// InteractionManager.runAfterInteractions which fires immediately on fast devices.
export default function TrendsScreen() {
  const { colors: colors_early, isDark } = useTheme();
  const [screenReady, setScreenReady] = useState(false);
  const prevIsDarkRef = React.useRef(isDark);
  const themeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      setScreenReady(false);
      const timer = setTimeout(() => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => { setScreenReady(true); });
        });
      }, 150);
      return () => { clearTimeout(timer); setScreenReady(false); };
    }, [])
  );

  // Theme-change blank screen fix — double RAF pattern
  React.useEffect(() => {
    if (prevIsDarkRef.current === isDark) return;
    prevIsDarkRef.current = isDark;
    if (themeTimerRef.current) clearTimeout(themeTimerRef.current);
    setScreenReady(false);
    themeTimerRef.current = setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => { setScreenReady(true); });
      });
    }, 350);
    return () => { if (themeTimerRef.current) clearTimeout(themeTimerRef.current); };
  }, [isDark]);

  if (!screenReady) {
    return (
      <View style={{ flex: 1, backgroundColor: colors_early.background, alignItems: "center", justifyContent: "center" }}>
        <StatusFallback k="loadingTrends" />
      </View>
    );
  }

  return <TrendsScreenContent />;
}

function TrendsScreenContent() {
  const colors = useColors();
  const { t, lang } = useScreenText("trends", EN_TRENDS);
  const toastRef = useRef<ToastHandle>(null);
  const notify = useCallback(
    (message: string, kind: "error" | "info" | "success" = "error") => toastRef.current?.show(message, kind),
    [],
  );
  const { isDark } = useTheme();
  const navigation = useNavigation<any>();
  const store = useHistoryStore() as any;
  const history: any[] = store.history ?? [];
  const addToHistory: ((item: any) => void) | undefined = store.addToHistory;
  const { toneContext, localUserScopeId, featureTipsEnabled, licenseTier } = useSettings() as any;

  // ── Pending insights from Chat ─────────────────────────────────────────────
  const [pendingInsights, setPendingInsights] = useState<InsightPayload>({});

  useFocusEffect(
    useCallback(() => {
      loadPendingInsights().then(setPendingInsights).catch(() => {});
      clearBadge().catch(() => {});
    }, [])
  );

  // Badge resets when user visits Trends — cards remain visible until individually dismissed.
  const [featureTipDismissed, setFeatureTipDismissed] = useState(false);
  const { accessToken } = useAuth();

  const handleCheckin = (emotion: EmotionBucket, label: string, note: string) => {
    if (!addToHistory) return;
    addToHistory({
      id: `feel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: note || `Feeling ${label.toLowerCase()} right now.`,
      from: "user",
      timestamp: Date.now(),
      emotion: label.toLowerCase(),
      isSynced: false,
    });
  };

  const [isRefreshing, setIsRefreshing] = useState(false);
  const handleRefresh = React.useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try { await store.pushHistoryToRemote?.(); } catch { /* ignore */ }
    finally { setIsRefreshing(false); }
  }, [isRefreshing, store]);

  const [moodChartEnabled, setMoodChartEnabled] = useState(true);
  useEffect(() => { AsyncStorage.getItem("imotara.mood.chart.show.v1").then((v) => setMoodChartEnabled(v !== "0")).catch(() => {}); }, []);

  const [challengeShow, setChallengeShow] = useState(true);
  useEffect(() => { AsyncStorage.getItem("imotara.challenge.show.v1").then((v) => setChallengeShow(v !== "0")).catch(() => {}); }, []);

  const [journalShow, setJournalShow] = useState(true);
  useEffect(() => { AsyncStorage.getItem("imotara.journal.show.v1").then((v) => setJournalShow(v !== "0")).catch(() => {}); }, []);

  // Reflection journal streak — consecutive days with a journal entry (mirrors web Grow page)
  const [journalStreak, setJournalStreak] = useState(0);
  useEffect(() => {
    loadJournal().then((entries) => {
      if (entries.length === 0) return;
      const days = new Set(entries.map((e) => new Date(e.createdAt).toISOString().slice(0, 10)));
      let s = 0;
      const today = new Date();
      for (let i = 0; i <= 365; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        if (days.has(d.toISOString().slice(0, 10))) { s++; } else if (i === 0) { /* grace: skip today if not written yet */ } else { break; }
      }
      setJournalStreak(s);
    }).catch(() => {});
  }, []);

  const [yearReview, setYearReview] = useState<YearReview | null>(null);
  const [yearReviewLoading, setYearReviewLoading] = useState(false);
  const [yearReviewExpanded, setYearReviewExpanded] = useState(false);

  useEffect(() => {
    const y = reviewYear();
    loadStoredYearReview(y).then((stored) => {
      if (stored) { setYearReview(stored); return; }
      if (history.length < 30) return;
      setYearReviewLoading(true);
      const userName = (toneContext as any)?.user?.name ?? "you";
      generateYearReview(history, userName, y, localUserScopeId, accessToken ?? undefined)
        .then((review) => { if (review) setYearReview(review); })
        .finally(() => setYearReviewLoading(false));
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.length]);

  // Only look at user messages (they carry emotion)
  const userMsgs = useMemo(() =>
    history
      .filter((h) => h.from === "user" && h.timestamp)
      .sort((a, b) => a.timestamp - b.timestamp),
    [history],
  );

  // Last 7 days of user messages grouped by day — memoized so byDay doesn't cascade
  const recent = useMemo(() => {
    const cutoff = Date.now() - 7 * 86_400_000;
    return userMsgs.filter((m) => m.timestamp >= cutoff);
  }, [userMsgs]);

  // All days that have any user message (for streak calculation)
  const allActiveDays = useMemo(() => {
    const s = new Set<string>();
    for (const m of userMsgs) s.add(toDateKey(m.timestamp));
    return s;
  }, [userMsgs]);

  const streak = useMemo(() => computeStreak(allActiveDays), [allActiveDays]);
  const chattedToday = allActiveDays.has(todayKey());

  // EN-5: Social Proof Benchmarking
  const [socialProof, setSocialProof] = useState<{ percentileBetter: number; userActiveDays: number } | null>(null);
  useEffect(() => {
    const apiBase = (process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL ?? "").replace(/\/$/, "");
    if (!apiBase) return;
    fetchWithTimeout(`${apiBase}/api/social-proof`, {}, 10_000)
      .then((r) => r.json())
      .then((data) => {
        if (data.available) setSocialProof({ percentileBetter: data.percentileBetter, userActiveDays: data.userActiveDays });
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Group by calendar day (key = "YYYY-MM-DD")
  const byDay = useMemo(() => {
    const map: Record<string, EmotionBucket[]> = {};
    for (const m of recent) {
      const key = toDateKey(m.timestamp);
      if (!map[key]) map[key] = [];
      map[key].push(mapEmotionToKey(m.emotion ?? m.moodHint));
    }
    return map;
  }, [recent]);

  // Produce last-7-days array (always 7 slots, newest last)
  const days = useMemo(() => {
    const result = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = toDateKey(d.getTime());
      const emotions = byDay[key] ?? [];
      const freq: Partial<Record<EmotionBucket, number>> = {};
      for (const e of emotions) freq[e] = (freq[e] ?? 0) + 1;
      const dominant = (Object.entries(freq).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] ?? "neutral") as EmotionBucket;
      result.push({ date: d, key, emotions, dominant, label: dayLabel(d, t, lang), short: dayLabel(d, t, lang, true) });
    }
    return result;
  }, [byDay, t, lang]);

  // Overall week summary
  const weekEmotions = recent.map((m) => mapEmotionToKey(m.emotion ?? m.moodHint));
  const weekFreq: Partial<Record<EmotionBucket, number>> = {};
  for (const e of weekEmotions) weekFreq[e] = (weekFreq[e] ?? 0) + 1;
  const sorted = (Object.entries(weekFreq) as [EmotionBucket, number][]).sort((a, b) => b[1] - a[1]);
  const topEmotion = sorted[0]?.[0];
  const maxCount = Math.max(1, sorted[0]?.[1] ?? 1);

  // 12-week heatmap — 84 cells (Mon→Sun columns, week rows newest at bottom)
  const heatmapCells = useMemo(() => {
    const NUM_WEEKS = 12;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    // Align so the grid ends on today's column (0=Mon … 6=Sun)
    const todayDow = (today.getDay() + 6) % 7; // Mon=0
    const totalDays = NUM_WEEKS * 7;
    const cells: { key: string; dominant: EmotionBucket; count: number }[] = [];
    for (let i = totalDays - 1 - todayDow; i >= -(todayDow); i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = toDateKey(d.getTime());
      const emotions = byDay[key] ?? [];
      const freq: Partial<Record<EmotionBucket, number>> = {};
      for (const e of emotions) freq[e] = (freq[e] ?? 0) + 1;
      const dominant = (Object.entries(freq).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] ?? "neutral") as EmotionBucket;
      cells.push({ key, dominant, count: emotions.length });
    }
    // Chunk into weeks (7 cells each)
    const weeks: typeof cells[] = [];
    for (let w = 0; w < NUM_WEEKS; w++) weeks.push(cells.slice(w * 7, w * 7 + 7));
    return weeks;
  }, [byDay]);

  // 30-day mood trend data
  const moodTrend30 = useMemo(() => {
    const allByDay: Record<string, EmotionBucket[]> = {};
    for (const m of userMsgs) {
      const key = toDateKey(m.timestamp);
      if (!allByDay[key]) allByDay[key] = [];
      allByDay[key].push(mapEmotionToKey(m.emotion ?? m.moodHint));
    }
    const result: { key: string; dominant: EmotionBucket; count: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = toDateKey(d.getTime());
      const emotions = allByDay[key] ?? [];
      const freq: Partial<Record<EmotionBucket, number>> = {};
      for (const e of emotions) freq[e] = (freq[e] ?? 0) + 1;
      const dominant = (Object.entries(freq).sort((a, b) => (b[1] as number) - (a[1] as number))[0]?.[0] ?? "neutral") as EmotionBucket;
      result.push({ key, dominant, count: emotions.length });
    }
    return result;
  }, [userMsgs]);

  // ---- Journal export ----
  const handleExportJournal = async () => {
    if (userMsgs.length === 0) {
      notify(t.exportEmpty, "info");
      return;
    }
    const lines: string[] = [];
    lines.push(t.exportHeading);
    lines.push(fmt(t.exportDate, { date: fmtDate(new Date(), lang, { day: "numeric", month: "long", year: "numeric" }) }));
    lines.push("");

    if (topEmotion) {
      lines.push(fmt(t.exportDominant, { emoji: EMOTION_META[topEmotion].emoji, label: emoLabel(t, topEmotion) }));
      lines.push(fmt(t.exportMessages, { n: recent.length }));
      lines.push(fmt(streak !== 1 ? t.exportStreak : t.exportStreakOne, { n: streak }));
      lines.push("");
    }

    lines.push(t.exportSummaryHeading);
    for (const day of days) {
      if (day.emotions.length === 0) {
        lines.push(fmt(t.exportDayEmpty, { day: day.label }));
      } else {
        const meta = EMOTION_META[day.dominant];
        const n = day.emotions.length;
        lines.push(fmt(n !== 1 ? t.exportDay : t.exportDayOne, { day: day.label, emoji: meta.emoji, label: emoLabel(t, day.dominant), n }));
      }
    }

    lines.push("");
    lines.push(t.exportFreqHeading);
    for (const [emotion, count] of sorted) {
      const meta = EMOTION_META[emotion as EmotionBucket];
      lines.push(fmt(t.exportFreqLine, { emoji: meta.emoji, label: emoLabel(t, emotion as EmotionBucket), n: count }));
    }

    lines.push("");
    lines.push(t.exportFooter);

    try {
      await Share.share({ message: lines.join("\n"), title: t.shareTitle });
    } catch {
      // user cancelled share
    }
  };

  if (userMsgs.length === 0) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#38bdf8" colors={["#38bdf8"]} />}
      >
        <FeelSection colors={colors} onCheckin={handleCheckin} />
        {challengeShow && <ChallengeWidget colors={colors} />}
        <View style={{ alignItems: "center", paddingTop: 24 }}>
          <Ionicons name="stats-chart-outline" size={32} color={colors.textSecondary} style={{ marginBottom: 16 }} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary, textAlign: "center", marginBottom: 8 }}>
            {t.emptyTitle}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: "center", marginBottom: 20 }}>
            {t.emptyBody}
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate("Chat")}
            style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, borderWidth: 1, borderColor: "rgba(99,102,241,0.5)", backgroundColor: "rgba(99,102,241,0.12)" }}
          >
            <Text style={{ fontSize: 13, color: colors.indigoSoft, fontWeight: "600" }}>{t.emptyCta}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    // The Toast is absolutely positioned, so it sits outside the ScrollView:
    // inside it, it would anchor to the scroll content and drift off-screen.
    <View style={{ flex: 1, backgroundColor: colors.background }}>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#38bdf8" colors={["#38bdf8"]} />}
    >
      {/* Hourly feature discovery tip */}
      {featureTipsEnabled && !featureTipDismissed && (
        <FeatureDiscoveryCard onDismiss={() => setFeatureTipDismissed(true)} />
      )}

      {/* ── Insights from Chat (moved here to keep Chat clean) ─────────────── */}

      {/* Companion insight — letter or emotional arc */}
      {pendingInsights.companionInsight && (
        <CompanionInsightCard
          variant={pendingInsights.companionInsight.variant as any}
          title={pendingInsights.companionInsight.title}
          body={pendingInsights.companionInsight.body}
          colors={colors}
          onDismiss={() => {
            clearPendingInsight("companionInsight").catch(() => {});
            setPendingInsights((p) => { const n = { ...p }; delete n.companionInsight; return n; });
          }}
        />
      )}

      {/* Milestone — theme resolved */}
      {pendingInsights.milestone && (
        <View style={{ marginBottom: 12, borderRadius: 16, borderWidth: 1, borderColor: isDark ? "rgba(52,211,153,0.3)" : "rgba(16,185,129,0.35)", backgroundColor: isDark ? "rgba(6,78,59,0.35)" : "rgba(209,250,229,0.85)", padding: 14 }}>
          <Text style={{ fontSize: 14, fontWeight: "700", color: isDark ? "#6ee7b7" : "#065f46", marginBottom: 4 }}>{t.milestoneTitle}</Text>
          <Text style={{ fontSize: 13, color: isDark ? "rgba(209,250,229,0.85)" : "#047857", lineHeight: 19 }}>
            {fmtNodes(t.milestoneBody, {
              theme: <Text style={{ fontStyle: "italic", color: isDark ? "#a7f3d0" : "#059669" }}>{pendingInsights.milestone.themeName}</Text>,
            })}
          </Text>
          <TouchableOpacity
            onPress={() => { clearPendingInsight("milestone").catch(() => {}); setPendingInsights((p) => { const n = { ...p }; delete n.milestone; return n; }); }}
            style={{ alignSelf: "flex-end", marginTop: 8 }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={{ fontSize: 11, color: isDark ? "#6ee7b7" : "#059669" }}>{t.dismiss}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Weekly mood recap */}
      {pendingInsights.weeklyRecap && (
        <View style={{ marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: isDark ? "rgba(99,102,241,0.2)" : "rgba(99,102,241,0.3)", backgroundColor: isDark ? "rgba(30,27,75,0.5)" : "rgba(238,242,255,0.85)", paddingHorizontal: 14, paddingVertical: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ flex: 1, fontSize: 12, color: isDark ? "rgba(196,181,253,0.85)" : "#4338ca", lineHeight: 18 }}>{pendingInsights.weeklyRecap}</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t.dismissRecapA11y} onPress={() => { clearPendingInsight("weeklyRecap").catch(() => {}); setPendingInsights((p) => { const n = { ...p }; delete n.weeklyRecap; return n; }); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-outline" size={16} color={isDark ? "rgba(165,180,252,0.6)" : "rgba(67,56,202,0.5)"} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Collective pulse */}
      {pendingInsights.collectivePulse && (
        <View style={{ marginBottom: 10, borderRadius: 14, borderWidth: 1, borderColor: isDark ? "rgba(99,102,241,0.2)" : "rgba(99,102,241,0.3)", backgroundColor: isDark ? "rgba(30,27,75,0.5)" : "rgba(238,242,255,0.85)", paddingHorizontal: 14, paddingVertical: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ flex: 1, fontSize: 12, color: isDark ? "rgba(196,181,253,0.85)" : "#4338ca", lineHeight: 18 }}>
              {fmtNodes(t.pulseBody, {
                people: <Text style={{ fontWeight: "600", color: isDark ? "#a5b4fc" : "#4f46e5" }}>{fmt(t.pulsePeople, { n: pendingInsights.collectivePulse.heavyPercent })}</Text>,
              })}
            </Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t.dismissPulseA11y} onPress={() => { clearPendingInsight("collectivePulse").catch(() => {}); setPendingInsights((p) => { const n = { ...p }; delete n.collectivePulse; return n; }); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-outline" size={16} color={isDark ? "rgba(165,180,252,0.6)" : "rgba(67,56,202,0.5)"} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Quick mood check-in */}
      <FeelSection colors={colors} onCheckin={handleCheckin} />

      {/* Streak card */}
      <View
        style={{
          borderRadius: 16,
          borderWidth: 1,
          borderColor: streak >= 3 ? "rgba(250,204,21,0.4)" : colors.border,
          backgroundColor: streak >= 3 ? "rgba(250,204,21,0.08)" : colors.surface,
          padding: 16,
          marginBottom: 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <Ionicons name={(streak >= 7 ? "flame" : streak >= 3 ? "flash" : "chatbubble") as any} size={36} color={streak >= 7 ? "#f97316" : streak >= 3 ? "#facc15" : "#60a5fa"} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 22, fontWeight: "800", color: streak >= 3 ? "#fbbf24" : colors.textPrimary }}>
            {fmt(streak !== 1 ? t.streak : t.streakOne, { n: streak })}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
            {streak === 0
              ? t.streakStart
              : chattedToday
              ? t.streakKeepGoing
              : t.streakChatToday}
          </Text>
        </View>
      </View>

      {/* Reflection journal streak */}
      {journalStreak > 0 && (
        <View style={{
          borderRadius: 14, borderWidth: 1,
          borderColor: journalStreak >= 3 ? "rgba(52,211,153,0.4)" : colors.border,
          backgroundColor: journalStreak >= 3 ? "rgba(6,95,70,0.15)" : colors.surface,
          paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14,
          flexDirection: "row", alignItems: "center", gap: 12,
        }}>
          <Text style={{ fontSize: 28 }}>{journalStreak >= 7 ? "📖🔥" : journalStreak >= 3 ? "📖⚡" : "📖"}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: journalStreak >= 3 ? "#34d399" : colors.textPrimary }}>
              {fmt(t.journalStreak, { n: journalStreak })}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
              {journalStreak >= 7 ? t.journalStreakGreat : journalStreak >= 3 ? t.journalStreakGood : t.journalStreakWrite}
            </Text>
          </View>
        </View>
      )}

      {/* EN-5: Social Proof Benchmarking */}
      {socialProof && (
        <View style={{ borderRadius: 14, borderWidth: 1, borderColor: "rgba(56,189,248,0.2)", backgroundColor: "rgba(8,47,73,0.4)", paddingHorizontal: 14, paddingVertical: 10, marginBottom: 16 }}>
          <Text style={{ fontSize: 12, color: "rgba(186,230,253,0.8)", lineHeight: 18 }}>
            {fmtNodes(t.socialBody, {
              days: <Text style={{ color: colors.sky, fontWeight: "600" }}>{fmt(socialProof.userActiveDays !== 1 ? t.socialDays : t.socialDaysOne, { n: socialProof.userActiveDays })}</Text>,
              pct: <Text style={{ color: colors.sky, fontWeight: "600" }}>{socialProof.percentileBetter}%</Text>,
            })}
          </Text>
        </View>
      )}

      {/* Year in Review card */}
      {(yearReview || yearReviewLoading) && (
        <View style={{
          borderRadius: 16,
          borderWidth: 1,
          borderColor: "rgba(251,191,36,0.3)",
          backgroundColor: "rgba(245,158,11,0.06)",
          padding: 16,
          marginBottom: 16,
        }}>
          {/* Header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ fontSize: 16, color: colors.warning }}>✦</Text>
              <View>
                <Text style={{ fontSize: 10, fontWeight: "700", color: colors.warning, textTransform: "uppercase", letterSpacing: 0.8 }}>
                  {t.yearTitle}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textPrimary }}>
                  {fmt(t.yearJourney, { year: yearReview?.year ?? reviewYear() })}
                </Text>
              </View>
            </View>
            {yearReview && (
              <TouchableOpacity
                onPress={() => setYearReviewExpanded((v) => !v)}
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(251,191,36,0.3)",
                  backgroundColor: "rgba(245,158,11,0.12)",
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.warning }}>
                  {yearReviewExpanded ? t.yearCollapse : t.yearRead}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Stats */}
          {yearReview && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(251,191,36,0.15)", marginBottom: yearReviewExpanded ? 8 : 0 }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>{fmt(t.yearConversations, { n: yearReview.totalMessages })}</Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                {fmtNodes(t.yearTone, { tone: <Text style={{ color: colors.textPrimary, textTransform: "capitalize" }}>{yearReview.dominantEmotion}</Text> })}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                {fmtNodes(t.yearActive, { month: <Text style={{ color: colors.textPrimary }}>{yearReview.peakMonth}</Text> })}
              </Text>
            </View>
          )}

          {/* Loading */}
          {yearReviewLoading && !yearReview && (
            <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: "italic" }}>
              {t.yearLoading}
            </Text>
          )}

          {/* Narrative */}
          {yearReview && yearReviewExpanded && (
            <View style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(251,191,36,0.15)" }}>
              {yearReview.narrative.split("\n\n").filter(Boolean).map((para, i) => (
                <Text key={i} style={{ fontSize: 13, color: colors.textPrimary, lineHeight: 20, marginBottom: 10 }}>
                  {para.trim()}
                </Text>
              ))}
              <TouchableOpacity
                onPress={() => Share.share({ message: yearReview.narrative })}
                style={{
                  marginTop: 4,
                  alignSelf: "flex-start",
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(251,191,36,0.3)",
                  backgroundColor: "rgba(245,158,11,0.12)",
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: "600", color: colors.warning }}>{t.share}</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* Export button */}
      <TouchableOpacity
        onPress={handleExportJournal}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "flex-end",
          marginBottom: 16,
          gap: 6,
        }}
      >
        <Text style={{ fontSize: 13, color: colors.primary, fontWeight: "600" }}>{t.exportJournal}</Text>
        <Text style={{ fontSize: 14 }}>↗</Text>
      </TouchableOpacity>

      {/* Summary card */}
      {topEmotion && (
        <View
          style={{
            borderRadius: 16,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            padding: 16,
            marginBottom: 20,
          }}
        >
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>
            {t.weekTitle}
          </Text>
          <Ionicons name={EMOTION_META[topEmotion].icon as any} size={24} color={EMOTION_META[topEmotion].iconColor} style={{ marginBottom: 4 }} />
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.textPrimary }}>
            {fmt(t.weekCommon, { label: emoLabel(t, topEmotion) })}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
            {fmt(recent.length !== 1 ? t.weekBased : t.weekBasedOne, { n: recent.length })}
          </Text>
        </View>
      )}

      {/* Emotion frequency bars */}
      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
        {t.freqTitle}
      </Text>
      {sorted.map(([emotion, count]) => {
        const meta = EMOTION_META[emotion];
        const pct = count / maxCount;
        return (
          <View key={emotion} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
              <Ionicons name={meta.icon as any} size={16} color={meta.iconColor} style={{ marginRight: 8 }} />
              <Text style={{ fontSize: 13, color: colors.textPrimary, flex: 1 }}>{emoLabel(t, emotion)}</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>{fmt(t.timesCount, { n: count })}</Text>
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: "rgba(148,163,184,0.15)", overflow: "hidden" }}>
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  width: `${Math.round(pct * 100)}%`,
                  backgroundColor: meta.color,
                }}
              />
            </View>
          </View>
        );
      })}

      {/* TRENDS_INSIGHTS — a NUDGE, never a block.
        *
        * 🔴 DO NOT turn this into a block. Free plans are meant to SEE the
        * radar and heatmap with an upgrade prompt: the preview IS the upsell
        * (owner decision, 2026-09-26). Withholding the charts removes the only
        * way a free user discovers the feature exists. The tutorial agrees —
        * those cards read `free: "Preview"`, not `free: false`.
        *
        * 🔑 WHY THIS WAS ADDED. Web has shown this nudge since the decision;
        * mobile showed the charts with NO upsell at all — `TRENDS_INSIGHTS`
        * appeared nowhere outside featureGates.ts. So a free mobile user got
        * the feature and was never told it was a paid one. With enforcement
        * now live on mobile, that was the last surface still silent.
        */}
      {!gate("TRENDS_INSIGHTS", licenseTier).enabled && sorted.length > 0 && (
        <TouchableOpacity
          onPress={() => { haptic.tap(); navigation.navigate("Settings" as never); }}
          activeOpacity={0.8}
          style={{
            marginTop: 20, flexDirection: "row", alignItems: "center", gap: 10,
            borderRadius: 14, borderWidth: 1, borderColor: colors.border,
            backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 10,
          }}
        >
          <Ionicons name="sparkles-outline" size={16} color={colors.accent ?? colors.textSecondary} />
          <Text style={{ flex: 1, fontSize: 11, lineHeight: 16, color: colors.textSecondary }}>
            {fmtNodes(t.upsellBody, { plus: <Text style={{ fontWeight: "700", color: colors.textPrimary }}>Imotara Plus</Text> })}
          </Text>
          <Text style={{ fontSize: 11, fontWeight: "700", color: colors.accent ?? colors.textPrimary }}>{t.upsellCta}</Text>
        </TouchableOpacity>
      )}

      {/* Emotion radar chart */}
      {sorted.length > 0 && (
        <View style={{ marginTop: 24 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>
            {t.radarTitle}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 12 }}>
            {t.radarSub}
          </Text>
          <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingVertical: 12, alignItems: "center" }}>
            <EmotionRadarChart weekFreq={weekFreq} maxCount={maxCount} colors={colors} />
          </View>
        </View>
      )}

      {/* 7-day dot calendar */}
      <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginTop: 24, marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
        {t.sevenDayTitle}
      </Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {days.map((day) => {
          const meta = EMOTION_META[day.dominant];
          const isEmpty = day.emotions.length === 0;
          return (
            <View key={day.key} style={{ alignItems: "center", flex: 1 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: isEmpty ? "rgba(148,163,184,0.10)" : meta.color,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 6,
                  borderWidth: 1,
                  borderColor: isEmpty ? colors.border : "transparent",
                }}
              >
                {isEmpty
                  ? <Text style={{ fontSize: 14, color: colors.textSecondary }}>·</Text>
                  : <Ionicons name={meta.icon as any} size={14} color="#fff" />}
              </View>
              <Text style={{ fontSize: 9, color: colors.textSecondary, textAlign: "center" }}>
                {day.short}
              </Text>
              {day.emotions.length > 0 && (
                <Text style={{ fontSize: 9, color: colors.textSecondary }}>
                  {day.emotions.length}
                </Text>
              )}
            </View>
          );
        })}
      </View>

      {/* Weekly emotion report */}
      {sorted.length > 0 && (() => {
        const now = new Date();
        // Sunday = 0; show report from Sunday onwards
        const dayOfWeek = now.getDay();
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - dayOfWeek);
        weekStart.setHours(0, 0, 0, 0);
        const weekStartLabel = fmtDate(weekStart, lang, { day: "numeric", month: "short" });
        const weekEndLabel = fmtDate(now, lang, { day: "numeric", month: "short" });

        // Positive emotions ratio
        const positiveCount = weekEmotions.filter(
          (e) => e === "hopeful" || e === "joy"
        ).length;
        const positiveRatio = weekEmotions.length > 0
          ? Math.round((positiveCount / weekEmotions.length) * 100)
          : 0;

        // Insight line
        let insight = "";
        if (topEmotion === "hopeful" || topEmotion === "joy") {
          insight = t.insightPositive;
        } else if (topEmotion === "sadness") {
          insight = t.insightSadness;
        } else if (topEmotion === "stressed") {
          insight = t.insightStressed;
        } else if (topEmotion === "anger") {
          insight = t.insightAnger;
        } else if (topEmotion === "confused") {
          insight = t.insightConfused;
        } else {
          insight = t.insightDefault;
        }

        return (
          <View style={{ marginTop: 28 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
              {t.reportTitle}
            </Text>
            <View style={{
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              padding: 16,
            }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 8 }}>
                {fmt(t.dateRange, { start: weekStartLabel, end: weekEndLabel })}
              </Text>

              {/* Dominant emotion */}
              {topEmotion && (
                <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }}>
                  <Ionicons name={EMOTION_META[topEmotion].icon as any} size={28} color={EMOTION_META[topEmotion].iconColor} style={{ marginRight: 10 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>{t.reportMostFelt}</Text>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: colors.textPrimary }}>{emoLabel(t, topEmotion)}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontSize: 11, color: colors.textSecondary }}>{t.reportPositive}</Text>
                    <Text style={{ fontSize: 20, fontWeight: "800", color: positiveRatio >= 50 ? "#22c55e" : colors.textSecondary }}>
                      {positiveRatio}%
                    </Text>
                  </View>
                </View>
              )}

              {/* Emotion distribution pills */}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                {sorted.slice(0, 4).map(([emotion, count]) => (
                  <View
                    key={emotion}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 8,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: EMOTION_META[emotion as EmotionBucket].color,
                      gap: 4,
                    }}
                  >
                    <Ionicons name={EMOTION_META[emotion as EmotionBucket].icon as any} size={12} color="#fff" />
                    <Text style={{ fontSize: 11, color: "#fff", fontWeight: "600" }}>{fmt(t.timesCount, { n: count })}</Text>
                  </View>
                ))}
              </View>

              {/* Insight */}
              <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
                <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: "italic", lineHeight: 18 }}>
                  {insight}
                </Text>
              </View>
            </View>
          </View>
        );
      })()}

      {/* 30-day mood line chart */}
      {moodChartEnabled && (
      <View style={{ marginTop: 28 }}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 }}>
          {t.trendTitle}
        </Text>
        <Text style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 12 }}>
          {t.trendSub}
        </Text>
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12 }}>
          <MoodLineChart data={moodTrend30} colors={colors} />
        </View>
      </View>
      )}

      {/* 12-week mood heatmap */}
      <View style={{ marginTop: 28 }}>
        <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
          {t.mapTitle}
        </Text>
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, padding: 12 }}>
          {/* Day-of-week labels */}
          <View style={{ flexDirection: "row", marginBottom: 4 }}>
            {weekdayInitials(lang).map((d, i) => (
              <View key={i} style={{ flex: 1, alignItems: "center" }}>
                <Text style={{ fontSize: 9, color: colors.textSecondary }}>{d}</Text>
              </View>
            ))}
          </View>
          {/* Grid: each row = one week */}
          {heatmapCells.map((week, wi) => (
            <View key={wi} style={{ flexDirection: "row", marginBottom: 3 }}>
              {week.map((cell, di) => {
                const meta = EMOTION_META[cell.dominant];
                const opacity = cell.count === 0 ? 0.12 : Math.min(0.9, 0.3 + cell.count * 0.15);
                return (
                  <View key={di} style={{ flex: 1, marginHorizontal: 1 }}>
                    <View style={{
                      aspectRatio: 1,
                      borderRadius: 3,
                      backgroundColor: cell.count === 0
                        ? "rgba(100,116,139,0.12)"
                        : meta.color.replace(/[\d.]+\)$/, `${opacity})`),
                    }} />
                  </View>
                );
              })}
            </View>
          ))}
          {/* Legend */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {(["sadness", "stressed", "anger", "confused", "hopeful", "joy"] as EmotionBucket[]).map((e) => (
              <View key={e} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: EMOTION_META[e].color }} />
                <Text style={{ fontSize: 9, color: colors.textSecondary }}>{emoLabel(t, e)}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Emotion-aware reflection prompt — daily rotation from deep banks */}
      {(() => {
        const GENERAL_PROMPTS = promptKeys("reflectPrompt", 15).map((k) => t[k]);

        // anxious / lonely / grateful: kept as before (topEmotion is never one of them today).
        const EMOTION_PROMPT_BANKS: Record<string, string[]> = Object.fromEntries(
          (["sadness", "stressed", "anger", "confused", "hopeful", "joy", "anxious", "lonely", "grateful"] as const).map(
            (e) => [e, promptKeys(`reflectPrompt${cap(e)}`, 5).map((k) => t[k])],
          ),
        );

        const dayIndex = Math.floor(Date.now() / 86400000);
        let bank: string[] | undefined;
        if (topEmotion && topEmotion !== "neutral") {
          bank = EMOTION_PROMPT_BANKS[topEmotion as EmotionBucket];
        }
        const prompt = bank
          ? bank[dayIndex % bank.length]
          : GENERAL_PROMPTS[dayIndex % GENERAL_PROMPTS.length];

        const meta = topEmotion && topEmotion !== "neutral" ? EMOTION_META[topEmotion as EmotionBucket] : null;

        return (
          <View style={{ marginTop: 28 }}>
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, marginBottom: 12, textTransform: "uppercase", letterSpacing: 1 }}>
              {t.reflectTitle}
            </Text>
            <View style={{
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              padding: 16,
            }}>
              {meta && <Ionicons name={meta.icon as any} size={18} color={meta.iconColor} style={{ marginBottom: 8 }} />}
              <Text style={{ fontSize: 14, color: colors.textPrimary, lineHeight: 22, fontStyle: "italic" }}>
                {fmt(t.quoted, { text: prompt })}
              </Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 10 }}>
                {bank ? t.reflectFootBank : t.reflectFootGeneral}
              </Text>
            </View>
          </View>
        );
      })()}

      {/* EN-4: 30-Day Reflection Challenge */}
      {challengeShow && <ChallengeWidget colors={colors} />}

      {/* Daily Journal */}
      {journalShow && <JournalSection colors={colors} topEmotion={topEmotion as EmotionBucket | undefined} notify={notify} />}

      {/* Letters from Imotara — archive with TTS, reactions, replies */}
      <LettersFromImotara
        colors={colors}
        companionGender={toneContext?.companion?.gender}
        lang={concreteLang(toneContext?.user?.preferredLang)}
      />

      {/* Future Letters */}
      <FutureLetterSection colors={colors} />

      <View style={{ height: 32 }} />
    </ScrollView>
    <Toast ref={toastRef} />
    </View>
  );
}
