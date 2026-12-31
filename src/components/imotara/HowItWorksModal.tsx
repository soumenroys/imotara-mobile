// src/components/imotara/HowItWorksModal.tsx
// "How to use Imotara" — 4-step illustrated guide, opened from Settings.

import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "../../theme/ThemeContext";
import { useScreenText } from "../../lib/lang/screenText";
import EN_SETTINGS from "../../lib/lang/screenText/settings/en.json";

type Step = {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  title: string;
  body: string;
};

// #364: words from the Settings screen's file (lib/lang/screenText/settings/<lang>.json, "how…" keys).
const stepsOf = (t: typeof EN_SETTINGS): Step[] => [
  {
    icon: "chatbubble-ellipses",
    iconColor: "rgba(129,140,248,1)",
    title: t.howStep1Title,
    body: t.howStep1Body,
  },
  {
    icon: "cloud-outline",
    iconColor: "rgba(56,189,248,1)",
    title: t.howStep2Title,
    body: t.howStep2Body,
  },
  {
    icon: "person-circle-outline",
    iconColor: "rgba(251,191,36,1)",
    title: t.howStep3Title,
    body: t.howStep3Body,
  },
  {
    icon: "shield-checkmark-outline",
    iconColor: "rgba(52,211,153,1)",
    title: t.howStep4Title,
    // #94 (owner, 7 Nov 2026): replies use our servers by default (onboarding sets "cloud") — say so.
    body: t.howStep4Body,
  },
];

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function HowItWorksModal({ visible, onClose }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t } = useScreenText("settings", EN_SETTINGS);
  const STEPS = stepsOf(t);

  return (
    <Modal supportedOrientations={["portrait", "landscape"]}
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
        {/* Header */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 20,
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.textPrimary }}>
            {t.howToUse}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel={t.close}
            accessibilityRole="button"
          >
            <Ionicons name="close" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Intro */}
          <Text
            style={{
              fontSize: 14,
              color: colors.textSecondary,
              lineHeight: 21,
              marginBottom: 24,
            }}
          >
            {t.howIntro}
          </Text>

          {/* Steps */}
          {STEPS.map((step, i) => (
            <View
              key={step.title}
              style={{
                flexDirection: "row",
                marginBottom: 24,
                gap: 14,
              }}
            >
              {/* Step number + icon */}
              <View style={{ alignItems: "center", width: 44 }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: "rgba(99,102,241,0.10)",
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: "rgba(99,102,241,0.18)",
                  }}
                >
                  <Ionicons name={step.icon} size={22} color={step.iconColor} />
                </View>
                {i < STEPS.length - 1 && (
                  <View
                    style={{
                      width: 1,
                      flex: 1,
                      marginTop: 6,
                      backgroundColor: "rgba(99,102,241,0.15)",
                    }}
                  />
                )}
              </View>

              {/* Text */}
              <View style={{ flex: 1, paddingTop: 4 }}>
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: "700",
                    color: colors.textPrimary,
                    marginBottom: 5,
                  }}
                >
                  {step.title}
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    color: colors.textSecondary,
                    lineHeight: 20,
                  }}
                >
                  {step.body}
                </Text>
              </View>
            </View>
          ))}

          {/* Footer tip */}
          <View
            style={{
              marginTop: 8,
              borderRadius: 12,
              backgroundColor: "rgba(99,102,241,0.08)",
              borderWidth: 1,
              borderColor: "rgba(99,102,241,0.18)",
              padding: 14,
            }}
          >
            <Text
              style={{
                fontSize: 13,
                color: colors.indigoSoft,
                lineHeight: 19,
                textAlign: "center",
              }}
            >
              {t.howFooter1}{"\n"}{t.howFooter2}
            </Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
