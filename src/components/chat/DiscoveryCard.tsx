// src/components/chat/DiscoveryCard.tsx
// Non-intrusive feature discovery card shown above the input bar after the
// user's first conversation (3+ turns). One card per app session, each
// dismissed permanently. Cards cycle in order until all are dismissed.

import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { getCapsuleStrings } from "../../lib/welcome/capsuleStrings";
import { Ionicons } from "@expo/vector-icons";
import type { ColorPalette } from "../../theme/colors";
import { useTheme } from "../../theme/ThemeContext";

export type DiscoveryCardId = "trends" | "companion" | "offline" | "unsent_letter";

type Props = {
  cardId: DiscoveryCardId;
  /** The person's language (owner 18 Dec 2026: every capsule in all 22 languages). */
  lang?: string;
  colors: ColorPalette;
  onDismiss: () => void;
  onAction: () => void;
};

const CARD_CONTENT: Record<DiscoveryCardId, { icon: string; message: string; action: string }> = {
  trends: {
    icon: "bar-chart-outline",
    message: "Your mood over time",
    action: "See Trends →",
  },
  companion: {
    icon: "person-circle-outline",
    message: "Personalize your companion's name and tone",
    action: "Open Settings →",
  },
  offline: {
    icon: "cloud-offline-outline",
    message: "No signal? You still get a simpler reply — full replies return when you are back online",
    action: "Got it",
  },
  unsent_letter: {
    icon: "mail-open-outline",
    message: "Write to someone you can't reach — the Unsent Letter space is here for you",
    action: "Try it →",
  },
};

export function DiscoveryCard({ cardId, colors, lang = "en", onDismiss, onAction }: Props) {
  const { isDark } = useTheme();
  const { icon } = CARD_CONTENT[cardId];
  const cs = getCapsuleStrings(lang);
  const { message, action } = cs.appTips[cardId] ?? CARD_CONTENT[cardId];
  const rtl = ["ar", "ur", "he"].includes(lang);

  const textColor   = isDark ? "rgba(196,207,255,0.85)" : "#3730a3";
  const actionColor = isDark ? "rgba(165,180,252,1)"    : "#4338ca";
  const iconColor   = isDark ? "rgba(165,180,252,0.85)" : "#4338ca";
  const bg          = isDark ? "rgba(99,102,241,0.10)"  : "rgba(99,102,241,0.08)";
  const border      = isDark ? "rgba(99,102,241,0.25)"  : "rgba(99,102,241,0.35)";

  return (
    <View
      style={{
        marginHorizontal: 12,
        marginBottom: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: border,
        backgroundColor: bg,
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexDirection: rtl ? "row-reverse" : "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <Ionicons name={icon as any} size={16} color={iconColor} />
      <Text style={{ flex: 1, fontSize: 11.5, color: textColor, lineHeight: 16, writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }}>
        {message}
      </Text>
      <TouchableOpacity onPress={onAction} accessibilityRole="button">
        <Text style={{ fontSize: 11, color: actionColor, fontWeight: "700" }}>
          {action}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={onDismiss}
        accessibilityLabel={cs.dismissTip}
        accessibilityRole="button"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Ionicons name="close-outline" size={16} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

// ── Storage helpers ──────────────────────────────────────────────────────────

export const DISCOVERY_CARDS_KEY = "imotara.onboarding.discovery.v1";
export const DISCOVERY_CARDS_ENABLED_KEY = "imotara.onboarding.discovery.enabled.v1";
export const CARD_ORDER: DiscoveryCardId[] = ["trends", "companion", "offline", "unsent_letter"];

export function getNextCard(dismissed: DiscoveryCardId[]): DiscoveryCardId | null {
  return CARD_ORDER.find((id) => !dismissed.includes(id)) ?? null;
}
