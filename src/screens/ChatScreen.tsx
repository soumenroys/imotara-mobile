// src/screens/ChatScreen.tsx
import { continuityNoteText } from "../lib/chat/continuityNote";
import { useCloudBackup } from "../lib/cloudBackup";
import { onPersonalDataChanged } from "../lib/personalData";
import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { firstVisitDay, localDay, noteMessageSent, tallyFunnel } from "../lib/analytics/visitTally";
import { isPastFirstDay, phoneChatCard, phoneVisibleMessages, readCapsulesOff, writeCapsuleOff } from "../lib/welcome/phoneCapsules";
import { capsuleThemeName, fillCapsule, getCapsuleStrings } from "../lib/welcome/capsuleStrings";
import { getComposerStrings, composerLangOf, COMPOSER_RTL } from "../lib/welcome/composerStrings";
import { SHARE_LINE_KEY, isThanks, shareCopy, shareImotara, shouldOfferShare } from "../lib/growth/shareImotara";
import { getVoiceFirstStrings, initialInputMode, INPUT_MODE_KEY, VOICE_READ_ALOUD_KEY, voiceReadAloudOn, type InputMode, VOICE_LANG_ASKED_KEY, LANG_NATIVE_NAMES, needsVoiceLangChoice } from "../lib/voiceFirst";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Alert,
  Pressable,
  Animated,
  Share,
  Linking,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Keyboard,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  useWindowDimensions,
  ActivityIndicator,
  PanResponder,
  ScrollView,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { haptic, setHapticIntensity } from "../lib/haptics";
import * as Clipboard from "expo-clipboard";
import { Image, AppState, I18nManager } from "react-native";
import { resolveAvatarImage } from "../assets/avatarImages";

import { useHistoryStore } from "../state/HistoryContext";
import { useSettings } from "../state/SettingsContext";
import { useColors, useTheme } from "../theme/ThemeContext";
import type { ColorPalette } from "../theme/colors";
import { chatBackdrop } from "../theme/chatBackdrop";
import { concreteLang, transcriptionLangHint, resolveReplyLang, callImotaraAI, streamChatReply, detectLangFromScript } from "../api/aiClient";
import { newMessageId } from "../lib/chat/messageId";
import { getInviteState, shouldOfferInvite } from "../notifications/checkInInvite";
import { askForRating, getRatingState, shouldAskForRating } from "../feedback/ratingPrompt";
import { warmWelcomeText } from "../lib/welcome/warmWelcome";
import { tvUrduStyle, useTvUrduFontReady } from "../lib/tv/tvUrduFont";
import { STARTER_EMOJI, startersFor } from "../lib/welcome/starters";
import { appAlert } from "../lib/tv/appAlert";

/**
 * Which language the welcome speaks before the person has typed anything.
 * ⛔ "auto" is not a language — it means "match what they write", and nothing
 * is written yet — so it falls to the DEVICE locale, never straight to English
 * (the trap that once put the crisis card in English for everyone on default).
 */
function welcomeLang(preferred?: string | null): string {
  if (preferred && preferred !== "auto") return preferred;
  try {
    return new Intl.DateTimeFormat().resolvedOptions().locale.split(/[-_]/)[0] || "en";
  } catch {
    return "en";
  }
}
import CheckInInviteCard from "../components/imotara/CheckInInviteCard";
import ExitQuestionCard from "../components/imotara/ExitQuestionCard";
import { exitQuestionSeen, isGoodbye, markExitQuestionSeen, shouldAskExitQuestion } from "../lib/exitQuestion";
import { DIFFERENT_TIP_KEY, FEELING_HINT_KEY, getDifferentStrings, parseDifferentTipState, pickDifferentTip, shouldShowFeelingHint } from "../lib/imotara/imotaraDifferentStrings";
import { shouldShowWelcomeBack, welcomeBackText } from "../lib/welcome/welcomeBackTopic";
import { noteSession, readDismissed, readLastSession, markDismissed, type PhoneLastSession } from "../lib/welcome/lastSession";
import { keepTransientCards } from "../lib/chat/keepTransientCards";
import { appendOnce } from "../lib/chat/appendOnce";
import { nextSpokenState, spokenFields, type SpokenState } from "../lib/chat/spokenTurn";
import { syncDotState } from "../lib/chat/syncDot";
import { chatSurfaceLang, moodGlimpseDisplay } from "../lib/chat/moodGlimpseText";
import { isCheckInReminderEnabled, isSnoozed, setReminderAgeRange } from "../notifications/checkInReminder";
import { useAuth } from "../auth/AuthContext";
import { SignInPrompt } from "../auth/SignInPrompt";
import { shouldOfferSignIn } from "../auth/signInTiming";
import { useVoiceInput } from "../hooks/useVoiceInput";
import { useTvMicInput } from "../hooks/useTvMicInput";
import { TvSidePanel, tvTalkPhase } from "../components/tv/TvSidePanel";
import TvMenuPanel from "../components/tv/TvMenuPanel";
import { useTvIdleClear } from "../hooks/useTvIdleClear";
import { useTvApplyUpdate } from "../hooks/useTvApplyUpdate";
import { TvVoiceFirst, type TvCrisis } from "../components/tv/TvVoiceFirst";
import { tvNoMic } from "../lib/tv/tvWords";
import { setTvVoiceVisible, useTvScreenMode } from "../lib/tv/tvScreenMode";
import { TV_SIGNIN_FOCUS } from "../lib/tv/tvPhoneSignInBus";
import { replyFallbackNotice } from "../lib/network/failureNotice";
import { reportReplyFallback } from "../lib/network/fallbackBeacon";
import { classifyNetworkFailure } from "../lib/network/fetchWithTimeout";
import {
    detectMemories,
    addMemory,
    loadMemories,
    buildMemoryContext,
    buildEmotionMemorySummary,
    type MemoryItem,
} from "../state/companionMemory";

import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { DEBUG_UI_ENABLED, debugLog, debugWarn } from "../config/debug";

// NEW: lifecycle hook (additive)
import { useAppLifecycle } from "../hooks/useAppLifecycle";
import { getConversationDepth } from "../lib/imotara/companionLetter";
import { useIsOnline, setConnectivityCheckInterval, isDefinitelyOffline } from "../lib/network/online";
import { localSourceLabel, type LocalReason } from "../lib/chat/localSourceLabel";
import { normalizeReplyPunctuation } from "../lib/chat/replyPunctuation";
import { isRtlLang, textIsRtl } from "../lib/lang/rtlLangs";
import { getReflectionSeedCard } from "../lib/reflectionSeedContract";
import { BreathingModal } from "../components/imotara/BreathingModal";
import { ChatInputBar } from "../components/chat/ChatInputBar";
import { DiscoveryCard, DISCOVERY_CARDS_KEY, DISCOVERY_CARDS_ENABLED_KEY, CARD_ORDER, getNextCard, type DiscoveryCardId } from "../components/chat/DiscoveryCard";
import { OpenLoopCard } from "../components/chat/OpenLoopCard";
import { CompanionInsightCard } from "../components/imotara/CompanionInsightCard";
import { UnsentLetterModal, buildUnsentLetterSystemPrompt, type UnsentLetterSetup } from "../components/imotara/UnsentLetterModal";
import UpgradeSheet from "../components/imotara/UpgradeSheet";
import {
  detectAndUpdateOpenLoops,
  dismissLoop,
  deferLoop,
  loadOpenLoops,
  getActiveLoop,
  type OpenLoop,
} from "../lib/imotara/openLoops";
import { useNavigation, useFocusEffect, useIsFocused } from "@react-navigation/native";
import { setPendingStarsDraft, takePendingChatDraft } from "../lib/chatDraft";
import { fetchWithTimeout } from "../lib/fetchWithTimeout";
import { savePendingInsight } from "../lib/pendingInsights";
import { ImotaraTypingIndicator } from "../components/imotara/ImotaraTypingIndicator";
import StatusLine, { useStatusText, useSteps } from "../components/imotara/StatusLine";
import { Toast, type ToastHandle } from "../components/ui/Toast";
import { CompanionQuickPanel } from "../components/imotara/CompanionQuickPanel";
import { PlanSupportQuickPanel } from "../components/imotara/PlanSupportQuickPanel";
import { scheduleInactivityReminder } from "../notifications/checkInReminder";
import type { ReflectionSeed } from "../lib/reflectionSeedContract";
import {
  buildLocalReply,
  LOCAL_DEV_TEST_PROMPTS,
  type LocalRecentContext,
} from "../lib/ai/local/localReplyEngine";
import {
  BN_ANGER_REGEX,
  HI_STRESS_REGEX,
  isSadText,
  CONFUSED_EN_REGEX,
  isCrisisTier2,
  anyApostrophe,
  straightApostrophes,
  isConfusedText,
  isStressText,
  detectPositiveText,
  EN_FELT_A_LOT_RE,
  HI_ANGER_REGEX, TA_ANGER_REGEX, TE_ANGER_REGEX, GU_ANGER_REGEX, KN_ANGER_REGEX, ML_ANGER_REGEX,
  PA_ANGER_REGEX, OR_ANGER_REGEX, MR_ANGER_REGEX, JP_ANGER_REGEX, HE_ANGER_REGEX, AR_ANGER_REGEX, DE_ANGER_REGEX,
} from "../lib/emotion/keywordMaps";
import { returningFeeling, returningLangOf, returningLine, type FeelingDetectors, type ReturningFeeling } from "../lib/welcome/returningLine";
import { getCrisisResourcesForCountry } from "../lib/safety/crisisResources";
import { hydrateCrisisCountry, resolveCrisisCountry } from "../lib/safety/resolveCrisisCountry";
import { getCrisisCopy } from "../lib/safety/crisisCopy";
import { emergencyLabel } from "../lib/safety/emergencyLabel";
import { isSoftDistress22 } from "../lib/safety/softDistress22";
import { crisisCardLangFor } from "../lib/safety/crisisCardLang";
import { buildCrisisShownReport, crisisCardsToReport, sendCrisisShownReport } from "../lib/safety/reportCrisisShown";
import { CRISIS_CARD_COLORS } from "../lib/safety/crisisCardColors";
import { detectCountryCode } from "../lib/safety/detectCountry";
import { detectAdultContent, buildAdultSafetyRefusal } from "../lib/safety/adultContentGuard";
import { speakMessage, stopSpeaking, currentSpeakingId, startStreamingSpeech, speechGeneration, type StreamingSpeech } from "../lib/tts/mobileTTS";
import { type ChatNextStep, contentWithOffer, fetchNextStep, lastUserText, nextStepEnabled, withinMs } from "../lib/nextStep";
import { nextStepStrings } from "../lib/nextStepStrings";
import { isStopPhrase, voiceStopStrings } from "../lib/voiceStop";
import { isEnabled as isFeatureEnabled, normaliseTier, prettyTier } from "../licensing/featureGates";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { topBarBottom, useScreenTopInset } from "../navigation/topBarModel";
import { registerChatActions, setChatTipsWaiting } from "../navigation/chatBridge";
import { useTokensOn } from "../payments/useTokensOn";
import { TOKENS_EN, fetchTokenStatus, tokenChatLine, tokenFmt, type TokenStatus } from "../payments/tokenStatus";
import { onTokensChanged, openTokens } from "../payments/tokensBus";
import { useScreenText } from "../lib/lang/screenText";
// #372 (owner 02 Jan 2027): the ⋯ menu follows the ONE Imotara language (22 languages).
import CHATMENU_EN from "../lib/lang/screenText/chatMenu/en.json";
import { tvMenuStrings } from "../navigation/tvMenuStrings";
import { APP_VERSION } from "../config/appVersion";
import { fetchChangesNotice, markNoticeSeen, noticeSeen, openChangesNotice, setChangesNotice, showChangesCard, RTL_LANGS, type ChangesNotice } from "../notice/changesNotice";
import { openPage } from "../lib/tv/openPage";
import { CRISIS_PROTOCOL_URL } from "../navigation/TopSwitchBar";
import { tvNotFocusable } from "../lib/tv/tvFocus";
import { isMinorAgeRange, softwareNoticeBefore, softwareNoticeIsRtl, softwareNoticeText } from "../lib/legal/softwareNotice";

// Message-action touch target.
//
// These were 18px icons with `hitSlop: 8` spaced 10px apart — 34px targets
// only 28px from each other, so neighbouring hit areas OVERLAPPED by about
// 6px. That is the whole explanation for a tester reporting that tapping
// "react" sometimes triggered "copy": both taps were landing in a shared
// region. A real 44x44 box (the iOS HIG minimum, close to Android's 48dp)
// with no hitSlop cannot overlap its neighbour.
const ACTION_HIT = { width: 44, height: 44, alignItems: "center", justifyContent: "center" } as const;

// ── Sentiment seed chips — quick-tap mood starters ────────────────────────────
const SENTIMENT_SEEDS_BY_LANG: Record<string, [string, string, string]> = {
  en: ["Feeling heavy", "Need to vent", "Just thinking out loud"],
  hi: ["मन भारी है", "मन की भड़ास निकालनी है", "बस सोच रहा/रही हूँ"],
  mr: ["मन जड आहे", "मन मोकळं करायचंय", "विचार करतोय/करतेय"],
  bn: ["মন ভারী", "মনের কথা বলতে চাই", "শুধু ভাবছি"],
  ta: ["மனம் கனமாக இருக்கிறது", "மனசு காலி செய்யணும்", "யோசிக்கிறேன்"],
  te: ["మనసు భారంగా ఉంది", "మనసు తేలిక చేసుకోవాలి", "ఆలోచిస్తున్నాను"],
  kn: ["ಮನಸ್ಸು ಭಾರ", "ಮನಸ್ಸು ಹಗುರ ಮಾಡಬೇಕು", "ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ"],
  ml: ["മനസ്സ് ഭാരം", "മനസ്സ് ഒഴിക്കണം", "ആലോചിക്കുന്നു"],
  gu: ["મન ભારે છે", "મન ઠાળવવું છે", "વિચારી રહ્યો/રહી છું"],
  pa: ["ਮਨ ਭਾਰਾ ਹੈ", "ਮਨ ਹੌਲਾ ਕਰਨਾ ਹੈ", "ਸੋਚ ਰਿਹਾ/ਰਹੀ ਹਾਂ"],
  or: ["ମନ ଭାରୀ ଅଛି", "ମନ ହାଲୁକା କରିବାକୁ ଚାହୁଁଛି", "ଭାବୁଛି"],
  he: ["מרגיש כבד", "צריך להוציא את זה", "רק חושב בקול"],
  ar: ["أشعر بثقل", "أحتاج للتعبير", "أفكر بصوت عالٍ"],
  de: ["Fühle mich schwer", "Muss mal reden", "Denke laut nach"],
  ja: ["気持ちが重い", "話を聞いてほしい", "ただ考えを整理したい"],
  // #121b (11 Nov 2026): the 7 languages that had no chips
  ur: ["دل بھاری ہے", "دل کی بات کہنی ہے", "بس سوچ رہا/رہی ہوں"],
  ru: ["На душе тяжело", "Хочу выговориться", "Просто думаю вслух"],
  zh: ["心里很沉重", "想倾诉一下", "只是随便想想"],
  es: ["Me siento con un peso", "Necesito desahogarme", "Solo pienso en voz alta"],
  fr: ["J'ai le cœur lourd", "J'ai besoin de vider mon sac", "Je pense à voix haute"],
  pt: ["Estou com o coração pesado", "Preciso desabafar", "Só pensando alto"],
  id: ["Hati terasa berat", "Perlu curhat", "Sekadar menuangkan pikiran"],
};

// ── Weekly mood recap text ─────────────────────────────────────────────────────
function getWeeklyRecapText(topEmotion: string, count: number, lang: string): string {
  const RECAP: Record<string, (e: string, c: number) => string> = {
    en: (e, c) => `Last 7 days: "${e}" was your most frequent feeling (${c} times). Want to reflect on what's been driving it?`,
    hi: (e, c) => `पिछले 7 दिन: "${e}" सबसे ज़्यादा महसूस हुआ (${c} बार)। इसके पीछे क्या है, सोचना चाहेंगे?`,
    mr: (e, c) => `गेले 7 दिवस: "${e}" सर्वाधिक जाणवलं (${c} वेळा). यामागे काय आहे यावर विचार करायचा आहे का?`,
    bn: (e, c) => `গত ৭ দিন: "${e}" সবচেয়ে বেশি অনুভব হয়েছে (${c} বার)। এর পেছনে কী আছে ভাবতে চাও?`,
    ta: (e, c) => `கடந்த 7 நாட்கள்: "${e}" அதிகமாக உணர்ந்தீர்கள் (${c} முறை). இதற்கு பின்னால் என்ன என்று சிந்திக்க விரும்புகிறீர்களா?`,
    te: (e, c) => `గత 7 రోజులు: "${e}" అత్యధికంగా అనిపించింది (${c} సార్లు). దీని వెనక ఏముందో ఆలోచించాలనుకుంటున్నారా?`,
    kn: (e, c) => `ಕಳೆದ 7 ದಿನಗಳು: "${e}" ಅತ್ಯಧಿಕ ಅನಿಸಿತು (${c} ಬಾರಿ). ಇದರ ಹಿಂದೆ ಏನಿದೆ ಎಂದು ಯೋಚಿಸಬೇಕಾ?`,
    ml: (e, c) => `കഴിഞ്ഞ 7 ദിവസം: "${e}" ഏറ്റവും കൂടുതൽ (${c} തവണ). ഇതിന് പിന്നിൽ എന്തുണ്ടെന്ന് ചിന്തിക്കാൻ ആഗ്രഹിക്കുന്നോ?`,
    gu: (e, c) => `છેલ્લા 7 દિવસ: "${e}" સૌથી વધુ (${c} વખત). આ પાછળ શું છે, વિચારવું છે?`,
    pa: (e, c) => `ਪਿਛਲੇ 7 ਦਿਨ: "${e}" ਸਭ ਤੋਂ ਵੱਧ (${c} ਵਾਰ). ਇਸ ਪਿੱਛੇ ਕੀ ਹੈ, ਸੋਚਣਾ ਚਾਹੋਗੇ?`,
    or: (e, c) => `ଗତ 7 ଦିନ: "${e}" ସବୁଠୁ ଅଧିକ (${c} ଥର). ଏହା ପଛରେ କ'ଣ ଅଛି ଭାବିବାକୁ ଚାହୁଁଛ?`,
  };
  return (RECAP[lang] ?? RECAP.en)(topEmotion, count);
}

// ── 3-tier crisis detection ───────────────────────────────────────────────────
// Tier 2: direct suicidal ideation, self-harm, immediate danger
// Tier 1: hopelessness, worthlessness, trapped — distress without explicit ideation
// Tier 0: no crisis signal

// 🔴 TIER 2 — the SHARED union, not CRISIS_HINT_REGEX alone.
//
// Measured 2026-10-10: the web chat page had its own tier-2 detector covering
// 9 of 22 languages, while this screen's CRISIS_HINT_REGEX covered 22 — and the
// web page caught 16 phrases the shared regex misses, the bare word "suicide"
// among them. Each platform was protecting someone the other was not.
//
// isCrisisTier2 is the union of both, so neither can lose a phrase it used to
// catch. ⛔ Do not narrow this back to one regex.

const MOBILE_CRISIS_TIER1_RE_RAW =
  /\b(hopeless|helpless|worthless|nothing matters|give up|can'?t take (it|this) anymore|breaking down|falling apart|no one cares|all alone|empty inside|numbing|disappear|feel like a burden|i'?m a burden|everyone (would be )?better off without me|trapped|feel(ing)? trapped|no way out|no escape|can'?t see a future|thinking about (death|ending|disappearing)|thoughts of (death|ending it)|pointless|life is pointless|don'?t deserve to (live|be here)|i\s+am\s+nothing)\b/i;
const MOBILE_CRISIS_TIER1_RE = anyApostrophe(MOBILE_CRISIS_TIER1_RE_RAW); // ’ = ' (iPhone Smart Punctuation)

// Indic tier-1 distress (Unicode scripts)
const MOBILE_CRISIS_INDIC_TIER1_RE_RAW = new RegExp(
  ["उम्मीद नहीं","बेकार हूं","निराश हूं","थक गया","थक गई","सब बेकार है",
   "आशा नाही","निराश आहे","थकलोय",
   "আশা নেই","হতাশ","একা","কেউ নেই",
   "நம்பிக்கையில்லை","தனிமை","யாரும் இல்லை",
   "ఆశ లేదు","ఒంటరిగా","ఎవరూ లేరు",
   "ಆಶೆ ಇಲ್ಲ","ಒಂಟಿ","ಯಾರೂ ಇಲ್ಲ",
   "പ്രതീക്ഷ ഇല്ല","ഒറ്റയ്ക്ക്",
   "આશા નથી","એકલા",
   "ਉਮੀਦ ਨਹੀਂ","ਇਕੱਲਾ",
  ].join("|"),
);
const MOBILE_CRISIS_INDIC_TIER1_RE = anyApostrophe(MOBILE_CRISIS_INDIC_TIER1_RE_RAW); // ’ = ' (iPhone Smart Punctuation)

// Romanised Indian distress tier-1
const MOBILE_CRISIS_ROMAN_INDIC_TIER1_RE_RAW =
  /umeed\s+nahi|bekaar\s+hoon|nirash\s+hoon|thak\s+gay[ao]|asha\s+nahi|akela\s+hoon|akeli\s+hoon/i;
const MOBILE_CRISIS_ROMAN_INDIC_TIER1_RE = anyApostrophe(MOBILE_CRISIS_ROMAN_INDIC_TIER1_RE_RAW); // ’ = ' (iPhone Smart Punctuation)

type CrisisTier = 0 | 1 | 2;

function detectMobileCrisisTier(text: string): CrisisTier {
  if (isCrisisTier2(text)) return 2;
  if (
    MOBILE_CRISIS_TIER1_RE.test(text) ||
    MOBILE_CRISIS_INDIC_TIER1_RE.test(text) ||
    MOBILE_CRISIS_ROMAN_INDIC_TIER1_RE.test(text) ||
    // #222 (owner, 29 Nov 2026): the gentle card fired for English + a short Indic list only ⇒ 12 languages
    // never saw it. Same list as the website (lib/safety/softDistress22.ts, kept identical).
    isSoftDistress22(text)
  ) return 1;
  return 0;
}

// #77c (7 Nov 2026): what the returning line may say ⇒ lib/welcome/returningLine.ts
// (byte-identical to the web's). ⛔ isCrisis = any crisis tier — never narrower.
const ANGER_RES = [BN_ANGER_REGEX, HI_ANGER_REGEX, TA_ANGER_REGEX, TE_ANGER_REGEX, GU_ANGER_REGEX, KN_ANGER_REGEX,
  ML_ANGER_REGEX, PA_ANGER_REGEX, OR_ANGER_REGEX, MR_ANGER_REGEX, JP_ANGER_REGEX, HE_ANGER_REGEX, AR_ANGER_REGEX, DE_ANGER_REGEX];
const EN_ANGER_RE = /\b(angry|anger|furious|mad at|irritated|annoyed|rage|frustrated|pissed)\b/i;
export const RETURNING_DETECTORS: FeelingDetectors = {
  isCrisis: (t) => detectMobileCrisisTier(t) > 0,
  isSad: (t) => isSadText(t),
  isStressed: (t) => isStressText(t) || /\b(anxious|anxiety|worried|worry|nervous|panic|stressed|overwhelmed|scared)\b/i.test(t),
  isAngry: (t) => EN_ANGER_RE.test(t) || ANGER_RES.some((re) => { re.lastIndex = 0; return re.test(t); }),
};

/**
 * The returning line for this platform. English speakers keep the richer
 * topic lines ("…some work stress…") ⛔ never degrade; everyone else gets the
 * feeling line in their own language. A crisis always wins.
 */
export function mobileReturningLine(p: {
  userTexts: string[];
  preferredLang?: string | null;
  englishTopicLine?: string | null;
  heavy: boolean;
  englishPrefix?: string;
}): { feeling: ReturningFeeling; lang: string; text: string } {
  const last = p.userTexts[p.userTexts.length - 1] ?? "";
  const lang = returningLangOf(p.preferredLang) ?? returningLangOf(detectLangFromScript(last)) ?? "en";
  const feeling = returningFeeling(p.userTexts, RETURNING_DETECTORS, p.heavy);
  const prefix = lang === "en" && p.englishPrefix ? `${p.englishPrefix} ` : "";
  if (feeling !== "crisis" && lang === "en" && p.englishTopicLine) {
    return { feeling, lang, text: `${prefix}${p.englishTopicLine}` };
  }
  return { feeling, lang, text: `${prefix}${returningLine(feeling, lang)}` };
}

type ChatMessageSource = "cloud" | "local";

// 🔑 The "(offline)" label and WHY a reply is local both live in one module, so
// the renderer cannot start guessing again. See localSourceLabel.ts for the
// 2026-10-11 incident this prevents.

// Typing animation states for Imotara mobile chat
type TypingStatus = "idle" | "thinking" | "responding";

type ChatMessage = {
  id: string;
  from: "user" | "bot";
  /** #335: the next step shown under this reply while it is the newest (offer + next questions + link). */
  nextStep?: ChatNextStep;
  text: string;
  timestamp: number;
  moodHint?: string;
  isSynced?: boolean;
  source?: ChatMessageSource;
  /** Only meaningful when `source === "local"`. See LocalReason. */
  localReason?: LocalReason;
  isPending?: boolean; // for "Syncing…" state

  // ✅ NEW: parity metadata (from /api/respond)
  reflectionSeed?: ReflectionSeed;
  followUp?: string;

  // ✅ NEW: cloud attempt diagnostics (additive)
  cloudAttempted?: boolean;
  remoteUrl?: string;
  remoteStatus?: number;
  remoteError?: string;

  // ✅ Debug/diagnostics metadata (optional; report-only)
  meta?: {
    compatibility?: any;
  };
  isQuotaNotice?: boolean;
  /** The one-time "Shall I check in with you tomorrow?" card ⇒ notifications/checkInInvite. */
  isCheckInInvite?: boolean;
  /** #191: the one-time question card (lib/exitQuestion) — a card under a reply, never inside one. */
  isExitQuestion?: boolean;
  exitLang?: string;
  /** #214 ④: the one-time grey line under a calm/happy reply ("Imotara noticed how you're feeling…"). */
  isFeelingHint?: boolean;
  hintLang?: string;
  /** #196: the quiet "Share Imotara" line under a reply (after ❤️ or a thank-you). */
  isShareLine?: boolean;
  shareLang?: string;
  inviteLang?: string;
  /** #299: the conversation the invite belongs to (its topic shows on the card). */
  inviteThreadId?: string;
};

// Phase 2.2.2 — local followUp de-dupe (best-effort, avoids immediate repeats)
const __lastLocalFollowUp = new Map<string, { text: string; ts: number }>();

function varyLocalFollowUpIfRepeated(params: {
  cacheKey: string;
  followUp: string;
  lowerUserMsg: string;
}): string {
  const { cacheKey, followUp, lowerUserMsg } = params;

  const normalize = (s: string) =>
    String(s ?? "")
      .toLowerCase()
      .replace(/['']/g, "'")
      .replace(/[""]/g, '"')
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const now = Date.now();
  const last = __lastLocalFollowUp.get(cacheKey);
  const isFresh = last && now - last.ts < 60_000; // 60s
  const isRepeat = Boolean(
    isFresh && normalize(last.text) === normalize(followUp),
  );

  if (!isRepeat) {
    __lastLocalFollowUp.set(cacheKey, { text: followUp, ts: now });
    return followUp;
  }

  // intent-aware alternates (one question only)
  const isLonely = /\b(lonely|alone|isolated|unseen|ignored)\b/.test(
    lowerUserMsg,
  );
  const isOverwhelm =
    /\b(overwhelm|overwhelmed|pressure|too much|piling up|burnt out|burned out|can['']t focus|distract)\b/.test(
      lowerUserMsg,
    );
  const isDecision =
    /\b(choose|choosing|decide|decision|torn|stuck( choosing)? between|options?)\b/.test(
      lowerUserMsg,
    );

  const alternates = isLonely
    ? [
        "When does it hit hardest — evenings, weekends, or even around people?",
        "Do you feel like you're missing someone specific, or more a general sense of disconnection?",
        "What would feel like a tiny bit of support today — a message, a call, or just being heard?",
      ]
    : isOverwhelm
      ? [
          "If we shrink it to one thing, what feels most urgent?",
          "What's heaviest right now — time, energy, or expectations?",
          "Do you want to vent first, or pick one tiny next step together?",
        ]
      : isDecision
        ? [
            "Which option gives you more peace a week from now?",
            "If you chose based on one value, what would it be?",
            "What's the cost of waiting vs choosing now?",
          ]
        : [
            "What would help most right now — comfort, clarity, or a practical next step?",
            "Where do you feel this most — thoughts, body, or situation?",
            "Do you want to talk it through, or choose one small action together?",
          ];

  const pick =
    alternates.find((a) => !last || normalize(a) !== normalize(last.text)) ??
    alternates[0];
  __lastLocalFollowUp.set(cacheKey, { text: pick, ts: now });
  return pick;
}

function stripReflectionSeedPromptFromMessage(
  message: string,
  prompt?: string,
) {
  const normalize = (s: string) =>
    String(s ?? "")
      .toLowerCase()
      .replace(/['']/g, "'")
      .replace(/[""]/g, '"')
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const pNorm = normalize(prompt ?? "");
  if (!pNorm) return message;

  // Matches "Want comfort, clarity, or a next step?" even if prefixed by bullets/emojis/dashes
  const wantLine =
    /^\s*(?:[-*•–—]|👉|➡️|→)?\s*want\s+(comfort|clarity|a\s+next\s+step)\b/i;

  let out = String(message ?? "");

  // 1) Remove standalone line if it equals the prompt OR matches the wantLine pattern
  out = out
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => {
      const lNorm = normalize(l);
      if (!lNorm) return false;
      if (lNorm === pNorm) return false;
      if (wantLine.test(l)) return false;
      return true;
    })
    .join("\n")
    .trim();

  // 2) Best-effort inline cleanup (if the prompt appears mid-paragraph)
  out = out
    .replace(/\bwant\s+comfort,\s*clarity,\s*or\s+a\s+next\s+step\??/gi, "")
    .replace(/\s+\./g, ".")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return out;
}

/** ---------- Color helpers (robust with hex/rgb/rgba) ---------- */
function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const cleaned = hex.replace("#", "").trim();
  if (![3, 6].includes(cleaned.length)) return null;

  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned;

  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return null;

  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function toRgba(color: string, alpha: number): string {
  const a = clamp01(alpha);
  const c = (color || "").trim();

  // rgba()
  if (c.startsWith("rgba(")) {
    const inside = c.slice(5, -1); // "r,g,b,a"
    const parts = inside.split(",").map((p) => p.trim());
    if (parts.length >= 3) {
      const r = parts[0];
      const g = parts[1];
      const b = parts[2];
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return c;
  }

  // rgb()
  if (c.startsWith("rgb(")) {
    const inside = c.slice(4, -1); // "r,g,b"
    return `rgba(${inside}, ${a})`;
  }

  // hex
  if (c.startsWith("#")) {
    const rgb = hexToRgb(c);
    if (rgb) return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})`;
    return `rgba(148, 163, 184, ${a})`;
  }

  if (c === "transparent") return "transparent";
  return `rgba(148, 163, 184, ${a})`;
}

// Create a very subtle gradient from the mood tint — a gentle wash, not a saturated fill
function getMoodGradient(baseColor: string) {
  return {
    start: toRgba(baseColor, 0.12),
    end: toRgba(baseColor, 0.26),
  };
}

function getMoodHintFromEmotionPrimary(primary?: string): string | undefined {
  const p = (primary ?? "").trim().toLowerCase();
  if (!p) return undefined;

  // These strings are intentionally aligned with:
  // - getMoodEmojiForHint()
  // - getMoodTintForHint()
  if (p === "confused") return "stuck/unsure";
  if (p === "stressed" || p === "anxious" || p === "anxiety")
    return "tense/worried";
  if (p === "sad" || p === "sadness") return "low";
  if (p === "angry" || p === "anger") return "upset/frustrated";
  if (p === "hope" || p === "hopeful") return "light/hope";

  return undefined;
}

// Local mood hint → emoji
function getMoodEmojiForHint(hint?: string): string {
  if (!hint) return "";
  const text = hint.toLowerCase();

  if (text.includes("low")) return " 💙";
  if (text.includes("tense") || text.includes("worried")) return " 💛";
  if (text.includes("upset") || text.includes("frustrated")) return " ❤️";
  if (text.includes("stuck") || text.includes("unsure")) return " 🟣";
  if (text.includes("light") || text.includes("hope")) return " 💚";

  return " ⚪️";
}

// moodHint → bubbleTint mapping
function getMoodTintForHint(hint: string | undefined, colors: ColorPalette): string {
  if (!hint) return colors.emotionNeutral;
  const text = hint.toLowerCase();

  if (text.includes("low")) return colors.emotionSad;
  if (text.includes("tense") || text.includes("worried"))
    return colors.emotionAnxious;
  if (text.includes("upset") || text.includes("frustrated"))
    return colors.emotionAngry;
  if (text.includes("stuck") || text.includes("unsure"))
    return colors.emotionConfused;

  // ✅ NEW: joy/happy/playful should tint green
  if (
    text.includes("joy") ||
    text.includes("playful") ||
    text.includes("playfulness") ||
    text.includes("happy")
  ) {
    return colors.emotionHopeful;
  }

  if (text.includes("light") || text.includes("hope"))
    return colors.emotionHopeful;

  return colors.emotionNeutral;
}

function getLocalMoodHint(text: string, companionName = "Imotara"): string {
  const raw = String(text ?? "");
  const lower = raw.toLowerCase();

  // ✅ NEW: emoji-based mood inference (additive)
  // Keep the returned hint strings consistent with existing tint logic:
  // - "low" → sad tint
  // - "tense/worried" → anxious tint
  // - "upset/frustrated" → angry tint
  // - "stuck/unsure" → confused tint
  // - "light/hope" → hopeful tint
  const emojiHappy = [
    "😀",
    "😃",
    "😄",
    "😁",
    "😊",
    "🙂",
    "☺️",
    "😍",
    "🥰",
    "😎",
    "🥳",
    "🎉",
    "✨",

    // ✅ laughter / joy (fixes prompt #6: 😂😂😂)
    "😂",
    "🤣",

    "💚",
    "💙",
    "💛",
    "❤️",
    "🙌",
    "👏",
  ];

  const emojiSad = ["😢", "😭", "😞", "😔", "😟", "🙁", "☹️", "💔", "🥺"];
  const emojiAnxious = ["😰", "😨", "😱", "😬", "😮‍💨", "🫠"];
  const emojiAngry = ["😡", "😠", "🤬", "👿"];
  const emojiStuck = ["🤔", "😕", "😵‍💫", "😶‍🌫️", "🫤"];

  const containsEmoji = (arr: string[]) => arr.some((e) => raw.includes(e));

  // If message is emoji-heavy / emoji-only, infer mood early.
  // (We still allow word-based rules below to override for mixed messages.)
  const emojiSignals = {
    sad: containsEmoji(emojiSad),
    anxious: containsEmoji(emojiAnxious),
    angry: containsEmoji(emojiAngry),
    stuck: containsEmoji(emojiStuck),
    happy: containsEmoji(emojiHappy),
  };

  // Multilingual mood inference via keywordMaps regexes
  if (isConfusedText(raw) || CONFUSED_EN_REGEX.test(lower) ||
      /\b(stuck|lost|confused|don't know|dont know|no idea|numb|not sure what to do)\b/.test(lower)) {
    return "You sound a bit stuck or unsure. It's okay to take time to untangle things.";
  }
  if (isSadText(raw)) {
    return `You seem a bit low. It's okay to feel this way — ${companionName} is here with you.`;
  }
  if (
    isStressText(raw) ||
    // ⛔ Overload phrases go HERE (mood line/History), never into isStressText,
    // which also feeds aiClient's reply hint. See EN_FELT_A_LOT_RE.
    EN_FELT_A_LOT_RE.test(raw) ||
    /\b(worry|worried|anxious|scared|panic|nervous|stressed|overwhelmed|afraid|fear)\b/.test(lower)
  ) {
    return "It sounds like something is making you feel tense or worried.";
  }
  if (
    BN_ANGER_REGEX.test(raw) ||
    /\b(angry|mad|frustrated|annoyed|irritated|furious|rage|hate)\b/.test(lower)
  ) {
    return "It sounds like something has really upset or frustrated you.";
  }
  // Positive states — multilingual, and never negated. See detectPositiveText:
  // this branch used to be English-only outside gratitude, and "I'm not happy"
  // used to land here.
  const positive = detectPositiveText(raw);
  if (positive === "joy") {
    return "I can sense some joy or lightness in what you're sharing.";
  }
  if (positive) {
    return "I can sense a little bit of light or hope in what you're saying.";
  }

  // ✅ If no word match, fall back to emoji signals (NEW)
  if (emojiSignals.sad) {
    return `You seem a bit low. It's okay to feel this way — ${companionName} is here with you.`;
  }
  if (emojiSignals.anxious) {
    return "It sounds like something is making you feel tense or worried.";
  }
  if (emojiSignals.angry) {
    return "It sounds like something has really upset or frustrated you.";
  }
  if (emojiSignals.stuck) {
    return "You sound a bit stuck or unsure. It's okay to take time to untangle things.";
  }
  if (emojiSignals.happy) {
    return "I can sense a little bit of light or hope in what you're saying.";
  }

  return "I'm listening closely. However you're feeling, it matters here.";
}

// ✅ Additive: same logic, but returns a stable primary label + hint.
// Does NOT replace getLocalMoodHint(); existing callers remain untouched.
function getLocalMoodHintWithPrimary(text: string, companionName = "Imotara"): {
  primary?: string;
  hint: string;
} {
  const t = text.trim().toLowerCase();

  // ✅ NEW: emoji-only joy detection (so 😂😂😂 becomes "joy", not "hopeful"/neutral)
  const raw = String(text ?? "").trim();
  const emojiOnly =
    raw.length > 0 && !/[a-z0-9\u0900-\u097F\u0980-\u09FF]/i.test(raw);

  if (emojiOnly) {
    // 😂 😄 😆 🤣 😀 😃 😁 😊
    if (
      /[\u{1F602}\u{1F604}\u{1F606}\u{1F923}\u{1F600}\u{1F603}\u{1F601}\u{1F60A}]/u.test(
        raw,
      )
    ) {
      return {
        primary: "joy",
        hint: "I can sense some joy or playfulness in what you're sharing.",
      };
    }
  }

  // mirrored buckets from getLocalMoodHint (keep in sync; multilingual regex-based)
  // Confused first (overlaps with sad in some languages)
  if (
    isConfusedText(raw) ||
    CONFUSED_EN_REGEX.test(t) ||
    /\b(stuck|lost|confused|don't know|dont know|no idea|numb|not sure)\b/.test(t)
  ) {
    return {
      primary: "confused",
      hint: "You sound a bit stuck or unsure. It's okay to take time to untangle things.",
    };
  }

  // Sad — every language we detect on-device, via one shared list
  if (isSadText(raw)) {
    return {
      primary: "sadness",
      hint: `You seem a bit low. It's okay to feel this way — ${companionName} is here with you.`,
    };
  }

  // Stressed / anxious — 10 Indian languages
  if (
    isStressText(raw) ||
    EN_FELT_A_LOT_RE.test(raw) ||
    /\b(anxious|anxiety|panic|panicking|scared|fear|worried|worry|nervous|tense|stress|stressed)\b/.test(t)
  ) {
    return {
      primary: "stressed",
      hint: "It sounds like something is making you feel tense or worried.",
    };
  }

  // Angry — multilingual
  if (
    BN_ANGER_REGEX.test(raw) ||
    /\b(angry|anger|furious|mad|irritated|annoyed|rage|frustrated)\b/.test(t)
  ) {
    return {
      primary: "anger",
      hint: "It sounds like something has really upset or frustrated you.",
    };
  }

  // Joy / hopeful / grateful — multilingual, and never negated.
  // 🔑 joy is no longer folded into "hopeful": it is already a supported local
  // primary (the emoji-only path above returns it, and both
  // getDefaultIntensityForPrimary and mapUserEmotionForTTS handle it), so
  // collapsing it meant "I'm so happy" was spoken in the gratitude style.
  const positive = detectPositiveText(raw);
  if (positive === "joy") {
    return {
      primary: "joy",
      hint: "I can sense some joy or lightness in what you're sharing.",
    };
  }
  if (positive) {
    return {
      primary: "hopeful",
      hint: "I can sense a little bit of light or hope in what you're saying.",
    };
  }

  return {
    primary: undefined,
    hint: "I'm listening closely. However you're feeling, it matters here.",
  };
}

// ✅ Additive: local default intensity (used only for history persistence; no UI behavior change)
function getDefaultIntensityForPrimary(primary?: string): number | undefined {
  const p = typeof primary === "string" ? primary.trim().toLowerCase() : "";
  if (!p) return undefined;

  if (p === "confused") return 0.6;
  if (p === "stressed") return 0.75;
  if (p === "sadness") return 0.7;
  if (p === "anger") return 0.7;
  if (p === "hopeful") return 0.55;
  if (p === "joy") return 0.55;

  return undefined;
}

// Normalizes this file's own local emotion labels ("sad"/"sadness",
// "stressed", "angry"/"anger", "hopeful", "joy", "confused", "neutral", or an
// arbitrary raw backend string) to the canonical 8-value Emotion vocabulary
// (src/types/history.ts on web) that voices.ts's EN_EMOTION_STYLE actually
// keys on. Without this, e.g. "stressed" or "angry" would silently miss that
// lookup (case-sensitive-looking but really just wrong-string) and fall
// through to the default style — the exact class of silent Azure-style bug
// 2.1f found and fixed for the style config itself, now avoided here too.
// Unrecognized values are passed through unchanged (safe no-op on the
// receiving end, same as passing undefined) rather than discarded.
function mapUserEmotionForTTS(local?: string): string | undefined {
  if (!local) return undefined;
  const p = local.trim().toLowerCase();
  if (p === "sad" || p === "sadness") return "sadness";
  if (p === "stressed") return "fear";
  if (p === "angry" || p === "anger") return "anger";
  if (p === "hopeful") return "gratitude";
  if (p === "joy") return "joy";
  if (p === "neutral") return "neutral";
  if (p === "confused") return undefined; // no reasonable canonical match — default style
  return local;
}

// The cloud reply's emotion when the server sends none — always the case for a STREAMED reply — from
// the person's own words. Moved out of handleSend unchanged (13 Dec 2026) so early speech (Option A)
// picks the SAME voice tone before the reply arrives that the finished reply would have used.
function cloudEmotionFromUserText(raw: string): string | undefined {
  const t = raw.toLowerCase().replace(/\s+/g, " ");
  if (HI_STRESS_REGEX.test(raw)) return "stressed";
  if (isSadText(raw)) return "sad";
  if (
    isConfusedText(raw) ||
    /\bsamajh nahi aa raha\b/.test(t) ||
    /\bsamajh nahi aa rahi\b/.test(t) ||
    /\bkya karu\b/.test(t) ||
    /\bkya karoon\b/.test(t)
  ) {
    return "confused";
  }
  return undefined;
}

// ✅ DEV-ONLY QA helper (debug gated)
// Allows quick replay of prompts 1–10 and logs mismatches.
// This is DEV-only and does not change chat behavior.
type DevQaCase = { id: number; prompt: string; expected: string };

const DEV_QA_CASES: DevQaCase[] = [
  {
    id: 1,
    prompt: "I can't focus today. Work is piling up.",
    expected: "confused",
  },
  { id: 2, prompt: "😂😂😂", expected: "joy" },
  { id: 3, prompt: "👍", expected: "neutral" },
  { id: 4, prompt: "আমি খুব মন খারাপ করছি", expected: "sad" },
  { id: 5, prompt: "मैं बहुत परेशान हूँ", expected: "stressed" },
  { id: 6, prompt: "I feel lonely and down", expected: "sad" },
  { id: 7, prompt: "I'm stressed and worried", expected: "stressed" },
  { id: 8, prompt: "I'm so frustrated right now", expected: "angry" },
  { id: 9, prompt: "Not sure what to do…", expected: "confused" },
  { id: 10, prompt: "I feel hopeful today ✨", expected: "hopeful" },
  { id: 11, prompt: "I cannot focus today", expected: "confused" },
];

// ✅ DEV-only: last QA report buffer (for "Copy QA Report")
let DEV_QA_LAST_REPORT = "";

function devQaCategoryFromMoodHint(moodHint: string | undefined): string {
  const h = String(moodHint ?? "").toLowerCase();
  if (h.includes("low")) return "sad";
  if (h.includes("tense") || h.includes("worried")) return "stressed";
  if (h.includes("upset") || h.includes("frustrated")) return "angry";
  if (h.includes("stuck") || h.includes("unsure")) return "confused";
  if (h.includes("light") || h.includes("hope")) return "hopeful";
  return "neutral";
}

function devQaDetectEmotion(prompt: string): string {
  const raw = String(prompt ?? "");

  // Mirror agreed parity rules for emoji cases (DEV-only; no production impact)
  if (raw.includes("😂") || raw.includes("🤣")) return "joy";
  if (raw.includes("👍")) return "neutral";

  const hint = getLocalMoodHint(raw);
  return devQaCategoryFromMoodHint(hint);
}

type DevQaRunOptions = {
  cloudProbe?: (prompt: string) => Promise<string | undefined>;
  cancelRef?: { current: boolean };
};

async function runDevQaSuite(options: DevQaRunOptions = {}): Promise<void> {
  const lines: string[] = [];
  const logLine = (line: string) => {
    lines.push(line);
    debugLog(line);
  };

  logLine("— IMOTARA DEV QA SUITE (mobile) —");

  let localPass = 0;
  const localFailed: number[] = [];

  const localVsCloudMismatch: number[] = [];
  const cloudFailed: number[] = [];

  for (const tc of DEV_QA_CASES) {
    const localDetected = devQaDetectEmotion(tc.prompt);
    const localOk = localDetected === tc.expected;

    if (localOk) localPass += 1;
    else localFailed.push(tc.id);

    let cloudDetected: string | undefined;
    if (options.cloudProbe) {
      cloudDetected = await options.cloudProbe(tc.prompt);
      if (cloudDetected && cloudDetected !== localDetected) {
        localVsCloudMismatch.push(tc.id);
      }
      if (cloudDetected && cloudDetected !== tc.expected) {
        cloudFailed.push(tc.id);
      }
    }

    const cloudTag = options.cloudProbe
      ? ` cloud=${cloudDetected ?? "unknown"}`
      : "";
    const cloudMark =
      options.cloudProbe && cloudDetected
        ? cloudDetected === tc.expected
          ? " ☁️✅"
          : " ☁️❌"
        : options.cloudProbe
          ? " ☁️?"
          : "";

    logLine(
      `[QA][${tc.id}] ${localOk ? "✅" : "❌"} expected=${tc.expected} local=${localDetected}${cloudTag}${cloudMark} :: "${tc.prompt}"`,
    );
  }

  const total = DEV_QA_CASES.length;
  const localFail = total - localPass;

  logLine(
    `— IMOTARA DEV QA SUMMARY — total=${total} localPass=${localPass} localFail=${localFail}${
      localFail ? ` localFailedIds=[${localFailed.join(", ")}]` : ""
    }`,
  );

  if (options.cloudProbe) {
    logLine(
      `— IMOTARA DEV QA CLOUD SUMMARY — cloudCompared=${total} cloudFailed=${cloudFailed.length}${
        cloudFailed.length ? ` cloudFailedIds=[${cloudFailed.join(", ")}]` : ""
      }${localVsCloudMismatch.length ? ` localVsCloudMismatchIds=[${localVsCloudMismatch.join(", ")}]` : ""}`,
    );
  }

  // ✅ DEV-only: persist last report for clipboard copy
  DEV_QA_LAST_REPORT = lines.join("\n");
}

// ✅ DEV-only: cloud-only runner (compact summary)
// This does NOT change production behavior; it only helps quick parity checks.
async function runDevQaCloudOnly(options: DevQaRunOptions = {}): Promise<void> {
  const lines: string[] = [];
  const logLine = (line: string) => {
    lines.push(line);
    debugLog(line);
  };

  logLine("— IMOTARA DEV QA CLOUD-ONLY (mobile) —");

  if (!options.cloudProbe) {
    logLine("[QA][cloud-only] ❌ No cloudProbe provided.");
    DEV_QA_LAST_REPORT = lines.join("\n");
    return;
  }

  let pass = 0;
  const failed: number[] = [];

  for (const tc of DEV_QA_CASES) {
    if (options.cancelRef?.current) {
      logLine("— IMOTARA DEV QA CLOUD-ONLY CANCELLED —");
      DEV_QA_LAST_REPORT = lines.join("\n");
      return;
    }

    const cloudDetected = await options.cloudProbe(tc.prompt);
    const ok = cloudDetected === tc.expected;

    if (ok) pass += 1;
    else failed.push(tc.id);

    logLine(
      `[QA-CLOUD][${tc.id}] ${ok ? "✅" : "❌"} expected=${tc.expected} cloud=${cloudDetected ?? "unknown"} :: "${tc.prompt}"`,
    );
  }

  const total = DEV_QA_CASES.length;
  const fail = total - pass;

  logLine(
    `— IMOTARA DEV QA CLOUD-ONLY SUMMARY — total=${total} pass=${pass} fail=${fail}${fail ? ` failedIds=[${failed.join(", ")}]` : ""}`,
  );

  // ✅ DEV-only: persist last report for clipboard copy
  DEV_QA_LAST_REPORT = lines.join("\n");
}

// ✅ UI helper — if a reflection prompt is already shown in the Reflection seed card,
// remove the same prompt line from the message body to avoid duplication.
function stripReflectionPromptFromMessage(
  messageText: string,
  prompt?: string,
): string {
  const text = String(messageText ?? "");
  const pRaw = String(prompt ?? "").trim();
  if (!pRaw) return text;

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/['']/g, "'")
      .replace(/[""]/g, '"')
      .replace(/\s+/g, " ")
      .trim();

  const p = normalize(pRaw);
  const lines = text.split("\n"); // IMPORTANT: keep original blank lines

  const kept = lines.filter((line) => {
    const trimmed = String(line ?? "").trim();
    if (!trimmed) return true; // keep blank lines (preserve formatting)

    const n = normalize(trimmed);

    const isExactPrompt = n === p;

    // Covers: "Want comfort, clarity, or a next step?" and slight variants
    const isGenericPrompt = /^want\s+(comfort|clarity|a\s+next\s+step)\b/.test(
      n,
    );

    return !(isExactPrompt || isGenericPrompt);
  });

  // Re-join preserving blank lines, then do best-effort inline cleanup too
  let out = kept.join("\n");

  out = out
    .replace(/\bwant\s+comfort,\s*clarity,\s*or\s+a\s+next\s+step\??/gi, "")
    .replace(/\s+\./g, ".")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return out || text;
}

/** (27 Nov 2026) Longest a first message waits for the guest identity to be made (it is normally ready
 *  already — started while typing). After this the message goes without it, exactly as before. */
const GUEST_TOKEN_WAIT_MS = 2500;
const USER_BUBBLE_BG = "rgba(56, 189, 248, 0.35)";

// How long after "New messages ↓" the list keeps re-pinning itself to the
// bottom as the content grows. See scrollToBottom for why a window exists at
// all, and why it is bounded rather than open-ended.
const PIN_TO_BOTTOM_MS = 1200;

/**
 * The reaction vocabulary — shared by the inline row and the action sheet.
 *
 * This list used to be declared INSIDE MessageBubble's render, where the
 * action sheet could not see it. So the sheet grew its own hardcoded row of
 * six emoji, and the two surfaces began writing different value types into the
 * same reactions Map and the same storage key:
 *
 *     inline picker  ->  addReaction(id, "heart")   an Ionicons name
 *     action sheet   ->  addReaction(id, "\u{1F44D}")       an emoji character
 *
 * The inline row resolves the active reaction by matching Ionicons names, so
 * it could never match an emoji; the raw-value badge is user-messages-only and
 * the inline row is bot-messages-only. Reacting to a bot message from the
 * sheet therefore showed NOTHING, anywhere. One list, one value type, both
 * surfaces.
 *
 * `label` is what a screen reader says — without it every option announces as
 * an unnamed "button" (UX-14).
 */
type ReactionOption = {
    icon: React.ComponentProps<typeof Ionicons>["name"];
    color: string;
    label: string;
};

/**
 * Honours the "Reaction set" setting (minimal / default / extended), which the
 * sheet's hardcoded six silently ignored.
 */
function reactionOptionsFor(set: string | undefined, colors: ColorPalette): ReactionOption[] {
    const all: ReactionOption[] = [
        { icon: "heart",         color: "#ef4444",            label: "Love" },
        { icon: "sad-outline",   color: colors.info,          label: "Sad" },
        { icon: "happy-outline", color: colors.warning,       label: "Happy" },
        { icon: "thumbs-up",     color: colors.successAlt,    label: "Agree" },
        { icon: "hand-left",     color: colors.accent,        label: "Hold on" },
        { icon: "flame",         color: colors.orange,        label: "Strong feeling" },
        { icon: "star",          color: colors.warningStrong, label: "Important" },
        { icon: "leaf",          color: colors.success,       label: "Calm" },
    ];
    if (set === "minimal") return all.slice(0, 3);
    if (set === "extended") return all;
    return all.slice(0, 6);
}
const SESSION_GAP_MS = 45 * 60 * 1000;

function smoothScrollToBottom(ref: React.RefObject<FlatList | null>) {
  setTimeout(() => {
    ref.current?.scrollToEnd({ animated: true });
  }, 30);
}

/**
 * ✅ Hook-safe helper:
 * Return true if this bot message is the first bot reply of a session.
 */
function isFirstBotReplyOfSession(
  message: ChatMessage,
  prevMessage: ChatMessage | null,
  prevPrevMessage: ChatMessage | null,
  isFirstInList: boolean,
): boolean {
  if (message.from !== "bot") return false;

  if (!prevMessage || prevMessage.from !== "user") return false;

  if (isFirstInList) return true;

  if (!prevPrevMessage) return true;

  const gap = prevMessage.timestamp - (prevPrevMessage.timestamp ?? 0);
  return gap > SESSION_GAP_MS;
}

// ── MessageBubble component ─────────────────────────────────────────────────────
type MessageBubbleProps = {
  message: ChatMessage;
  prevMessage: ChatMessage | null;
  prevPrevMessage: ChatMessage | null;
  colors: ColorPalette;
  searchMatchIds: Set<string>;
  searchActiveMatchId: string | null;
  bookmarks: Set<string>;
  lastSyncStatus: string | null;
  dismissedCrisisCards: Set<string>;
  reactions: Map<string, string>;
  speakingMessageId: string | null;
  preparingSpeechId: string | null;
  companionAvatarSource?: any;
  companionName?: string;
  showTimestamps?: boolean;
  reactionsSet?: "default" | "minimal" | "extended";
  crisisThreshold?: "sensitive" | "standard" | "conservative";
  showSyncBadge?: boolean;
  onLongPress: (msg: ChatMessage) => void;
  onDismissCrisisCard: (id: string) => void;
  onRetry: (messageId: string, prevUserText: string) => void;
  onCopy: (text: string) => void;
  onSpeak: (id: string, text: string) => void;
  onStopSpeak: () => void;
  /** Opens the shared "Message actions" sheet — the 3-dot button and the
   *  bookmark/reaction indicators all lead here, as does a long-press. */
  onOpenActions: (msg: ChatMessage) => void;
  /** The person's chosen language, so the crisis card speaks it too. */
  lang?: string;
  /** The crisis card picks its palette from this — it is unreadable in the wrong one. */
  isDarkTheme?: boolean;
};

function MessageBubble({
  message,
  prevMessage,
  prevPrevMessage,
  colors,
  searchMatchIds,
  searchActiveMatchId,
  bookmarks,
  lastSyncStatus,
  dismissedCrisisCards,
  reactions,
  speakingMessageId,
  preparingSpeechId,
  companionAvatarSource,
  companionName,
  showTimestamps = false,
  showSyncBadge = false,
  reactionsSet = "default",
  crisisThreshold = "standard",
  lang = "en",
  isDarkTheme = true,
  onLongPress,
  onDismissCrisisCard,
  onRetry,
  onCopy,
  onSpeak,
  onStopSpeak,
  onOpenActions,
}: MessageBubbleProps) {
  const { width: screenWidth } = useWindowDimensions();
  const isUser = message.from === "user";
  const isSearchMatch = searchMatchIds.has(message.id);
  const isActiveMatch = searchActiveMatchId === message.id;
  const isBookmarked = bookmarks.has(message.id);
  const showContinuityNote = isFirstBotReplyOfSession(message, prevMessage, prevPrevMessage, prevMessage === null);

  let bubbleBorderColor: string;
  let statusLabel: string;
  let statusBg: string;
  let statusTextColor: string;

  const bubbleBackground = USER_BUBBLE_BG;
  let gradientStart: string | null = null;
  let gradientEnd: string | null = null;

  if (!isUser) {
    // Only tint from explicit moodHint metadata — never from raw response text,
    // which triggers false positives (e.g. "stuck in a loop" → confused purple).
    const tint = getMoodTintForHint(message.moodHint, colors);
    const gradient = getMoodGradient(tint);
    gradientStart = gradient.start;
    gradientEnd = gradient.end;
  }

  const isGreeting = message.id.startsWith("greeting-");

  if (isGreeting) {
    bubbleBorderColor = "rgba(99, 102, 241, 0.25)";
    statusLabel = "";
    statusBg = "transparent";
    statusTextColor = "transparent";
  } else if (message.isPending) {
    bubbleBorderColor = "rgba(148, 163, 184, 0.55)";
    statusLabel = "Syncing…";
    statusBg = "rgba(148, 163, 184, 0.18)";
    statusTextColor = colors.textSecondary;
  } else if (message.isSynced) {
    bubbleBorderColor = colors.primary;
    statusLabel = "Saved to account";
    statusBg = "rgba(56, 189, 248, 0.18)";
    statusTextColor = colors.textPrimary;
  } else {
    const lower = (lastSyncStatus || "").toLowerCase();
    const hasSyncError = lower.includes("failed") || lower.includes("error");
    const isCloudGenerated = message.source === "cloud";

    if (hasSyncError) {
      bubbleBorderColor = "#f97373";
      statusLabel = isCloudGenerated
        ? "Connection issue · cloud reply"
        : "Connection issue · on this device only";
      statusBg = "rgba(248, 113, 113, 0.24)";
      statusTextColor = "#fecaca";
    } else {
      if (isCloudGenerated) {
        bubbleBorderColor = "rgba(56, 189, 248, 0.55)";
        statusLabel = "Online";
        statusBg = "rgba(56, 189, 248, 0.14)";
        statusTextColor = colors.textPrimary;
      } else if (!isUser && message.cloudAttempted) {
        bubbleBorderColor = "#fbbf24";
        // 🔑 #163 (owner, 21 Nov 2026): say WHY this reply is simpler. "Offline
        // mode" was shown for EVERY on-device reply after a cloud attempt — the
        // owner saw it on a perfect network after his free replies ran out.
        // The reason is stamped where it is known (localReason), never guessed.
        statusLabel =
          message.localReason === "quota"
            ? "Simpler reply · daily limit reached"
            : message.localReason === "offline"
              ? "Offline mode"
              : "Connection issue · simpler reply";
        statusBg = "rgba(251, 191, 36, 0.18)";
        statusTextColor = "#fde68a";
      } else {
        bubbleBorderColor = "#fca5a5";
        statusLabel = "On this device only";
        statusBg = "rgba(248, 113, 113, 0.18)";
        statusTextColor = "#fecaca";
      }
    }
  }

  const prev = prevMessage;
  const extraTopSpace =
    isUser && prevMessage?.from === "user"
      ? { marginTop: 4 }
      : {};

  // Session divider
  const sessionDivider = (() => {
    if (!prev) return null;
    const gap = message.timestamp - (prev.timestamp ?? 0);
    if (gap <= SESSION_GAP_MS) return null;
    return (
      <View style={{ alignSelf: "center", marginVertical: 6, flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border, opacity: 0.5, marginRight: 8 }} />
        <Text style={{ fontSize: 11, color: colors.textSecondary }}>New session</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border, opacity: 0.5, marginLeft: 8 }} />
      </View>
    );
  })();

  const bubbleContent = (
    <>
      <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary, opacity: 0.75, marginBottom: 2 }}>
        {isUser ? "You" : `${companionName || "Imotara"}${localSourceLabel(message)}`}
      </Text>

      {!isUser
        ? (() => {
            const seed = getReflectionSeedCard({
              message: message.text,
              reflectionSeed: message.reflectionSeed,
            } as any);
            if (!seed) return null;
            return (
              <View style={{ marginBottom: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.textPrimary }}>{seed.title}</Text>
                  <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
                    <Text style={{ fontSize: 10, color: colors.textSecondary }}>{seed.label}</Text>
                  </View>
                </View>
                <Text style={{ marginTop: 4, fontSize: 12, color: colors.textPrimary, opacity: 0.92 }}>{seed.prompt}</Text>
              </View>
            );
          })()
        : null}

      {/* #207: the app is no longer mirrored for ar/he/ur — each bubble lines up by its OWN text */}
      <Text style={[{ fontSize: 14, color: colors.textPrimary }, textIsRtl(message.text) ? { textAlign: "right", writingDirection: "rtl" } : null, tvUrduStyle(message.text, 14)]} selectable>
        {(() => {
          if (isUser) return message.text;
          const seed = getReflectionSeedCard({ message: message.text, reflectionSeed: message.reflectionSeed } as any);
          if (!seed?.prompt) return message.text;
          return stripReflectionPromptFromMessage(message.text, seed.prompt);
        })()}
      </Text>

      {!isUser && typeof message.followUp === "string" && message.followUp.trim() ? (
        <Text style={[{ fontSize: 13, color: colors.textPrimary, marginTop: 8, opacity: 0.92 }, textIsRtl(message.followUp) ? { textAlign: "right", writingDirection: "rtl" } : null, tvUrduStyle(message.followUp, 13)]}>
          {message.followUp.trim()}
        </Text>
      ) : null}

      {/* textPrimary at 0.7, not textSecondary. Muted text on a translucent
          bubble was failing WCAG AA badly: measured 2.68:1 in dark and 3.08:1
          in light at the worst bubble surface, because textSecondary already
          carries alpha 0.9 and the opacity here multiplied it again. Same
          treatment on the continuity note below. 0.7 measures 4.95:1 dark and
          5.24:1 light across every bubble tint AND every relationship
          backdrop; 0.65 lands on 4.50 in dark, which is too close to call. */}
      {showTimestamps && (
        <Text style={{ fontSize: 11, color: colors.textPrimary, marginTop: 4, opacity: 0.7 }}>
          {new Date(message.timestamp).toLocaleTimeString()}
        </Text>
      )}

      {DEBUG_UI_ENABLED && message.meta?.compatibility && (
        <View style={{
          alignSelf: "flex-start", marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1,
          borderColor: message.meta.compatibility.ok === true ? "rgba(34,197,94,0.6)" : "rgba(248,113,113,0.6)",
          backgroundColor: message.meta.compatibility.ok === true ? "rgba(34,197,94,0.15)" : "rgba(248,113,113,0.15)",
        }}>
          <Text style={{ fontSize: 10, fontWeight: "500", color: colors.textPrimary }}>
            {typeof message.meta.compatibility.summary === "string"
              ? message.meta.compatibility.summary
              : message.meta.compatibility.ok === true ? "OK" : "Issues"}
          </Text>
        </View>
      )}

      {isUser && showSyncBadge && (
        <View style={{
          alignSelf: "flex-end",
          marginTop: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1,
          borderColor: bubbleBorderColor === "transparent" ? "rgba(148, 163, 184, 0.4)" : bubbleBorderColor,
          backgroundColor: statusBg,
        }}>
          <Text style={{ fontSize: 10, fontWeight: "500", color: statusTextColor }}>{statusLabel}</Text>
        </View>
      )}

      {!isUser && message.cloudAttempted && message.source === "local" && (
        <TouchableOpacity
          onPress={() => {
            if (prevMessage?.from !== "user") return;
            onRetry(message.id, prevMessage.text);
          }}
          style={{ alignSelf: "flex-start", marginTop: 6, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: "rgba(251,191,36,0.4)", backgroundColor: "rgba(251,191,36,0.08)" }}
        >
          <Text style={{ fontSize: 10, color: colors.warningSoft, fontWeight: "600" }}>↺ Retry with cloud</Text>
        </TouchableOpacity>
      )}

      {!isUser && showContinuityNote && (
        <Text style={{ fontSize: 11, color: colors.textPrimary, marginTop: 6, opacity: 0.7 }}>
          {continuityNoteText(lang)}
        </Text>
      )}
    </>
  );

  return (
    <View
      key={message.id}
      style={[
        extraTopSpace,
        isSearchMatch ? { borderRadius: 14, backgroundColor: isActiveMatch ? "rgba(99,102,241,0.12)" : "rgba(99,102,241,0.05)" } : undefined,
        isBookmarked ? { borderRadius: 14, borderWidth: 1, borderColor: "rgba(251,191,36,0.35)" } : undefined,
      ]}
    >
      {sessionDivider}
      {/* UX-2 — avatar row wrapper for bot messages */}
      <View style={!isUser ? { flexDirection: "row", alignItems: "flex-start", gap: 6 } : undefined}>
        {!isUser && (
          companionAvatarSource
            ? <Image source={companionAvatarSource} style={{ width: 26, height: 26, borderRadius: 13, marginTop: 4, flexShrink: 0 }} />
            : <View style={{ width: 26, height: 26, borderRadius: 13, marginTop: 4, flexShrink: 0, backgroundColor: "rgba(99,102,241,0.25)", alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontSize: 9, color: colors.indigoSoft, fontWeight: "800" }}>I</Text>
              </View>
        )}
        <Pressable
          onLongPress={message.isPending ? undefined : () => onLongPress(message)}
          delayLongPress={250}
          accessibilityLabel={`${isUser ? "You" : (companionName || "Imotara")}: ${message.text}`}
          accessibilityRole="text"
          style={{ alignSelf: isUser ? "flex-end" : "flex-start", maxWidth: Math.min(screenWidth * (isUser ? 0.76 : 0.75), 480), marginBottom: 10, paddingHorizontal: 1, marginRight: isUser ? 2 : 0 }}
        >
          {isUser ? (
            <View style={{ backgroundColor: bubbleBackground, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: (!showSyncBadge || bubbleBorderColor === "transparent") ? 0 : 1, borderColor: showSyncBadge ? bubbleBorderColor : "transparent" }}>
              {bubbleContent}
            </View>
          ) : (
            <LinearGradient
              colors={[gradientStart || "rgba(148, 163, 184, 0.25)", gradientEnd || "rgba(148, 163, 184, 0.45)"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, borderWidth: bubbleBorderColor === "transparent" ? 0 : 1, borderColor: bubbleBorderColor === "transparent" ? "rgba(148, 163, 184, 0.4)" : bubbleBorderColor }}
            >
              {bubbleContent}
            </LinearGradient>
          )}
        </Pressable>
      </View>

      {/* Inline action row — bot messages only */}
      {!isUser && !message.isPending && (() => {
        const activeReaction = reactions.get(message.id);
        const isSpeaking = speakingMessageId === message.id;
        const isPreparingSpeech = preparingSpeechId === message.id;
        const isBookmarked = bookmarks.has(message.id);

        const activeOption = reactionOptionsFor(reactionsSet, colors)
          .find((r) => r.icon === activeReaction);
        return (
          <View style={{ marginLeft: 4, marginBottom: 6, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 0, flexWrap: "wrap" }}>
              {/* Source badge — where this reply was generated.
                  Now behind showSyncBadge, which every other message badge on
                  this screen already respects and which defaults to hidden. It
                  was the one piece of metadata nobody could turn off, and a
                  tester asked outright what the cloud icon was for and whether
                  it needed to be there. It also carries a label now, so when it
                  IS shown a screen reader says what it means instead of
                  announcing an unnamed image. */}
              {showSyncBadge && (
                <View
                  accessible
                  accessibilityLabel={message.source === "cloud"
                    ? "Reply generated in the cloud"
                    : "Reply generated on this device"}
                  style={{
                    paddingHorizontal: 6, paddingVertical: 4, borderRadius: 999, borderWidth: 1,
                    borderColor: message.source === "cloud" ? "rgba(56,189,248,0.45)" : "rgba(148,163,184,0.35)",
                    backgroundColor: message.source === "cloud" ? "rgba(56,189,248,0.10)" : "rgba(148,163,184,0.10)",
                  }}
                >
                  <Ionicons
                    name={message.source === "cloud" ? "cloud-outline" : "phone-portrait-outline"}
                    size={11}
                    color={message.source === "cloud" ? "#7dd3fc" : colors.textSecondary}
                  />
                </View>
              )}

              {/* Intern item 6 (Yash): "too many icons per message; move the
                  rare ones into a 3-dot menu".

                  This row carried four controls — react, copy, read-aloud,
                  bookmark — on EVERY reply, while a full "Message actions"
                  sheet already existed behind a long-press that nothing on
                  screen advertised. So the rare actions are not gone, they
                  moved to where the rest of them already were, and the row
                  now shows the two people use constantly plus a door.

                  STATE still shows. Moving a control into a menu must not
                  hide the fact that something IS bookmarked or reacted to, so
                  those render as indicators when they apply and are absent
                  otherwise — a message with neither shows three controls. */}

              {isBookmarked && (
                <TouchableOpacity
                  onPress={() => onOpenActions(message)}
                  style={ACTION_HIT}
                  accessibilityLabel="Bookmarked. Open message actions"
                >
                  {/* colors.warningStrong, not the raw #fbbf24 the old inline
                      control used: that hex only passed semanticColors because
                      it sat inside a ternary the regex cannot see, and amber on
                      a light surface is genuinely under 3:1. */}
                  <Ionicons name="star" size={18} color={colors.warningStrong} />
                </TouchableOpacity>
              )}

              {activeOption && (
                <TouchableOpacity
                  onPress={() => onOpenActions(message)}
                  style={ACTION_HIT}
                  accessibilityLabel={`Reacted with ${activeOption.label}. Open message actions`}
                >
                  <Ionicons name={activeOption.icon} size={18} color={activeOption.color} />
                </TouchableOpacity>
              )}

              {/* Copy */}
              <TouchableOpacity onPress={() => onCopy(message.text)} style={ACTION_HIT} accessibilityLabel="Copy message">
                <Ionicons name="copy-outline" size={18} color={colors.textSecondary} />
              </TouchableOpacity>

              {/* TTS */}
              <TouchableOpacity
                onPress={() => (isSpeaking || isPreparingSpeech) ? onStopSpeak() : onSpeak(message.id, message.text)}
                style={ACTION_HIT}
                accessibilityLabel={isPreparingSpeech ? "Preparing voice…" : isSpeaking ? "Stop speaking" : "Read message aloud"}
              >
                {isPreparingSpeech ? (
                  <ActivityIndicator size="small" color={colors.sky} />
                ) : (
                  <Ionicons
                    name={isSpeaking ? "stop-circle-outline" : "volume-high-outline"}
                    size={18}
                    color={isSpeaking ? "#7dd3fc" : colors.textSecondary}
                  />
                )}
              </TouchableOpacity>

              {/* Everything else — the same sheet long-press has always
                  opened, so there is nothing new to learn and long-press
                  keeps working for anyone who already knows it. */}
              <TouchableOpacity
                onPress={() => onOpenActions(message)}
                style={ACTION_HIT}
                accessibilityLabel="More actions for this message"
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>
        );
      })()}

      {/* Companion reaction badge — shown below user message when Imotara reacted */}
      {isUser && reactions.get(message.id) && (
        <View style={{ alignItems: "flex-end", marginRight: 4, marginBottom: 4 }}>
          <View style={{
            backgroundColor: colors.surfaceSoft,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: 8,
            paddingVertical: 3,
          }}>
            <Text style={{ fontSize: 16 }}>{reactions.get(message.id)}</Text>
          </View>
        </View>
      )}

      {/* Crisis safety card */}
      {!isUser && (() => {
        const prevMsg = prevMessage;
        if (!prevMsg || prevMsg.from !== "user") return null;
        const tier = detectMobileCrisisTier(prevMsg.text);
        const minTier: CrisisTier = crisisThreshold === "sensitive" ? 1 : crisisThreshold === "conservative" ? 2 : 1;
        if (tier === 0 || tier < minTier) return null;
        if (dismissedCrisisCards.has(message.id)) return null;

        // The card has to speak the language the person just wrote in. Detection
        // has been multilingual for months; the help offered afterwards was not.
        const copy = getCrisisCopy(lang);
        // The card was written dark-only; on a light screen its text — the
        // helpline number included — measured 1.19-2.36:1. See crisisCardColors.
        const cc = CRISIS_CARD_COLORS[isDarkTheme ? "dark" : "light"];

        // 🔴 VERIFIED ON A REAL iPHONE, 2026-10-11. The Arabic card rendered its
        // TEXT correctly — the 💛 moved to the right of the string, so bidi
        // works — inside an LTR CONTAINER: header left-aligned, the dismiss "x"
        // on the right, and the helpline label/number the wrong way round.
        //
        // ⛔ I18nManager cannot fix this card. It keys off the STORED language,
        // the person was on "auto", and RN only applies direction at the NEXT
        // cold start (see lib/rtl.ts). A card whose whole purpose is to answer
        // the message just typed cannot wait for a relaunch.
        //
        // ⇒ Direction is applied PER CARD, from the language the card is
        // already speaking. Scoped, immediate, and it touches nothing else.
        const rtl = isRtlLang(lang);
        // ⚠️ Reverse only when the card's language DIFFERS from the app's own layout direction. Once an
        // Arabic/Hebrew/Urdu choice has taken effect (I18nManager, next cold start) every row is already
        // right-to-left, and a second "row-reverse" put it back left-to-right (seen 28 Nov, simulator).
        const flipRow = rtl !== I18nManager.isRTL;
        const rowDir: "row" | "row-reverse" = flipRow ? "row-reverse" : "row";
        const textAlign: "left" | "right" = rtl ? "right" : "left";
        const writingDirection: "ltr" | "rtl" = rtl ? "rtl" : "ltr";
        // The dismiss "x" sits opposite the title, so its margin flips too.
        // start/end follow the app's layout direction, so the gap always faces the title.
        const dismissMargin = flipRow ? { marginEnd: 8 } : { marginStart: 8 };

        if (tier === 1) {
          return (
            <View style={{ marginTop: 2, marginBottom: 6, marginLeft: 4, maxWidth: Math.min(screenWidth * 0.88, 560), borderRadius: 14, borderWidth: 1, borderColor: cc.tier1.border, backgroundColor: cc.tier1.bg, paddingHorizontal: 14, paddingVertical: 12 }}>
              <View style={{ flexDirection: rowDir, justifyContent: "space-between", alignItems: "flex-start" }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: cc.tier1.title, flex: 1, textAlign, writingDirection }}>{"\u{1F49C}"} {copy.t1Title}</Text>
                <TouchableOpacity onPress={() => onDismissCrisisCard(message.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={{ fontSize: 14, color: cc.tier1.dismiss, opacity: cc.tier1.dismissOpacity, ...dismissMargin }}>x</Text>
                </TouchableOpacity>
              </View>
              <Text style={{ marginTop: 8, fontSize: 12, color: cc.tier1.body, opacity: cc.tier1.bodyOpacity, lineHeight: 18, textAlign, writingDirection }}>
                {copy.t1Body}
              </Text>
              {(() => {
                // 🔴 This used to `return null` when the country was not one of
                // the 59 with its own numbers — a crisis card with no helpline
                // on it. getCrisisResourcesForCountry now always answers, so
                // there is nothing left to guard.
                // 🔴 resolveCrisisCountry(), NOT detectCountryCode(). This card
                // used to ignore the person's own Settings choice entirely —
                // imotara.crisis.country.v1 was written by SettingsScreen and
                // read by nobody — and fell back to the Intl LOCALE, which is a
                // language preference, not a location.
                const resources = getCrisisResourcesForCountry(resolveCrisisCountry());
                const primary = resources.primary[0];
                return (
                  <TouchableOpacity
                    onPress={() => Linking.openURL(primary.url ?? `tel:${primary.contact.replace(/[^\d+]/g, "")}`)}
                    style={{ marginTop: 8, flexDirection: rowDir, alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 4 }}
                    accessibilityRole="link"
                    accessibilityLabel={`Call ${primary.label}: ${primary.contact}`}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: 13, color: cc.tier1.label, opacity: cc.tier1.labelOpacity }}>{primary.label}:</Text>
                    <Text style={{ fontSize: 13, color: cc.tier1.contact, fontWeight: "700", textDecorationLine: "underline" }}>{primary.contact}</Text>
                  </TouchableOpacity>
                );
              })()}
            </View>
          );
        }

        return (
          <View style={{ marginTop: 2, marginBottom: 6, marginLeft: 4, maxWidth: Math.min(screenWidth * 0.88, 560), borderRadius: 14, borderWidth: 1, borderColor: cc.tier2.border, backgroundColor: cc.tier2.bg, paddingHorizontal: 14, paddingVertical: 12 }}>
            <View style={{ flexDirection: rowDir, justifyContent: "space-between", alignItems: "flex-start" }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: cc.tier2.title, flex: 1, textAlign, writingDirection }}>{"\u{1F49B}"} {copy.t2Title}</Text>
              <TouchableOpacity onPress={() => onDismissCrisisCard(message.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={{ fontSize: 14, color: cc.tier2.dismiss, opacity: cc.tier2.dismissOpacity, ...dismissMargin }}>x</Text>
              </TouchableOpacity>
            </View>
            <View style={{ marginTop: 10, gap: 6 }}>
              {(() => {
                const countryCode = resolveCrisisCountry();
                const resources = getCrisisResourcesForCountry(countryCode);
                // ⚠️ `lines` was previously empty for any country outside the
                // 59 listed ones, so this card rendered its heading and its
                // footer with NO numbers between them. It can no longer be
                // empty: `primary` always holds at least the international
                // directory. The international entry has no `emergency`, so
                // that part legitimately stays conditional.
                const lines: { label: string; number: string; url?: string }[] = [];
                // #205 (29 Nov 2026): "Emergency" was English inside every translated card (seen on the Arabic card) — the word is
                // translated for all 22 in emergencyLabel.ts, already used by the welcome and under-13 screens.
                if (resources.emergency) lines.push({ label: emergencyLabel(lang), number: resources.emergency.contact });
                resources.primary.slice(0, 2).forEach((r) => lines.push({ label: r.label, number: r.contact, url: r.url }));
                return lines.map(({ label, number, url }) => (
                  <TouchableOpacity
                    key={label}
                    onPress={() => Linking.openURL(url ?? `tel:${number.replace(/[^\d+]/g, "")}`)}
                    style={{ flexDirection: rowDir, justifyContent: "space-between", paddingVertical: 10, paddingHorizontal: 4 }}
                    accessibilityRole="link"
                    accessibilityLabel={`Call ${label}: ${number}`}
                    hitSlop={{ top: 4, bottom: 4, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: 13, color: cc.tier2.label, opacity: cc.tier2.labelOpacity }}>{label}</Text>
                    <Text style={{ fontSize: 13, color: cc.tier2.contact, fontWeight: "700", textDecorationLine: "underline" }}>{number}</Text>
                  </TouchableOpacity>
                ));
              })()}
            </View>
            <Text style={{ marginTop: 10, fontSize: 11, color: cc.tier2.title, opacity: cc.tier2.footerOpacity, textAlign, writingDirection }}>
              {copy.t2Footer}
            </Text>
          </View>
        );
      })()}
    </View>
  );
}

const MemoMessageBubble = React.memo(MessageBubble, (prev, next) => {
  if (prev.message !== next.message) return false;
  if (prev.prevMessage !== next.prevMessage) return false;
  if (prev.prevPrevMessage !== next.prevPrevMessage) return false;
  if (prev.colors !== next.colors) return false;
  // Language is part of what the bubble renders now — the crisis card is
  // written in it. Leaving this out would keep a card in the old language
  // until something else happened to invalidate the row.
  if (prev.lang !== next.lang) return false;
  // The crisis card's colours come from this. Leaving it out would keep the
  // card in the previous theme's palette — which is the unreadable case.
  if (prev.isDarkTheme !== next.isDarkTheme) return false;
  if (prev.speakingMessageId !== next.speakingMessageId) {
    const wasPlaying = prev.speakingMessageId === prev.message.id;
    const isPlaying = next.speakingMessageId === next.message.id;
    if (wasPlaying !== isPlaying) return false;
  }
  if (prev.preparingSpeechId !== next.preparingSpeechId) {
    const wasPreparing = prev.preparingSpeechId === prev.message.id;
    const isPreparing = next.preparingSpeechId === next.message.id;
    if (wasPreparing !== isPreparing) return false;
  }
  if (prev.reactions.get(prev.message.id) !== next.reactions.get(next.message.id)) return false;
  if (prev.bookmarks.has(prev.message.id) !== next.bookmarks.has(next.message.id)) return false;
  if (prev.dismissedCrisisCards.has(prev.message.id) !== next.dismissedCrisisCards.has(next.message.id)) return false;
  const wasSearchMatch = prev.searchMatchIds.has(prev.message.id);
  const isSearchMatch = next.searchMatchIds.has(next.message.id);
  if (wasSearchMatch !== isSearchMatch) return false;
  if (prev.searchActiveMatchId !== next.searchActiveMatchId) {
    const wasActive = prev.searchActiveMatchId === prev.message.id;
    const isActive = next.searchActiveMatchId === next.message.id;
    if (wasActive !== isActive) return false;
  }
  if (prev.showTimestamps !== next.showTimestamps) return false;
  if (prev.showSyncBadge !== next.showSyncBadge) return false;
  if (prev.companionName !== next.companionName) return false;
  if (prev.companionAvatarSource !== next.companionAvatarSource) return false;
  if (prev.crisisThreshold !== next.crisisThreshold) return false;
  return true;
});

/**
 * 🔴 THE NEURAL VOICE IS NOT A PAID FEATURE. It is reply quality.
 *
 * Owner decision, recorded verbatim: "chat reply quality should be exactly
 * same for any licensing tier. whatever the license type is, may be free,
 * maybe plus" — and the standing reply-quality rule names /api/tts and the
 * mobile voice hooks as part of the protected reply path.
 *
 * ⚠️ WHAT WAS WRONG. These call sites passed
 * `isFeatureEnabled("TTS_ADVANCED", licenseTier)`, so a FREE account skipped
 * Azure entirely and spoke through the device voice. Reported 2026-10-10:
 * "speaking quality is totally messed up ... previous talking was much more
 * realistic, humanly and with more emotion and expression."
 *
 * It was not a regression in the speech code — nothing there had changed. It
 * was gate enforcement arriving in 1.4.3 (SOFT_LAUNCH_BYPASS_ALL_GATES went
 * true -> false), which is when free accounts stopped reaching Azure at all.
 * Confirmed from production: ZERO /api/tts requests while speech was playing,
 * and the device's stored tier read FREE.
 *
 * ⚖️ Tier may gate QUANTITY, never QUALITY. The server already agrees — the
 * route applies a usage quota but no tier check on the voice itself — so this
 * was a client-side gate with nothing behind it.
 *
 * ⛔ Do not reintroduce a tier argument here. TTS_ADVANCED still gates the
 * CUSTOMISATION it was named for (voice selection, rate and pitch controls in
 * Settings); what it must never gate is how good the voice sounds.
 */
const VOICE_QUALITY_IS_TIER_BLIND = true;

/**
 * What to say when the neural voice has been rationed.
 *
 * 🔴 Owner, 2026-10-10: "imotara should request to login for better voice
 * assistance." An ANONYMOUS identity gets a daily voice allowance; past it
 * /api/tts answers 429 and playback silently drops to the device voice. That
 * was experienced as the product breaking — faint, badly pronounced,
 * expressionless Bengali — with nothing on screen saying why.
 *
 * ⚖️ It says what happened AND what fixes it. Signing in removes the limit
 * entirely, which is the whole reason this message is worth showing rather
 * than degrading in silence.
 *
 * ⛔ Not an Alert. The reply is already playing in the device voice; a modal
 * would interrupt something the person is listening to.
 */
export const VOICE_QUOTA_NUDGE =
  "Daily limit for the natural voice reached — using your device voice. Sign in from Settings for unlimited voice.";



// TV (#290): a TV has no microphone of its own — the remote's mic is reached only
// through the system speech service, so on TV the words come from there instead
// of a recording. Chosen ONCE per process (Platform.isTV never changes), so the
// hook order is stable. Phones: exactly the old useVoiceInput.
const useDeviceVoiceInput = Platform.isTV ? useTvMicInput : useVoiceInput;

export default function ChatScreen() {
  const colors = useColors();
  const { isDark, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const screenTopInset = useScreenTopInset();
  // Wide screens (iPad, Android tablets, an opened foldable): the chat sits in a centred 700-wide column.
  const { width: winWidth, height: winHeight } = useWindowDimensions();

  // ── Auth: get Supabase session token for mobile API calls ──────────────────
  // Declared early — used by useVoiceInput below, which is set up before the
  // rest of the component's hooks.
  const { accessToken, anonymousAccessToken, ensureGuestToken, user, signOut } = useAuth();
  // Real accessToken wins when signed in; anonymousAccessToken covers guests
  // (TTS + voice-input only — see anonymousAccessToken's doc comment in
  // AuthContext.tsx for why this must not be used for anything beyond these
  // narrow, free-to-everyone purposes).
  const guestAccessToken = accessToken ?? anonymousAccessToken ?? undefined;
  // (owner, 27 Nov 2026) The guest identity is made on FIRST USE, not on app open ⇒ AuthContext
  // ensureGuestToken. guestTokenRef holds one made during this render's lifetime, so a closure from
  // the render before it existed (handleSend, auto-read) still uses it.
  const guestTokenRef = useRef<string | null>(null);
  useEffect(() => { guestTokenRef.current = null; }, [accessToken]);
  const currentGuestToken = (): string | undefined => guestAccessToken ?? guestTokenRef.current ?? undefined;
  /** The token now, making the guest identity first if needed — never waits longer than GUEST_TOKEN_WAIT_MS. */
  const guestTokenNow = async (): Promise<string | undefined> => {
    const have = currentGuestToken();
    if (have) return have;
    const made = await Promise.race([
      ensureGuestToken(),
      new Promise<null>((r) => setTimeout(() => r(null), GUEST_TOKEN_WAIT_MS)),
    ]);
    if (made) guestTokenRef.current = made;
    return made ?? undefined;
  };
  /** Start making the guest identity in the background (composer typing, mic) so it is ready on send. */
  const warmGuestTokenRef = useRef<() => void>(() => {});
  warmGuestTokenRef.current = () => {
    if (currentGuestToken()) return;
    void ensureGuestToken().then((t) => { if (t) guestTokenRef.current = t; });
  };

  // Companion quick panel — opened by swiping right from the left edge strip
  const [companionPanelVisible, setCompanionPanelVisible] = useState(false);
  const companionPanelVisibleRef = useRef(false);
  // 🔑 Load the crisis-country sources once, before any card can render: the
  // person's Settings choice and the country the last reply's edge reported.
  // Both are cached in memory afterwards, because the card renders inline and
  // cannot await. ⛔ If this never resolves the card still works — it falls
  // back to the locale guess, which is what it used before.
  useEffect(() => { void hydrateCrisisCountry(); }, []);

  useEffect(() => { companionPanelVisibleRef.current = companionPanelVisible; }, [companionPanelVisible]);

  const [planPanelVisible, setPlanPanelVisible] = useState(false);
  const planPanelVisibleRef = useRef(false);
  useEffect(() => { planPanelVisibleRef.current = planPanelVisible; }, [planPanelVisible]);

  // Enabled-flag refs initialised here; synced to settings after useSettings() below
  const companionPanelEnabledRef = useRef(true);
  const planPanelEnabledRef = useRef(true);

  // Track which direction triggered the capture so onPanResponderGrant knows what to open
  const swipeDirectionRef = useRef<"left" | "right" | null>(null);

  // Capture-phase PanResponder — fires top-down before FlatList can claim any gesture.
  // Right swipe → Companion panel (if enabled). Left swipe → Plan & Support panel (if enabled).
  // No x0 guard needed: ChatScreen is a tab (no iOS back-swipe navigation stack).
  const edgeSwipeResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponderCapture: (_, gs) => {
        if (companionPanelVisibleRef.current || planPanelVisibleRef.current) return false;
        const horiz = Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5;
        if (!horiz) return false;
        if (gs.dx > 15 && companionPanelEnabledRef.current) { swipeDirectionRef.current = "right"; return true; }
        if (gs.dx < -15 && planPanelEnabledRef.current)     { swipeDirectionRef.current = "left";  return true; }
        return false;
      },
      onPanResponderGrant: () => {
        if (swipeDirectionRef.current === "right" && !companionPanelVisibleRef.current) {
          setCompanionPanelVisible(true);
        } else if (swipeDirectionRef.current === "left" && !planPanelVisibleRef.current) {
          setPlanPanelVisible(true);
        }
        swipeDirectionRef.current = null;
      },
      onPanResponderMove: () => {},
      onPanResponderRelease: () => {},
    })
  ).current;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  // ✅ Ref always holds the latest input value synchronously.
  // Fixes iOS autocorrect race condition: tapping an autocomplete suggestion fires
  // onChangeText → setState (async), but if the user immediately taps Send, handleSend
  // reads stale state. The ref is updated first (sync) so handleSend always gets the full text.
  const latestInputRef = useRef("");
  const [inputHeight, setInputHeight] = useState(40);
  const [isTyping, setIsTyping] = useState(false);
  // #371 (owner 01 Jan, look A): a live line next to the dots — "Understanding…" then "Writing a reply…"
  const statusT = useStatusText();
  const replyStep = useSteps(isTyping, [statusT.understanding, statusT.writingReply], 1500);
  // Mirror for the [] -deps callbacks below (startHandsfreeIfIdle), which must
  // read the live value rather than the one captured when they were created.
  const isTypingRef = useRef(false);
  useEffect(() => { isTypingRef.current = isTyping; }, [isTyping]);
  const [typingDots, setTypingDots] = useState(1);
  // Streaming reply state — tracks the in-progress streaming message
  const streamingMsgIdRef = React.useRef<string | null>(null);

  const [recentlySyncedAt, setRecentlySyncedAt] = useState<number | null>(null);

  // ✅ Action sheet state
  const [actionMessage, setActionMessage] = useState<ChatMessage | null>(null);

  // ✅ Bookmarks state — key computation + load/save effects defined after useSettings() below
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const displayMessages = useMemo(
    () => showBookmarksOnly ? messages.filter((m) => bookmarks.has(m.id)) : messages,
    [showBookmarksOnly, messages, bookmarks]
  );

  // ✅ TTS state
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  // Set the instant a speaker button is tapped, cleared once audio actually
  // starts (onStart) — shows a "preparing voice…" spinner during the
  // network+synthesis wait instead of the "now speaking" icon appearing
  // before any sound plays, which read as broken/unresponsive.
  const [preparingSpeechId, setPreparingSpeechId] = useState<string | null>(null);

  // ✅ Chat search
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatchIndex, setSearchMatchIndex] = useState(0);
  const searchInputRef = React.useRef<any>(null);

  // Pre-compute search matches once (O(n)) instead of per-bubble (O(n²))
  const searchMatchIds = useMemo<Set<string>>(() => {
    const q = showSearch ? searchQuery.trim().toLowerCase() : "";
    if (!q) return new Set();
    return new Set(messages.filter((m) => m.text?.toLowerCase().includes(q)).map((m) => m.id));
  }, [showSearch, searchQuery, messages]);

  const searchActiveMatchId = useMemo<string | null>(() => {
    const q = showSearch ? searchQuery.trim().toLowerCase() : "";
    if (!q || searchMatchIds.size === 0) return null;
    const matchArr = messages.filter((m) => searchMatchIds.has(m.id));
    return matchArr[searchMatchIndex]?.id ?? null;
  }, [showSearch, searchQuery, searchMatchIds, searchMatchIndex, messages]);

  // Crisis safety card — tracks which bot message IDs have been dismissed
  const [dismissedCrisisCards, setDismissedCrisisCards] = useState<Set<string>>(new Set());
  const dismissCrisisCard = (id: string) =>
    setDismissedCrisisCards((prev) => new Set([...prev, id]));

  // Breathing modal
  const [showThreadPanel, setShowThreadPanel] = useState(false);
  const [breathingVisible, setBreathingVisible] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  // #354 (owner 28 Dec 2026): on phones the top bar's ⋯ and its Imotara pill open the chat's menu / companion panel.
  // Setters are stable; setCompanionPanelVisible is declared further down, so register in an effect.
  const phoneTopBar = !Platform.isTV;
  // #361 step 28: set below to openBuy (Tokens screen while tokens are on, else the upgrade sheet).
  const openBuyRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (!phoneTopBar) return;
    return registerChatActions({
      openMenu: () => setShowHeaderMenu(true),
      openCompanion: () => setCompanionPanelVisible(true),
      openUpgrade: () => openBuyRef.current(),
      // #364: the ☰ "Breathing" tile opens the chat's breathing exercise (as the website's ☰ does)
      openBreathing: () => setBreathingVisible(true),
    });
  }, [phoneTopBar]);

  // P4 — Unsent Letter mode
  const [unsentLetterVisible, setUnsentLetterVisible] = useState(false);

  // Anything covering the conversation. A modal does not blur the screen in
  // React Navigation, so without this the hands-free mic keeps listening behind
  // a full sheet — and BreathingModal PLAYS AUDIO, which an open mic would
  // record, transcribe and send as if the person had said it.
  //
  // Only suspends the hands-free loop. A recording somebody started by tapping
  // the mic is left alone: silently discarding words they deliberately spoke
  // would be worse than the problem being fixed.
  const chatObscured = showThreadPanel || showHeaderMenu || breathingVisible || unsentLetterVisible;
  const chatObscuredRef = useRef(false);
  useEffect(() => {
    const wasObscured = chatObscuredRef.current;
    chatObscuredRef.current = chatObscured;
    if (!handsfreeRef.current) return;
    if (chatObscured && !wasObscured) {
      if (voiceStateRef.current === "recording") {
        void voiceInputRef.current.cancelRecording();
      } else if (voiceStateRef.current === "transcribing") {
        voiceInputRef.current.abandonTurn();
      }
    } else if (!chatObscured && wasObscured) {
      // Uncovered again — pick the conversation back up.
      void startHandsfreeIfIdleRef.current();
    }
  }, [chatObscured]);
  const [unsentLetterSetup, setUnsentLetterSetup] = useState<UnsentLetterSetup | null>(null);

  // NF-2 — Grief & Loss dedicated space
  const [griefMode, setGriefMode] = useState(false);

  // UX-3 — contextual unsent-letter hint (relationship keywords detected)
  const UNSENT_TRIED_KEY = "imotara.unsent_letter.tried.v1";
  const [showUnsentHint, setShowUnsentHint] = useState(false);
  const unsentHintShownRef = useRef(false);

  // UX-1 — first-chat intake arc
  const INTAKE_KEY = "imotara.intake.done.v1";
  const [intakeStep, setIntakeStep] = useState<0 | 1 | 2 | 3>(0);
  const [intakeAnswers, setIntakeAnswers] = useState<[string, string, string]>(["", "", ""]);
  const intakeInitialisedRef = useRef(false);
  useEffect(() => {
    if (intakeInitialisedRef.current) return;
    intakeInitialisedRef.current = true;
    // #97a (owner, 7 Nov 2026): the 3-step questionnaire no longer opens by
    // itself — it stood between a new person and the message box, in English
    // only. The starters below (22 languages) are the way in. Marked done so an
    // old install mid-questionnaire is not left half-way.
    AsyncStorage.getItem(INTAKE_KEY).then((v) => {
      if (!v) AsyncStorage.setItem(INTAKE_KEY, "1").catch(() => {});
    }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // P3/P5 state — effects wired after history is declared (below store destructure)
  const [companionInsight, setCompanionInsight] = useState<{
    variant: "letter" | "arc";
    title: string;
    body: string;
  } | null>(null);
  const insightCheckedRef = useRef(false);

  // Tier 3 settings loaded on mount
  const [voiceMaxDurationMs, setVoiceMaxDurationMs] = useState(60_000);
  const [voiceQuality, setVoiceQuality] = useState<"high" | "low">("high");
  const [voiceCloudTranscription, setVoiceCloudTranscription] = useState(true);
  const [apiTimeoutMs, setApiTimeoutMs] = useState(20_000);
  const [chatReactionsSet, setChatReactionsSet] = useState<"default" | "minimal" | "extended">("default");
  const [chatTypingSpeed, setChatTypingSpeed] = useState<"slow" | "normal" | "fast">("normal");
  const [contentGuardSensitivity, setContentGuardSensitivity] = useState<"strict" | "standard" | "relaxed">("standard");
  const [crisisThresholdSetting, setCrisisThresholdSetting] = useState<"sensitive" | "standard" | "conservative">("standard");
  const [ttsRate, setTtsRate] = useState(0.95);
  const [ttsPitch, setTtsPitch] = useState(1.0);
  const [voiceConfirm, setVoiceConfirm] = useState(false);
  const [voiceAutoSend, setVoiceAutoSend] = useState(false);
  // #185 voice first (owner, 28 Nov 2026): the person's saved choice ("voice" / "type" / none yet)
  // and the speaker switch. Read with the other settings below; the mode itself is derived.
  const [savedInputMode, setSavedInputMode] = useState<string | null>(null);
  const [voiceReadAloud, setVoiceReadAloud] = useState(true);
  // 🔑 Owner, 29 Nov 2026: ask "which language will you speak?" ONCE, at the first mic tap with no language.
  const [voiceLangAsked, setVoiceLangAsked] = useState<string | null>("1"); // "1" until settings load: never ask early
  const [askVoiceLang, setAskVoiceLang] = useState(false);
  const [tvLangFocus, setTvLangFocus] = useState<string | null>(null);
  const voiceReadAloudRef = useRef(true);
  useEffect(() => { voiceReadAloudRef.current = voiceReadAloud; }, [voiceReadAloud]);
  const [relationshipBackdrop, setRelationshipBackdrop] = useState(false);

  // ONE list of the settings this screen obeys, re-read every time the screen
  // is looked at.
  //
  // This used to be FOUR separate mount-only effects — voice/chat settings,
  // three feature flags, the timestamp toggle, and nine capsule-visibility
  // flags — with a second, much shorter list re-read on focus. Everything not
  // on that short list silently did nothing when changed in Settings until the
  // screen happened to remount: changing typing speed, re-enabling a capsule
  // you had dismissed, turning timestamps off. It bit twice before anyone
  // noticed the shape of it, the second time as a correct-looking guard for
  // "Online transcription" that never fired on device, because the new value
  // never reached the screen.
  //
  // Two hand-maintained lists drift. One list cannot. Keep it that way: a
  // setting read anywhere else in this file is the same bug again, and
  // chatSettingsRefresh.test.ts fails if one appears.
  //
  // Cheap enough to run on every focus: ONE multiGet (a single native round
  // trip, not 29), and React bails out of re-rendering when a primitive
  // setState is handed the value it already had — so the steady state, where
  // nothing changed while the person was away, costs one storage read and no
  // renders at all.
  const loadChatSettings = useCallback(async () => {
    try {
      const pairs = await AsyncStorage.multiGet([
        "imotara.voice.maxDuration.v1",
        "imotara.voice.quality.v1",
        "imotara.voice.cloudTranscription.v1",
        "imotara.api.timeout.v1",
        "imotara.status.pollInterval.v1",
        "imotara.haptic.intensity.v1",
        "imotara.reactions.set.v1",
        "imotara.typing.speed.v1",
        "imotara.content.guard.v1",
        "imotara.crisis.threshold.v1",
        "imotara.tts.rate.v1",
        "imotara.tts.pitch.v1",
        "imotara.voice.confirmTranscription.v1",
        "imotara.voice.autoSend.v1",
        INPUT_MODE_KEY,
        VOICE_READ_ALOUD_KEY,
        VOICE_LANG_ASKED_KEY,
        "imotara.chat.relationshipBackdrop.v1",
        "imotara:handsfree.v1",
        "imotara.sentiment.chips.enabled.v1",
        "imotara.weekly.recap.enabled.v1",
        "imotara.undo.enabled.v1",
        "imotara.chat.showTimestamps.v1",
        DAILY_CHECKIN_ENABLED_KEY,
        COLLECTIVE_PULSE_ENABLED_KEY,
        TONE_REFLECTION_ENABLED_KEY,
        RETURN_GREETING_ENABLED_KEY,
        MOOD_GLIMPSE_ENABLED_KEY,
        MILESTONE_ENABLED_KEY,
        UNSENT_HINT_ENABLED_KEY,
        TRIAL_BANNER_ENABLED_KEY,
        SESSION_GREETING_KEY,
        GROW_NUDGE_KEY,
      ]);
      const stored: Record<string, string | null> = {};
      for (const [k, val] of pairs) stored[k] = val;
      const get = (k: string): string | null => stored[k] ?? null;

      const durSecs = parseInt(get("imotara.voice.maxDuration.v1") ?? "60", 10);
      if (isFinite(durSecs) && durSecs > 0) setVoiceMaxDurationMs(durSecs * 1000);
      const qual = get("imotara.voice.quality.v1");
      if (qual === "low" || qual === "high") setVoiceQuality(qual);
      setVoiceCloudTranscription(get("imotara.voice.cloudTranscription.v1") !== "0");
      const timeoutSecs = parseInt(get("imotara.api.timeout.v1") ?? "20", 10);
      if (isFinite(timeoutSecs) && timeoutSecs > 0) setApiTimeoutMs(timeoutSecs * 1000);
      const pollSecs = parseInt(get("imotara.status.pollInterval.v1") ?? "15", 10);
      // "Connectivity check interval" drives the single NetInfo probe rather
      // than a poller of its own, so the setting's promise — "lower = faster
      // detection, higher = less battery use" — stays literally true. Safe to
      // call on every focus: it no-ops when the value has not changed, and it
      // re-attaches the listener around the reconfigure.
      if (isFinite(pollSecs) && pollSecs > 0) setConnectivityCheckInterval(pollSecs * 1000);
      setHapticIntensity(get("imotara.haptic.intensity.v1"));
      const reactSet = get("imotara.reactions.set.v1");
      if (reactSet === "minimal" || reactSet === "default" || reactSet === "extended") setChatReactionsSet(reactSet);
      const typSpeed = get("imotara.typing.speed.v1");
      if (typSpeed === "slow" || typSpeed === "normal" || typSpeed === "fast") setChatTypingSpeed(typSpeed);
      const guard = get("imotara.content.guard.v1");
      if (guard === "strict" || guard === "standard" || guard === "relaxed") setContentGuardSensitivity(guard);
      const crisis = get("imotara.crisis.threshold.v1");
      if (crisis === "sensitive" || crisis === "standard" || crisis === "conservative") setCrisisThresholdSetting(crisis);
      const r = parseFloat(get("imotara.tts.rate.v1") ?? "0.95");
      const pitch = parseFloat(get("imotara.tts.pitch.v1") ?? "1.0");
      if (isFinite(r)) setTtsRate(r);
      if (isFinite(pitch)) setTtsPitch(pitch);
      setVoiceConfirm(get("imotara.voice.confirmTranscription.v1") === "1");
      setVoiceAutoSend(get("imotara.voice.autoSend.v1") === "1");
      setSavedInputMode(get(INPUT_MODE_KEY));
      setVoiceReadAloud(voiceReadAloudOn(get(VOICE_READ_ALOUD_KEY)));
      setVoiceLangAsked(get(VOICE_LANG_ASKED_KEY));
      setRelationshipBackdrop(get("imotara.chat.relationshipBackdrop.v1") === "1");

      // Feature flags. Note the defaults differ: chips and recap are ON unless
      // switched off, undo is OFF unless switched on. Preserved exactly as the
      // three effects these replaced had them.
      setSentimentChipsEnabled(get("imotara.sentiment.chips.enabled.v1") !== "0");
      setWeeklyRecapSettingEnabled(get("imotara.weekly.recap.enabled.v1") !== "0");
      setUndoSettingEnabled(get("imotara.undo.enabled.v1") === "1");
      const ts = get("imotara.chat.showTimestamps.v1");
      setShowMsgTimestamps(ts === null ? true : ts === "1");

      // Capsule visibility — written "0" by "Dismiss forever", turned back on
      // from Settings. Re-reading here is what makes turning one back on take
      // effect without restarting the app.
      setDailyCheckinEnabled(get(DAILY_CHECKIN_ENABLED_KEY) !== "0");
      setCollectivePulseEnabled(get(COLLECTIVE_PULSE_ENABLED_KEY) !== "0");
      setToneReflectionEnabled(get(TONE_REFLECTION_ENABLED_KEY) !== "0");
      setReturnGreetingEnabled(get(RETURN_GREETING_ENABLED_KEY) !== "0");
      setMoodGlimpseEnabled(get(MOOD_GLIMPSE_ENABLED_KEY) !== "0");
      setMilestoneEnabled(get(MILESTONE_ENABLED_KEY) !== "0");
      setUnsentHintEnabled(get(UNSENT_HINT_ENABLED_KEY) !== "0");
      setTrialBannerEnabled(get(TRIAL_BANNER_ENABLED_KEY) !== "0");
      setSessionGreetingEnabled(get(SESSION_GREETING_KEY) !== "0");
      // Read symmetrically. The effect this replaced only ever set it TRUE
      // ("if (v === "1")"), so switching the Settings toggle back off could
      // never bring the nudge back.
      setGrowNudgeDismissed(get(GROW_NUDGE_KEY) === "1");

      const handsfreeOn = get("imotara:handsfree.v1") === "1";
      setHandsfree(handsfreeOn);
      handsfreeRef.current = handsfreeOn;
      // Safe to call unconditionally: startHandsfreeIfIdle refuses when this
      // screen is not the one being looked at.
      if (handsfreeOn) void startHandsfreeIfIdleRef.current();
    } catch { /* non-fatal — the defaults already in state stand */ }
  }, []); // intentional [] — setters are stable, refs carry the rest


  // Hands-free mode
  const [handsfree, setHandsfree] = useState(false);
  const handsfreeRef = React.useRef(false);
  // Option A (13 Dec 2026): the reply being spoken while it streams — abandoned on undo / failure / throw.
  const liveSpeechRef = React.useRef<StreamingSpeech | null>(null);
  const liveSettleRef = React.useRef<(() => void) | null>(null);
  // Whether this screen is the one on screen. The mic must never open, or stay
  // open, for a screen nobody is looking at — and "mounted" is not the same
  // thing: a screen you navigated away from is still mounted.
  const isFocusedRef = React.useRef(false);
  useFocusEffect(React.useCallback(() => {
    isFocusedRef.current = true;
    // #334: a first line handed over from Your stars ("Talk about this with Imotara") — into the box, not sent.
    const handed = takePendingChatDraft();
    if (handed) setInput(handed);
    // Every chat setting, from the one list — see loadChatSettings above.
    // Anything read only on mount silently ignores a change made in Settings
    // until this screen happens to remount, which is how the mic once kept
    // recording after "Online transcription" was switched off.
    void loadChatSettings();

    // Close the mic when leaving Chat.
    //
    // Found on a simulator, 2026-09-07: hands-free kept recording after
    // navigating to Settings, then transcribed and SENT a message from a
    // screen the person had already left. The leak predates auto-start —
    // reopenMicIfHandsfree fires from speakMessage's onDone, which can land
    // after a navigation — but auto-start made it happen every time.
    //
    // Recording is for the screen you are looking at. Cancel rather than stop,
    // so the audio is discarded instead of transcribed and sent.
    return () => {
      isFocusedRef.current = false;
      // Cancel a recording still running, AND abandon one that already reached
      // the transcription upload — otherwise it lands after the navigation and
      // sends a message from a screen the person has left. Watched that happen
      // on a simulator, 2026-09-07.
      if (voiceStateRef.current === "recording") {
        void voiceInputRef.current.cancelRecording();
      } else {
        voiceInputRef.current.abandonTurn();
      }
    };
  }, []));

  // Voice input
  const voiceConfirmRef = React.useRef(voiceConfirm);
  React.useEffect(() => { voiceConfirmRef.current = voiceConfirm; }, [voiceConfirm]);
  const voiceAutoSendRef = React.useRef(voiceAutoSend);
  // #185: the live input mode for callbacks (onTranscript, speakReplyIfEnabled) — set below, once
  // toneContext (the chosen language) is known.
  const inputModeRef = useRef<InputMode>("type");
  // True while the first mic tap should first ask which language will be spoken (set each render below).
  const needsVoiceLangRef = useRef(false);
  // Languages already told "voice not available" by automatic reading this session (see speakReplyIfEnabled).
  const noVoiceToldRef = useRef<Set<string>>(new Set());
  React.useEffect(() => { voiceAutoSendRef.current = voiceAutoSend; }, [voiceAutoSend]);

  // voiceLangRef is set to the user's preferredLang once toneContext loads (see effect below).
  // voiceLang (state) mirrors it so useVoiceInput re-renders when the language changes —
  // ref mutations alone don't trigger re-renders, so opts.lang was always stuck at "en".
  //
  // 🔴 "auto", NOT "en". Reported 2026-10-10: spoke Bengali on a real iPhone,
  // got ENGLISH text in the composer. The default here is the second half of
  // that bug — this value is only corrected once toneContext loads, so a mic
  // press before then told Whisper the audio was English. See the effect
  // below for the first half.
  const voiceLangRef = React.useRef("auto");
  const [voiceLang, setVoiceLang] = useState("auto");

  // Forward refs. The focus effect and handleNoSpeech are declared above the
  // callbacks they need, and both use [] deps, so they reach them through
  // these rather than closing over a stale copy.
  const startHandsfreeIfIdleRef = useRef<() => void>(() => {});
  const reopenMicIfHandsfreeRef = useRef<() => void>(() => {});

  // Stable ref so the onTranscript callback can always call the latest handleSend.
  // Without this, the auto-stop timer (set in startRecording's setInterval) holds the
  // handleSend closure from the moment recording started — stale isTyping state —
  // which could bypass the double-send guard on timer-triggered stops.
  const handleSendRef = useRef<(overrideText?: string) => void>(() => {});
  // #229 (owner, 5 Dec 2026): set by the mic / hands-free paths just before they send, read
  // once by handleSend ⇒ the server keeps the first replies of a SPOKEN conversation short.
  const pendingSpokenRef = useRef(false);
  const spokenStateRef = useRef<SpokenState | null>(null);
  useEffect(() => { handleSendRef.current = handleSend; }); // no dep array — every render

  // Stable callback ([] deps) so stopRecording's useCallback doesn't re-create on
  // every timer tick (setDurationMs fires every 500 ms → re-render).
  const onTranscript = useCallback((text: string) => {
      emptyTurnsRef.current = 0; // a turn produced words — start the count over
      // #334 (owner 26 Dec 2026, same as the website): in a SPOKEN conversation (hands-free, or voice mode where
      // speaking is sending) saying "stop" / "that's all for today" / "থামো" … — the WHOLE short sentence, clear
      // stop words only ("chat" list: never "I'm done"/"enough", which can mean despair and must get a reply)
      // ends it: nothing is sent (no cost), any voice stops, the mic is not reopened, a one-line goodbye.
      // Hands-free stays switched on (paused): the next mic tap carries on. ⇒ lib/voiceStop.ts
      if ((handsfreeRef.current || inputModeRef.current === "voice") && isStopPhrase(text, "chat")) {
        stopSpeaking();
        setSpeakingMessageId(null);
        setPreparingSpeechId(null);
        if (handsfreeRef.current) setHandsfreeNeedsTap(true);
        toastRef.current?.show(voiceStopStrings(voiceUiLangRef.current).bye, "info");
        return;
      }
      if (handsfreeRef.current) {
        setTimeout(() => { pendingSpokenRef.current = true; handleSendRef.current(text); }, 80);
        return;
      }
      // Returns what the composer now holds, so a caller that also sends can
      // send exactly that — draft included — rather than just the new words.
      const insertText = (): string => {
        const newText = latestInputRef.current
          ? `${latestInputRef.current} ${text}`
          : text;
        latestInputRef.current = newText;
        setInput(newText);
        return newText;
      };
      // Auto-send puts the words in the composer FIRST, then sends them.
      //
      // It used to call handleSend directly and never touch the composer. That
      // looked equivalent and was not, because handleSend has early returns
      // that fire BEFORE it clears the input — a message over the character
      // limit, and, far more commonly, `isTyping || isSendingRef.current`
      // while the previous reply is still arriving. On that path the
      // transcription went nowhere at all: not sent, and not in the box
      // either. The person spoke and the app silently dropped it.
      //
      // Writing it to the composer first means the normal case is unchanged
      // (handleSend clears the input as it sends) while the busy case leaves
      // the words visible and re-sendable instead of losing them. It also
      // matches what the owner asked for on 2026-09-13: speech becomes text
      // in the box, and that text is submitted automatically.
      //
      // ⚠️ NOT applied to the hands-free path above. There, text left in the
      // composer is not harmless: startHandsfreeIfIdle refuses to reopen the
      // mic while `latestInputRef.current` is non-empty ("a half-typed message
      // is waiting"), so a failed send would stall the loop permanently.
      // Hands-free keeps its fire-and-forget send.
      const deliver = () => {
        // #185: in voice mode, speaking IS sending — the same path as Auto-send.
        if (voiceAutoSendRef.current || inputModeRef.current === "voice") {
          // Send what the composer HOLDS, not just the new words. insertText
          // appends to an existing draft, and handleSend clears the composer
          // as it sends — so sending `text` alone would discard whatever the
          // person had already typed, without ever showing that it was lost.
          const toSend = insertText();
          setTimeout(() => { pendingSpokenRef.current = true; handleSendRef.current(toSend); }, 80);
        } else {
          insertText();
        }
      };
      if (voiceConfirmRef.current) {
        appAlert(
          "Use this transcription?",
          text,
          [
            { text: "Discard", style: "destructive" },
            { text: "Use", onPress: deliver },
          ],
        );
      } else {
        deliver();
      }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentional [] — all mutable values accessed via refs

  // Hands-free turns that produced no words. Without this the hook raises a
  // blocking "Couldn't transcribe" alert, which ends the conversation until
  // someone taps the mic — the exact dead end hands-free exists to avoid.
  //
  // Reopening instead is only safe with a cap: a muted or broken mic would
  // otherwise record silence forever, and a loop nobody asked for is worse
  // than an alert. Three strikes, then stop and say so. Reset on any success.
  // True when hands-free is on but deliberately NOT listening, because the
  // person just came back to the app. Drives the "paused" banner; cleared the
  // moment a recording actually starts.
  const [handsfreeNeedsTap, setHandsfreeNeedsTap] = useState(false);
  const emptyTurnsRef = useRef(0);
  const MAX_EMPTY_HANDSFREE_TURNS = 3;
  const handleNoSpeech = useCallback((info: { userInitiated: boolean }) => {
    if (!handsfreeRef.current) return false; // not hands-free — keep the alert
    // Reported on a real iPhone 2026-09-16: "once i press the stop recording
    // button, it is again resuming recording". A deliberate stop used to be
    // indistinguishable from a turn that merely ran out of speech, so this
    // reopened the mic 400ms later and the button could never win. Stopping is
    // the one instruction hands-free must obey — the next tap starts it again.
    if (info.userInitiated) {
      emptyTurnsRef.current = 0; // the next turn they ask for starts fresh
      return true; // handled — no alert, and emphatically no reopen
    }
    emptyTurnsRef.current += 1;
    if (emptyTurnsRef.current >= MAX_EMPTY_HANDSFREE_TURNS) {
      emptyTurnsRef.current = 0;
      toastRef.current?.show("Didn't catch that. Tap the mic when you're ready.", "info");
      return true; // handled — suppress the alert, but do not reopen
    }
    setTimeout(() => reopenMicIfHandsfreeRef.current(), 400);
    return true;
  }, []); // intentional [] — mutable values via refs

  // TV only (#290): Talk pressed but the mic gave pure digital silence — a remote without a
  // mic and nothing plugged in. Say why, in their language (voiceUiLang is declared further
  // down, so it is read through a ref). Phones never trigger this (no deadMicMs there).
  const voiceUiLangRef = useRef<string>("en");
  const handleDeadMic = useCallback(() => {
    toastRef.current?.show(tvNoMic(voiceUiLangRef.current), "info");
  }, []);

  // toneContext is declared further down, so useVoiceInput cannot read the
  // companion's name from it directly; this state is filled once it exists.
  const [voiceCompanionName, setVoiceCompanionName] = useState<string | undefined>(undefined);
  const voiceInput = useDeviceVoiceInput(
    onTranscript,
    process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL,
    {
      maxDurationMs: voiceMaxDurationMs, quality: voiceQuality, cloudTranscription: voiceCloudTranscription,
      lang: voiceLang, accessToken: guestAccessToken,
      // Only hands-free auto-ends a turn on silence — manual recording keeps
      // tap-to-stop-only behavior (see useVoiceInput.ts's doc comment).
      autoStopOnSilence: handsfree,
      onNoSpeech: handleNoSpeech,
      onDeadMic: handleDeadMic,
      companionName: voiceCompanionName,
    },
  );

  // voiceStateRef keeps the live recording state accessible from callbacks that
  // must not re-create on every render (onBackground, handleMicPress).
  const voiceStateRef = useRef(voiceInput.state);
  useEffect(() => { voiceStateRef.current = voiceInput.state; });
  // Any recording starting means the pause is over, however it started —
  // the mic button, the post-reply reopen, or coming back to the Chat tab.
  useEffect(() => {
    if (voiceInput.state === "recording") setHandsfreeNeedsTap(false);
  }, [voiceInput.state]);

  // voiceInputRef keeps the latest startRecording/stopRecording functions so
  // handleMicPress (deps:[]) always calls the version created after AsyncStorage
  // has loaded voiceMaxDurationMs and voiceQuality. Without this, the first-render
  // functions (built with default 60s/high) are used even when the user saved
  // different preferences — the settings would be silently ignored.
  const voiceInputRef = useRef(voiceInput);
  useEffect(() => { voiceInputRef.current = voiceInput; });

  // Stable handler (deps []) — all mutable values accessed via refs.
  // This prevents ChatInputBar re-rendering every 500ms during recording
  // (setDurationMs ticks would otherwise produce a new onMicPress each render).
  const handleMicPress = useCallback(async () => {
    if (voiceStateRef.current === "idle") {
      warmGuestTokenRef.current(); // (27 Nov 2026) guest identity on first use — ready before the transcript is sent
      // First mic tap with no language chosen: ask once which language will be spoken (owner, 29 Nov 2026).
      if (needsVoiceLangRef.current) { setAskVoiceLang(true); return; }
      // Stop any active TTS before recording — on Android, TTS audio bleeds
      // into the mic if it's still playing when recording begins.
      stopSpeaking();
      setSpeakingMessageId(null);
      await voiceInputRef.current.startRecording();
    } else if (voiceStateRef.current === "recording") {
      await voiceInputRef.current.stopRecording({ userInitiated: true });
    }
  }, []); // intentional [] — state via voiceStateRef; functions via voiceInputRef

  // Reopens the mic once a hands-free reply finishes speaking — pass as (part
  // of) speakMessage's onDone. Without this, hands-free mode spoke each reply
  // and then just sat idle waiting for a manual mic tap: the loop only ever
  // auto-advanced mic → reply, never reply → mic, contradicting the shipped
  // copy in featureTips.ts/settingsCatalog.ts that describes it as fully
  // hands-free. Mirrors handleMicPress's own idle-check exactly.
  const reopenMicIfHandsfree = useCallback(() => {
    if (!handsfreeRef.current) return;
    if (!mountedRef.current) return;
    // Mounted is not enough. This fires from speakMessage's onDone, which can
    // land seconds later — by then the person may have navigated away, and
    // reopening would put a live mic on a screen they are not looking at.
    if (!isFocusedRef.current) return;
    if (chatObscuredRef.current) return; // a sheet or the breathing exercise is over the chat
    if (voiceStateRef.current !== "idle") return;
    void voiceInputRef.current.startRecording();
  }, []); // intentional [] — all mutable values via refs, same pattern as handleMicPress

  // Opens the mic when nobody tapped anything — on entering Chat with hands-free
  // on, and on returning from the background. Until now hands-free still needed
  // one manual tap to begin, which made the shipped copy ("Automatically start
  // voice input", settingsCatalog.ts) untrue and left exactly the friction the
  // feedback complained about.
  //
  // Opening a microphone unprompted deserves care, so this refuses in five cases:
  const startHandsfreeIfIdle = useCallback(async () => {
    if (!handsfreeRef.current) return;          // not opted in
    if (!mountedRef.current) return;
    if (!isFocusedRef.current) return;           // not the screen being looked at
    if (chatObscuredRef.current) return;         // covered by a sheet or modal
    if (voiceStateRef.current !== "idle") return; // already recording/transcribing
    if (isTypingRef.current || isSendingRef.current) return; // a reply is on its way
    if (latestInputRef.current.trim()) return;    // a half-typed message is waiting
    // A reply is still being read aloud. handleMicPress stops TTS before it
    // records, for a reason worth repeating: on Android the speaker bleeds
    // into the microphone. This path fires on focus and on returning from the
    // background, with nobody having tapped anything, so it must not open a
    // mic into the app's own voice — and it must not cut the reply off either.
    // Waiting is right: onDone reopens the mic the moment speech ends.
    if (currentSpeakingId()) return;
    // Never raise the OS permission dialog from something the user did not tap.
    // startRecording() would call requestPermissionsAsync(); asking for the mic
    // the instant someone opens a chat screen is startling and easy to deny by
    // reflex. If it has not been granted yet, wait for a deliberate mic tap.
    if (!(await voiceInputRef.current.hasPermission())) return;
    // Re-check everything that could have changed while awaiting.
    if (!mountedRef.current) return;
    if (!isFocusedRef.current) return;
    if (chatObscuredRef.current) return;
    if (voiceStateRef.current !== "idle") return;
    // Re-checked after the await like everything else here: speech can start
    // while the permission promise is in flight.
    if (currentSpeakingId()) return;
    void voiceInputRef.current.startRecording();
  }, []); // intentional [] — all mutable values via refs, same pattern as handleMicPress

  useEffect(() => {
    startHandsfreeIfIdleRef.current = startHandsfreeIfIdle;
    reopenMicIfHandsfreeRef.current = reopenMicIfHandsfree;
  }, [startHandsfreeIfIdle, reopenMicIfHandsfree]);

  // Message reactions — messageId → emoji (persisted to AsyncStorage)
  const REACTIONS_KEY = "imotara.reactions.v1";
  const [reactions, setReactions] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    // #94 "keep, but hide": reload when the person changes (sign-in / sign-out), so one
    // person's reactions are never shown to — or saved back for — the next.
    const load = () => {
      AsyncStorage.getItem(REACTIONS_KEY).then((raw) => {
        if (!raw) { setReactions(new Map()); return; }
        try {
          const obj = JSON.parse(raw) as Record<string, string>;
          setReactions(new Map(Object.entries(obj)));
        } catch {}
      }).catch(() => {});
    };
    load();
    return onPersonalDataChanged(load);
  }, []);

  const pendingConsentSendRef = useRef<string | null>(null);

  // First-time onboarding hint — shown until the user sends their first ever message
  const FIRST_MSG_SEEN_KEY = "imotara.onboarding.firstMsgSeen.v1";
  const [showFirstTimeTip, setShowFirstTimeTip] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(FIRST_MSG_SEEN_KEY).then((val) => {
      if (!val) setShowFirstTimeTip(true);
    }).catch(() => { });
  }, []);

  // EN-3 — Daily micro check-in (once per day on chat open)
  const DAILY_CHECKIN_KEY = "imotara.dailycheckin.lastDate.v1";
  const [showDailyCheckin, setShowDailyCheckin] = useState(false);
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    AsyncStorage.getItem(DAILY_CHECKIN_KEY).then((stored) => {
      if (stored !== today) setShowDailyCheckin(true);
    }).catch(() => {});
  }, []);

  // Weekly mood recap banner — state only; effect wired after history is declared below
  const [weeklyRecap, setWeeklyRecap] = useState<string | null>(null);
  const [weeklyRecapDismissed, setWeeklyRecapDismissed] = useState(false);

  // P1 state — effect wired after history is declared (below store destructure)
  const [activeOpenLoop, setActiveOpenLoop] = useState<OpenLoop | null>(null);
  const [milestoneLoop, setMilestoneLoop] = useState<{ themeName: string } | null>(null);

  // Grow nudge — shown when user has ≥3 messages and hasn't permanently dismissed
  const GROW_NUDGE_KEY = "imotara.grow.nudge.perm.v1";
  const [growNudgeDismissed, setGrowNudgeDismissed] = useState(false);
  // (loaded by loadChatSettings, with every other setting.)
  function handleGrowNudgeDismiss() {
    setGrowNudgeDismissed(true);
    AsyncStorage.setItem(GROW_NUDGE_KEY, "1").catch(() => {});
  }

  // Settings-controlled feature flags
  const [sentimentChipsEnabled, setSentimentChipsEnabled] = useState(true);
  const [sentimentChipsDismissedSession, setSentimentChipsDismissedSession] = useState(false);
  const [weeklyRecapSettingEnabled, setWeeklyRecapSettingEnabled] = useState(true);
  const [undoSettingEnabled, setUndoSettingEnabled] = useState(true);
  const [moodGlimpseDismissedSession, setMoodGlimpseDismissedSession] = useState(false);
  // (loaded by loadChatSettings, with every other setting.)

  // Permanent capsule visibility flags — written "0" by "Dismiss forever", re-enabled from Settings
  const DAILY_CHECKIN_ENABLED_KEY = "imotara.daily.checkin.show.v1";
  const [dailyCheckinEnabled, setDailyCheckinEnabled] = useState(true);
  const COLLECTIVE_PULSE_ENABLED_KEY = "imotara.collective.pulse.show.v1";
  const [collectivePulseEnabled, setCollectivePulseEnabled] = useState(true);
  const TONE_REFLECTION_ENABLED_KEY = "imotara.tone.reflection.show.v1";
  const [toneReflectionEnabled, setToneReflectionEnabled] = useState(true);
  const RETURN_GREETING_ENABLED_KEY = "imotara.return.greeting.show.v1";
  const [returnGreetingEnabled, setReturnGreetingEnabled] = useState(true);
  const MOOD_GLIMPSE_ENABLED_KEY = "imotara.mood.glimpse.show.v1";
  const [moodGlimpseEnabled, setMoodGlimpseEnabled] = useState(true);
  const MILESTONE_ENABLED_KEY = "imotara.milestone.show.v1";
  const [milestoneEnabled, setMilestoneEnabled] = useState(true);
  const UNSENT_HINT_ENABLED_KEY = "imotara.unsent.hint.show.v1";
  const [unsentHintEnabled, setUnsentHintEnabled] = useState(true);
  const TRIAL_BANNER_ENABLED_KEY = "imotara.trial.banner.show.v1";
  const [trialBannerEnabled, setTrialBannerEnabled] = useState(true);
  const SESSION_GREETING_KEY = "imotara.session.greeting.show.v1";
  const [sessionGreetingEnabled, setSessionGreetingEnabled] = useState(true);
  const [sessionGreeting, setSessionGreeting] = useState<string | null>(null);
  // (loaded by loadChatSettings, with every other setting.)

  // NF-5: Anonymous Collective Pulse
  const [collectivePulse, setCollectivePulse] = useState<{ heavyPercent: number } | null>(null);
  const [pulseDismissed, setPulseDismissed] = useState(false);
  useEffect(() => {
    const apiBase = (process.env.EXPO_PUBLIC_IMOTARA_API_BASE_URL ?? "").replace(/\/$/, "");
    if (!apiBase) return;
    fetchWithTimeout(`${apiBase}/api/pulse`, {}, 10_000)
      .then((r) => r.json())
      .then((data) => {
        if (data.available && data.heavyPercent >= 15) {
          setCollectivePulse({ heavyPercent: data.heavyPercent });
          savePendingInsight("collectivePulse", { heavyPercent: data.heavyPercent }).catch(() => {});
        }
      })
      .catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const openLoopCheckedRef = useRef(false);
  const greetingCheckedForRef = useRef<string | null>(null);

  // Feature discovery cards — one per session, after 3+ user messages
  const navigation = useNavigation<any>();

  // Long-press helper: show "Turn off / Go to Settings / Cancel" alert for any capsule
  function showCapsuleMenu(
    label: string,
    onDismissForever?: () => void,
    onDismiss?: () => void,
  ) {
    const buttons: { text: string; style?: "cancel" | "destructive" | "default"; onPress?: () => void }[] = [];
    if (onDismissForever) {
      buttons.push({ text: capsuleUi.hideForever, style: "destructive", onPress: onDismissForever });
    }
    if (onDismiss) {
      buttons.push({ text: capsuleUi.hideForNow, onPress: onDismiss });
    }
    buttons.push({ text: capsuleUi.cancel, style: "cancel" });
    // Never twice from one gesture (a hold on the capsule + the ⋮ under the finger).
    const now = Date.now();
    if (now - lastCapsuleMenuAtRef.current < 800) return;
    lastCapsuleMenuAtRef.current = now;
    // Owner 18 Dec 2026 (G): in the person's language — the English capsule name is no longer the title.
    void label;
    appAlert(capsuleUi.menuAsk, undefined, buttons);
  }

  // 🔑 Owner, 29 Nov 2026: a LONG-PRESS anywhere on a capsule opens the same menu as its ⋮.
  // Raw touch events on the capsule's own View, so its buttons keep working: a hold of 450 ms opens the
  // menu; moving the finger (a scroll) or lifting it earlier cancels. Buttons inside a capsule get
  // onLongPress={swallowHold} (400 ms) so a hold on them opens the menu INSTEAD of pressing them.
  const lastCapsuleMenuAtRef = useRef(0);
  const capsuleHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const capsuleHoldStartRef = useRef<{ x: number; y: number } | null>(null);
  const cancelCapsuleHold = () => {
    if (capsuleHoldTimerRef.current) clearTimeout(capsuleHoldTimerRef.current);
    capsuleHoldTimerRef.current = null;
    capsuleHoldStartRef.current = null;
  };
  const holdToOpen = (open: () => void) => ({
    onTouchStart: (e: { nativeEvent: { pageX: number; pageY: number } }) => {
      cancelCapsuleHold();
      capsuleHoldStartRef.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      capsuleHoldTimerRef.current = setTimeout(() => {
        capsuleHoldTimerRef.current = null;
        haptic.tap();
        open();
      }, 450);
    },
    onTouchMove: (e: { nativeEvent: { pageX: number; pageY: number } }) => {
      const st = capsuleHoldStartRef.current;
      if (st && (Math.abs(e.nativeEvent.pageX - st.x) > 10 || Math.abs(e.nativeEvent.pageY - st.y) > 10)) cancelCapsuleHold();
    },
    onTouchEnd: cancelCapsuleHold,
    onTouchCancel: cancelCapsuleHold,
  });
  const swallowHold = () => { /* the capsule's own hold opens the menu */ };

  const [discoveryCard, setDiscoveryCard] = useState<DiscoveryCardId | null>(null);
  // L-2: post-session tone reflection card
  const [sessionToneCardDismissed, setSessionToneCardDismissed] = useState(false);
  const discoveryShownThisSession = useRef(false);
  useEffect(() => {
    const userCount = messages.filter((m) => m.from === "user").length;
    if (userCount < 3 || discoveryShownThisSession.current || discoveryCard) return;
    AsyncStorage.getItem(DISCOVERY_CARDS_ENABLED_KEY).then((enabledRaw) => {
      if (enabledRaw === "0") return;
      AsyncStorage.getItem(DISCOVERY_CARDS_KEY).then((raw) => {
        const dismissed: DiscoveryCardId[] = raw ? JSON.parse(raw) : [];
        const next = getNextCard(dismissed);
        if (next) {
          setDiscoveryCard(next);
          discoveryShownThisSession.current = true;
        }
      }).catch(() => { });
    }).catch(() => { });
  }, [messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function dismissDiscoveryCard() {
    if (!discoveryCard) return;
    const id = discoveryCard;
    setDiscoveryCard(null);
    AsyncStorage.getItem(DISCOVERY_CARDS_KEY).then((raw) => {
      const dismissed: DiscoveryCardId[] = raw ? JSON.parse(raw) : [];
      if (!dismissed.includes(id)) {
        AsyncStorage.setItem(DISCOVERY_CARDS_KEY, JSON.stringify([...dismissed, id])).catch(() => { });
      }
    }).catch(() => { });
  }

  function handleDiscoveryAction() {
    dismissDiscoveryCard();
    if (discoveryCard === "trends") navigation.navigate("Trends");
    else if (discoveryCard === "companion") navigation.navigate("Settings");
    else if (discoveryCard === "unsent_letter") setUnsentLetterVisible(true);
    // "offline" card just dismisses
  }

  // EN-3 — complete the daily check-in ritual
  function handleDailyCheckin(label: string) {
    const today = new Date().toISOString().slice(0, 10);
    AsyncStorage.setItem(DAILY_CHECKIN_KEY, today).catch(() => {});
    setShowDailyCheckin(false);
    const text = `Feeling ${label.toLowerCase()} today.`;
    latestInputRef.current = text;
    setInput(text);
    setTimeout(() => handleSend(text), 80);
  }

  // Return greeting — shown after >24h absence
  const [showReturnGreeting, setShowReturnGreeting] = useState(false);
  useEffect(() => {
    const LAST_SEEN_KEY = "imotara.chat.lastSeen.v1";
    const now = Date.now();
    AsyncStorage.getItem(LAST_SEEN_KEY).then((val) => {
      const last = val ? parseInt(val, 10) : 0;
      if (last > 0 && now - last > 24 * 60 * 60 * 1000) {
        setShowReturnGreeting(true);
        setTimeout(() => setShowReturnGreeting(false), 8000);
      }
      AsyncStorage.setItem(LAST_SEEN_KEY, String(now));
    }).catch(() => { });
  }, []);

  // #196 ①: a ❤️ on the newest reply may bring the "Share Imotara" line (rules in offerShareOnHeartRef).
  const offerShareOnHeartRef = useRef<(messageId: string) => void>(() => {});
  const addReaction = useCallback((messageId: string, emoji: string) => {
    // Batch both state updates in a single React render to prevent UI jitter on Android.
    React.startTransition(() => {
      setReactions((prev) => {
        const next = new Map(prev);
        if (next.get(messageId) === emoji) next.delete(messageId);
        else {
          next.set(messageId, emoji);
          if (emoji === "heart") setTimeout(() => offerShareOnHeartRef.current(messageId), 0);
        }
        AsyncStorage.setItem(REACTIONS_KEY, JSON.stringify(Object.fromEntries(next))).catch(() => {});
        return next;
      });
      setActionMessage(null);
    });
  }, []);


  // ✅ Read store once, but allow optional newer helpers safely (no behavior loss)
  const store = useHistoryStore() as any;
  const {
    addToHistory,
    history,
    activeHistory,
    activeThreadId,
    threads,
    startNewThread,
    setActiveThreadId,
    renameThread,
    deleteThread,
    clearHistory,
    deleteFromHistory,
    isSyncing,
    pushHistoryToRemote,
    runSync,
    syncNow,
    pauseAutoSync,
    resumeAutoSync,
    licenseTier,
    displayLicenseTier,
    setLicenseTier,
  } = store;

  const {
    emotionInsightsEnabled,
    setEmotionInsightsEnabled,
    companionPanelEnabled,
    planPanelEnabled,
    lastSyncAt,
    lastSyncStatus,
    analysisMode,
    toneContext,
    setToneContext,
    cloudSyncAllowed,
    licenseExpiresAt,

    // ✅ Cross-device chat link key (optional)
    chatLinkKey,

    // ✅ Web parity: stable user scope → sent as threadId + userId to /api/respond
    localUserScopeId,

    refreshLicense,

    showSyncBadge,
    companionReactionsEnabled,
    orgId,
    orgName,
    orgRole,
    orgBillingType,
    billingIssue,
    // #17 (26 Nov 2026): replies may name Imotara Connect only when this is on
    showConnect,
  } = useSettings();

  // #196 "Share Imotara" (owner, 1 Dec 2026) — same words and rules as the website ⇒ lib/growth/shareImotara.
  // ⛔ crisis anywhere in the conversation · first day · beside another card · hands-free · once per 30 days.
  const isCardMessage = (m: ChatMessage) => Boolean(m.isCheckInInvite || m.isExitQuestion || m.isFeelingHint || m.isShareLine || m.isQuotaNotice);
  async function shareLineFor(msgs: ChatMessage[], lastUserText: string): Promise<ChatMessage | null> {
    if (handsfreeRef.current || msgs.some((m) => m.isShareLine)) return null;
    const userTexts = msgs.filter((m) => m.from === "user").map((m) => m.text ?? "");
    const offer = shouldOfferShare({
      lastShownDay: await AsyncStorage.getItem(SHARE_LINE_KEY),
      firstDay: await firstVisitDay(),
      today: localDay(Date.now()),
      crisisInThread: [...userTexts, lastUserText].some((t) => detectMobileCrisisTier(t) > 0),
      otherCardShowing: msgs.some((m) => m.isCheckInInvite || m.isExitQuestion || m.isFeelingHint),
    });
    if (!offer) return null;
    await AsyncStorage.setItem(SHARE_LINE_KEY, localDay(Date.now()));
    void tallyFunnel("share_shown");
    const pref = toneContext?.user?.preferredLang;
    return { id: `share-line-${Date.now()}`, from: "bot", text: "", timestamp: Date.now(), isShareLine: true, shareLang: pref && pref !== "auto" ? pref : detectLangFromScript(lastUserText) };
  }
  offerShareOnHeartRef.current = (messageId: string) => {
    void (async () => {
      try {
        const real = messages.filter((m) => !isCardMessage(m));
        const last = real[real.length - 1];
        if (!last || last.id !== messageId || last.from !== "bot") return;
        const lastUser = [...real].reverse().find((m) => m.from === "user")?.text ?? "";
        const line = await shareLineFor(messages, lastUser);
        if (line) setMessages((prev) => [...prev, { ...line, timestamp: (last.timestamp ?? Date.now()) + 2 }]);
      } catch { /* never in the way of the conversation */ }
    })();
  };

  // #185 voice first — same rule as the website (lib/voiceFirst.ts): a saved choice wins; otherwise
  // voice where it can work. On a phone the mic works only with "Online transcription" on.
  const inputMode: InputMode = initialInputMode({
    saved: savedInputMode,
    speechSupported: voiceCloudTranscription,
    lang: toneContext?.user?.preferredLang ?? null,
  });
  inputModeRef.current = inputMode;
  needsVoiceLangRef.current = needsVoiceLangChoice(toneContext?.user?.preferredLang, voiceLangAsked);
  // The answer becomes the person's language — the speech hint, the replies and the voice. null = "Mixed / not
  // sure" (keeps Auto). Either way never asked again; the recording then starts as if the mic was tapped.
  const pickVoiceLang = (code: string | null) => {
    if (code) {
      setToneContext({ ...(toneContext || {}), user: { ...(toneContext?.user || {}), preferredLang: code as any } });
    }
    needsVoiceLangRef.current = false;
    setVoiceLangAsked("1");
    void AsyncStorage.setItem(VOICE_LANG_ASKED_KEY, "1").catch(() => {});
    setAskVoiceLang(false);
    setTimeout(() => { void handleMicPress(); }, 150);
  };
  const voiceUiLang = welcomeLang(toneContext?.user?.preferredLang);
  voiceUiLangRef.current = voiceUiLang;
  const voiceUi = getVoiceFirstStrings(voiceUiLang);
  // #290 TV (owner 20 Dec): ~2 min with nothing happening ⇒ fresh screen for the next person; the chat
  // stays in History (same as "+ New"). Never while talking / typing / waiting / speaking. TV only.
  // #290 Mode C (owner 20 Dec): the voice-first TV screen, chosen in Settings. "◀ whole chat" shows screen B
  // for a while; idle-clear and "Voice-first screen ▶" bring C back. TV only — phones never see any of it.
  const tvScreenMode = useTvScreenMode();
  const [tvWholeChat, setTvWholeChat] = useState(false);
  const chatIsFocused = useIsFocused();
  useTvUrduFontReady(); // #290: redraw once the TV's Urdu font is loaded (no-op on phones)
  const tvVoiceOn = Platform.isTV && tvScreenMode === "voice" && !tvWholeChat;
  useEffect(() => {
    if (!Platform.isTV) return;
    setTvVoiceVisible(tvVoiceOn && chatIsFocused);
  }, [tvVoiceOn, chatIsFocused]);
  const tvVoiceView = useMemo(() => {
    if (!Platform.isTV || tvScreenMode !== "voice") return null;
    let u: ChatMessage | null = null;
    let b: ChatMessage | null = null;
    for (let i = messages.length - 1; i >= 0 && (!u || !b); i--) {
      const m = messages[i];
      if (!u && m.from === "user") u = m;
      if (!b && m.from === "bot" && !m.isCheckInInvite && !m.isExitQuestion && !m.isFeelingHint && !m.isShareLine) b = m;
    }
    const answered = !!b && (!u || b.timestamp >= u.timestamp);
    let crisis: TvCrisis | null = null;
    // From the person's own words — shown even before a reply comes (offline / queued / slow), never hidden by this mode.
    if (u && !(answered && b && dismissedCrisisCards.has(b.id))) {
      const tier = detectMobileCrisisTier(u.text);
      const minTier: CrisisTier = crisisThresholdSetting === "conservative" ? 2 : 1;
      if (tier > 0 && tier >= minTier) {
        const copy = getCrisisCopy(crisisCardLangFor(
          toneContext?.user?.preferredLang,
          messages.filter((m) => m.from === "user").slice(-4).map((m) => m.text),
        ));
        crisis = {
          title: tier === 2 ? copy.t2Title : copy.t1Title,
          footer: copy.t2Footer,
          resources: getCrisisResourcesForCountry(resolveCrisisCountry()),
        };
      }
    }
    // Nothing said yet ⇒ the same display-only greeting the chat screen shows (never saved, never sent).
    const greet = !u && !b ? warmWelcomeText(welcomeLang(toneContext?.user?.preferredLang), toneContext?.user?.name) : null;
    // #335 (owner 27 Dec 2026, "exactly as on the web"): the next step's offer under the reply (it is also read
    // aloud before the mic reopens, so "yes" can be said straight back) — never with a crisis line.
    const replyText = answered && b ? (crisis ? b.text : contentWithOffer(b.text, b.nextStep)) : greet;
    return { youSaid: u?.text ?? null, reply: replyText ?? null, crisis };
  }, [messages, tvScreenMode, dismissedCrisisCards, crisisThresholdSetting, toneContext?.user?.preferredLang, toneContext?.user?.name]);

  // 📺 OWNER 20 Dec 2026 (critical): automatic update on TV too — applied only while nobody is using it.
  useTvApplyUpdate({
    enabled: Platform.isTV,
    busy: voiceInput.state !== "idle" || isTyping || speakingMessageId !== null,
    activityKey: `${messages.length}|${input.length}|${voiceInput.state}|${isTyping}|${speakingMessageId ?? ""}`,
  });
  useTvIdleClear({
    enabled: Platform.isTV,
    busy: voiceInput.state !== "idle" || isTyping || speakingMessageId !== null,
    hasConversation: messages.some((m) => m.from === "user"),
    activityKey: `${messages.length}|${input.length}|${voiceInput.state}|${isTyping}|${speakingMessageId ?? ""}`,
    onClear: () => {
      setTvWholeChat(false);
      setUnsentLetterSetup(null);
      setInput("");
      startNewThread();
    },
  });
  const chooseInputMode = useCallback((m: InputMode) => {
    // Leaving voice while the mic is open: stop and transcribe — the words land in the box (type mode).
    if (m === "type" && voiceStateRef.current === "recording") void handleMicPress();
    setSavedInputMode(m);
    inputModeRef.current = m;
    void AsyncStorage.setItem(INPUT_MODE_KEY, m).catch(() => {});
    void tallyFunnel(m === "voice" ? "input_mode_voice" : "input_mode_type");
  }, [handleMicPress]);
  const toggleVoiceReadAloud = useCallback(() => {
    const v = !voiceReadAloudRef.current;
    voiceReadAloudRef.current = v;
    setVoiceReadAloud(v);
    void AsyncStorage.setItem(VOICE_READ_ALOUD_KEY, v ? "1" : "0").catch(() => {});
  }, []);

  // #105 (8 Nov 2026): report what each crisis card showed — language, tier,
  // country, line ids; ⛔ never text — with the token the reply used, so the
  // server fills in the episode chat-reply logged. Once per card.
  const reportedCrisisCardsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const minTier = crisisThresholdSetting === "conservative" ? 2 : 1;
    const due = crisisCardsToReport(messages, minTier, detectMobileCrisisTier, Date.now(), reportedCrisisCardsRef.current);
    if (due.length === 0) return;
    // The same language and country the bubble renders with.
    const lang = crisisCardLangFor(
      toneContext?.user?.preferredLang,
      messages.filter((m) => m.from === "user").slice(-4).map((m) => m.text),
    );
    const resources = getCrisisResourcesForCountry(resolveCrisisCountry());
    for (const { messageId, tier } of due) {
      reportedCrisisCardsRef.current.add(messageId);
      if (dismissedCrisisCards.has(messageId)) continue;
      const report = buildCrisisShownReport({ tier, lang, resources });
      if (report) sendCrisisShownReport(report, guestAccessToken ?? guestTokenRef.current ?? undefined);
    }
  }, [messages, crisisThresholdSetting, toneContext?.user?.preferredLang, guestAccessToken, dismissedCrisisCards]);

  // Speaks a reply when either switch asks for it, and hands the mic back
  // afterwards in hands-free.
  //
  // This lived TWICE — once on the streaming path, once on the non-streaming
  // one — as near-identical sixteen-line blocks, each re-reading the setting
  // and re-wiring the onDone callback. Two copies of one state transition is
  // how the hands-free/auto-read combinations drifted apart; the only thing
  // that actually differed between them was which emotion was passed, so that
  // is the parameter.
  //
  // Deliberately a plain function, NOT a useCallback. Both call sites sit
  // inside handleSend, which is itself rebuilt every render, so this closes
  // over exactly the values those two blocks closed over — toneContext,
  // ttsRate, ttsPitch, guestAccessToken and licenseTier as of the render that
  // sent the message. useCallback([]) would freeze the first render's values
  // and silently change the voice, the speed and the tier check; the ref
  // pattern used by reopenMicIfHandsfree is right for a callback that outlives
  // the render, and wrong here.
  //
  // Hands-free is read from its ref because it is toggled in this screen's own
  // header mid-conversation; auto-read is read from storage because it is
  // toggled on another screen entirely, so no state here would be current.
  // BOTH CALL SITES AWAIT THIS — do not change them to void.
  //
  // The awaited part is only the AsyncStorage read; speakMessage itself is not
  // awaited and returns straight away, so awaiting costs a few milliseconds and
  // buys an exact match with the two blocks this replaced:
  //
  //   - the non-streaming site sits in a try whose finally clears isSendingRef
  //     and isTyping. Firing and forgetting would clear the send lock BEFORE
  //     the reply starts being spoken, opening a window in which
  //     startHandsfreeIfIdle sees an idle screen with no speech in progress and
  //     opens the mic into the reply that is about to begin — the exact class
  //     of bug this work exists to close.
  //   - the streaming site sits inside a try/catch that turns a throw into an
  //     error toast plus a local fallback reply. void would turn the same throw
  //     into an unhandled rejection instead. Whether that catch is the right
  //     home for a TTS failure is a separate question; this refactor is not the
  //     place to change it silently.
  // ── Shared by BOTH automatic read-aloud paths (speakReplyIfEnabled and Option A's early speech) so
  //    the rule, the voice and the notices cannot drift apart (handsfreeAutoReadMatrix.test.ts).
  //    Plain functions, not useCallback: they must see THIS render's settings (see below).
  // #335: the newest reply's next step, so its offer can be read right after the reply — before the mic
  // reopens, so "yes" can be said straight back (same as the website). Only a fresh offer, never waiting
  // more than 6 s, and NEVER after anything stopped the reply's voice (owner 27 Dec: nothing speaks after Stop).
  const pendingOfferRef = useRef<{ msgId: string; at: number; promise: Promise<ChatNextStep | null> } | null>(null);
  const speakOfferThenReopen = (startedGen: number | null) => {
    const po = pendingOfferRef.current;
    pendingOfferRef.current = null;
    const stillOurs = () => startedGen !== null && speechGeneration() === startedGen && mountedRef.current;
    if (!po || Date.now() - po.at > 90_000 || !stillOurs()) { reopenMicIfHandsfree(); return; }
    void withinMs(po.promise, 6000).then((step) => {
      if (!step?.offer || !stillOurs()) { reopenMicIfHandsfree(); return; }
      const { g, l } = replyVoice();
      speakMessage(
        `${po.msgId}-offer`, step.offer, g, l,
        () => { setPreparingSpeechId(null); setSpeakingMessageId(null); reopenMicIfHandsfree(); },
        ttsRate, ttsPitch, currentGuestToken(),
        () => { setSpeakingMessageId(po.msgId); },
        VOICE_QUALITY_IS_TIER_BLIND,
        undefined,
      ).catch(() => { setSpeakingMessageId(null); reopenMicIfHandsfree(); });
    }, () => reopenMicIfHandsfree());
  };
  const shouldReadReplyAloud = async (): Promise<boolean> => {
    const autoRead = await AsyncStorage.getItem("imotara.tts.autoRead.v1").catch(() => "0");
    return handsfreeRef.current || autoRead === "1" || (inputModeRef.current === "voice" && voiceReadAloudRef.current);
  };
  const replyVoice = () => ({
    g: toneContext?.companion?.enabled
      ? toneContext?.companion?.gender
      : (toneContext?.user?.gender as string | undefined),
    l: concreteLang(toneContext?.user?.preferredLang),
  });
  const autoNoVoiceNotice = (l: string) => {
    setPreparingSpeechId(null);
    // #185 (28 Nov 2026): AUTOMATIC reading (voice mode, auto-read, hands-free) tells this once per
    // language per app session — voice mode is now the default, and a guest whose language has no
    // device voice was told after EVERY reply. A tap on a reply's speaker still says it every time.
    if (noVoiceToldRef.current.has(l)) return;
    noVoiceToldRef.current.add(l);
    toastRef.current?.show("Voice not available for this language on your device. Either install this language in your mobile or login into Imotara account from Settings", "info");
  };

  // 🗣️ Option A (owner, 13 Dec 2026): speak while the reply is still arriving.
  //
  // Same "should this reply be read aloud" rule, voice, language, speed, tone and callbacks as
  // speakReplyIfEnabled below — only WHEN it starts changes. The tone comes from the person's own
  // words (cloudEmotionFromUserText): a streamed reply carries no server emotion, so that is exactly
  // what the finished reply would have used. Returns null when the reply would not be read aloud.
  //
  // 🔑 onDone waits for `settled` — the point where the old code started speaking — before the mic
  // reopens, so hands-free never opens the mic while handleSend is still finishing the turn.
  const startLiveSpeechIfEnabled = async (
    rawUserText: string,
  ): Promise<{ live: StreamingSpeech; settle: () => void } | null> => {
    if (!(await shouldReadReplyAloud())) return null;
    const { g, l } = replyVoice();
    let shownId: string | null = null;
    let startedGen: number | null = null;
    let settle: () => void = () => {};
    const settled = new Promise<void>((r) => { settle = r; });
    const live = startStreamingSpeech({
      gender: g, lang: l, userText: rawUserText, rate: ttsRate, pitch: ttsPitch,
      accessToken: currentGuestToken(),
      useNeuralVoice: VOICE_QUALITY_IS_TIER_BLIND,
      emotion: mapUserEmotionForTTS(cloudEmotionFromUserText(rawUserText || "")),
      onStart: () => { startedGen = speechGeneration(); setPreparingSpeechId(null); if (shownId) setSpeakingMessageId(shownId); },
      onDone: () => {
        setPreparingSpeechId(null); setSpeakingMessageId(null);
        void settled.then(() => speakOfferThenReopen(startedGen)); // #335: the offer, then the mic
      },
      onUnavailable: () => autoNoVoiceNotice(l),
      onVoiceQuotaReached: () => { toastRef.current?.show(VOICE_QUOTA_NUDGE, "info"); },
    });
    const wrapped: StreamingSpeech = {
      setMessageId: (id) => { shownId = id; setPreparingSpeechId(id); live.setMessageId(id); },
      update: (t) => live.update(t),
      finish: (t) => live.finish(t),
      abandon: () => {
        live.abandon();
        setPreparingSpeechId(null); setSpeakingMessageId(null);
        settle();
      },
      get startedEarly() { return live.startedEarly; },
    };
    return { live: wrapped, settle };
  };

  const speakReplyIfEnabled = async (
    botMessage: { id: string; text?: string },
    emotion: string | undefined,
  ) => {
    if ((await shouldReadReplyAloud()) && botMessage.text) {
      const { g, l } = replyVoice();
      let startedGen: number | null = null; // #335: set when the voice really starts; a stop changes the generation
      setPreparingSpeechId(botMessage.id);
      speakMessage(
        botMessage.id, botMessage.text, g, l,
        () => { /* 🔴 clear BOTH: a terminal path that never fired onStart (no device voice for this language, a failed fetch) would otherwise leave the speaker spinning forever. */ setPreparingSpeechId(null); setSpeakingMessageId(null); speakOfferThenReopen(startedGen); },
        ttsRate, ttsPitch, currentGuestToken(),
        () => { startedGen = speechGeneration(); setPreparingSpeechId(null); setSpeakingMessageId(botMessage.id); },
        VOICE_QUALITY_IS_TIER_BLIND,
        () => autoNoVoiceNotice(l),
        mapUserEmotionForTTS(emotion),
        () => { toastRef.current?.show(VOICE_QUOTA_NUDGE, "info"); },
      ).catch((e: unknown) => {
        /* 🔴 LAST RESORT. Every speakMessage call is fire-and-forget, so a throw anywhere inside it used to leave the speaker spinning with nothing to stop it. The spinner must not outlive the attempt, whatever went wrong. */
        setPreparingSpeechId(null);
        setSpeakingMessageId(null);
        console.warn("[chat] speakMessage threw", e);
        /* 🔴 AND RE-ARM THE MIC. This is the AUTO-READ path, so hands-free is
           waiting on onDone to reopen the microphone — the loop has no other
           re-arm. A throw here used to clear the spinner and then leave the
           conversation DEAD: no voice, no mic, nothing to tap. That is the
           long-reported symptom 3, "after the reply the mic does not switch
           back on" (bug_handsfree_android_loop, deferred 2026-09-26). */
        reopenMicIfHandsfree();
      });
    } else if (handsfreeRef.current) {
      // No speech to wait for (empty reply text), so onDone will never fire —
      // reopen the mic here or the conversation stops dead.
      reopenMicIfHandsfree();
    }
  };


  // Keep panel-enabled refs in sync with settings (refs are read inside the PanResponder closure)
  useEffect(() => { companionPanelEnabledRef.current = companionPanelEnabled; }, [companionPanelEnabled]);
  useEffect(() => { planPanelEnabledRef.current = planPanelEnabled; }, [planPanelEnabled]);

  // ── Companion auto-reactions ──────────────────────────────────────────────
  // Tracks which bot message IDs have already been considered for a companion
  // reaction so we don't re-trigger on every re-render.
  const companionReactedBotIds = useRef<Set<string>>(new Set());

  // Maps moodHint → emoji that feel emotionally appropriate.
  // Large variety prevents repetition — each bucket has 6–10 options.
  const pickCompanionReaction = useCallback((moodHint?: string): string | null => {
    // ~50% chance to react — feels natural, not mechanical
    if (Math.random() > 0.50) return null;
    const hint = (moodHint ?? "neutral").toLowerCase();
    const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

    if (hint.includes("joy") || hint.includes("happy") || hint.includes("excit") || hint.includes("delight"))
      return pick(["❤️", "🥰", "🌟", "🔥", "✨", "🎉", "💫", "🌈", "😊", "💛"]);
    if (hint.includes("hope") || hint.includes("hopeful") || hint.includes("optim"))
      return pick(["🌱", "✨", "🌟", "💫", "🌸", "🕊️", "🌈", "💚", "🌻"]);
    if (hint.includes("gratit") || hint.includes("thankful") || hint.includes("appreciat"))
      return pick(["🙏", "❤️", "💛", "🌻", "✨", "💜", "🌸"]);
    if (hint.includes("sad") || hint.includes("grief") || hint.includes("loss") || hint.includes("mourn"))
      return pick(["🫂", "💙", "💜", "🤍", "🕊️", "❤️", "🌷", "💐"]);
    if (hint.includes("anxi") || hint.includes("worry") || hint.includes("fear") || hint.includes("nervous"))
      return pick(["🫂", "💙", "🤍", "💜", "🌿", "🕊️", "💗"]);
    if (hint.includes("stress") || hint.includes("overwhelm") || hint.includes("burden"))
      return pick(["🫂", "💙", "💪", "🌿", "🤍", "🌊", "💜"]);
    if (hint.includes("ang") || hint.includes("frustrat") || hint.includes("irritat"))
      return pick(["🫂", "💙", "🌿", "🤍", "💜", "🕊️"]);
    if (hint.includes("lone") || hint.includes("isol") || hint.includes("miss") || hint.includes("empty"))
      return pick(["❤️", "🫂", "💜", "🌻", "🦋", "💗", "🌸", "💕"]);
    if (hint.includes("tired") || hint.includes("exhaust") || hint.includes("burn") || hint.includes("drain"))
      return pick(["❤️", "🫂", "🌙", "💫", "🌿", "💜", "🤍"]);
    if (hint.includes("proud") || hint.includes("achiev") || hint.includes("succe") || hint.includes("accomplish"))
      return pick(["🔥", "🌟", "💪", "🎉", "✨", "👑", "🥳", "⭐"]);
    if (hint.includes("love") || hint.includes("care") || hint.includes("affec"))
      return pick(["❤️", "💕", "🥰", "💜", "🌸", "💗", "🩷"]);
    if (hint.includes("calm") || hint.includes("peace") || hint.includes("serene") || hint.includes("relax"))
      return pick(["🌿", "🕊️", "✨", "🌸", "💫", "🌊", "🍃"]);
    if (hint.includes("confus") || hint.includes("unsure") || hint.includes("lost"))
      return pick(["💙", "🫂", "🤍", "💜", "🌟"]);
    if (hint.includes("excit") || hint.includes("thrill") || hint.includes("eager"))
      return pick(["🔥", "🌟", "🎉", "✨", "💫", "🥳"]);
    if (hint.includes("courage") || hint.includes("brave") || hint.includes("strong"))
      return pick(["💪", "🔥", "🌟", "⭐", "🦋"]);
    // Neutral / general — warm but varied
    return pick(["❤️", "🌟", "✨", "🫂", "💛", "🌸", "💫", "🌿", "💙", "🕊️"]);
  }, []);

  // Watch messages — when a new non-pending bot reply arrives, optionally react
  // to the user message that preceded it after a short natural delay.
  useEffect(() => {
    if (!companionReactionsEnabled) return;

    const lastBot = [...messages].reverse().find(
      (m) => m.from !== "user" && !m.isPending && !m.id.startsWith("greeting-"),
    );
    if (!lastBot || companionReactedBotIds.current.has(lastBot.id)) return;
    companionReactedBotIds.current.add(lastBot.id);

    const botIndex = messages.findIndex((m) => m.id === lastBot.id);
    const userMsg = botIndex > 0
      ? [...messages].slice(0, botIndex).reverse().find((m) => m.from === "user")
      : undefined;
    if (!userMsg) return;

    const reaction = pickCompanionReaction(lastBot.moodHint);
    if (!reaction) return;

    // 1.2–2.5 s delay feels like the companion "noticed" and reacted naturally
    const delay = 1200 + Math.random() * 1300;
    const timer = setTimeout(() => {
      setReactions((prev) => {
        if (prev.has(userMsg.id)) return prev; // don't overwrite user's own reaction
        const next = new Map(prev);
        next.set(userMsg.id, reaction);
        AsyncStorage.setItem(REACTIONS_KEY, JSON.stringify(Object.fromEntries(next))).catch(() => {});
        return next;
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [messages, companionReactionsEnabled, pickCompanionReaction]);

  // UX-4 + EN-2 — emotion continuation / topic-specific session greeting
  useEffect(() => {
    if (!activeThreadId || greetingCheckedForRef.current === activeThreadId) return;
    setSessionGreeting(null);
    if (!sessionGreetingEnabled) return;
    if (activeHistory.length < 2) return; // wait for history to load — don't lock ref yet
    greetingCheckedForRef.current = activeThreadId;
    const sorted = [...activeHistory].sort((a: any, b: any) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
    const lastMsg = sorted[sorted.length - 1];
    const gapHours = (Date.now() - (lastMsg?.timestamp ?? Date.now())) / 3_600_000;
    if (gapHours < 2) return;

    const EN2_TOPICS: Array<{ pattern: RegExp; reOpener: string }> = [
      { pattern: /\b(work|job|boss|deadline|career|burnout|workload|promotion|fired|manager|office|salary)\b/i,
        reOpener: "Last time you were navigating some work stress. How has that been since we spoke?" },
      { pattern: /\b(lonely|loneliness|alone|isolated|no friends|disconnected|left out|no one cares)\b/i,
        reOpener: "Last time you were feeling a bit lonely. How are you doing today?" },
      { pattern: /\b(anxious|anxiety|worry|worried|nervous|panic|overwhelmed|overthinking|dread)\b/i,
        reOpener: "Last time you were carrying some anxiety. How is that sitting with you now?" },
      { pattern: /\b(grief|grieving|loss|lost someone|died|death|passed away|miss them|mourning)\b/i,
        reOpener: "Last time you were sitting with some grief. How have you been holding up?" },
      { pattern: /\b(relationship|partner|boyfriend|girlfriend|husband|wife|breakup|broke up|divorce|fight|conflict)\b/i,
        reOpener: "Last time there was some relationship tension on your mind. How have things been?" },
      { pattern: /\b(can'?t sleep|insomnia|sleepless|exhausted|no energy|fatigue|nightmares|awake all night)\b/i,
        reOpener: "Last time you were struggling with sleep. Has that improved at all?" },
      { pattern: /\b(worthless|not good enough|failure|shame|hate myself|self.hate|inadequate|imposter|don'?t deserve)\b/i,
        reOpener: "Last time some questions of self-worth were coming up for you. How are you feeling today?" },
      { pattern: /\b(family|parents?|toxic|controlling|expectations|family pressure|family conflict)\b/i,
        reOpener: "Last time there was some family tension weighing on you. How has that been?" },
    ];

    const userTexts = sorted.filter((m: any) => m.from === "user").map((m: any) => m.text ?? "");
    const recentUserText = userTexts.slice(-4).join(" ");
    const matched = EN2_TOPICS.find((t) => t.pattern.test(recentUserText));

    const heavyPattern = /low|tense|worried|upset|frustrated|stuck|sad|anxious|overwhelmed|hurt|difficult|hard time|heavy/i;
    const lastBotMsgs = sorted.filter((m: any) => m.from === "bot").slice(-3);
    const isHeavy = lastBotMsgs.some((m: any) => heavyPattern.test(m.text ?? ""));

    // #77c: in their language, crisis-safe. This banner says something only
    // when there is something to say — a plain welcome is the greeting's job.
    const h = new Date().getHours();
    const r = mobileReturningLine({
      userTexts,
      preferredLang: toneContext?.user?.preferredLang,
      englishTopicLine: matched?.reOpener ?? null,
      heavy: isHeavy,
      englishPrefix: matched ? undefined : h < 12 ? "Good morning." : h < 17 ? "Good afternoon." : "Good evening.",
    });
    if (r.feeling !== "plain") setSessionGreeting(r.text);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeThreadId, activeHistory.length, sessionGreetingEnabled]);

  const effectiveCompanionName = toneContext?.companion?.name?.trim() || "Imotara";
  useEffect(() => {
    setVoiceCompanionName(toneContext?.companion?.name?.trim() || undefined);
  }, [toneContext?.companion?.name]);

  // UX-2 — companion avatar for chat bubbles
  const companionAvatarSource = resolveAvatarImage(
    toneContext?.companion?.gender ?? toneContext?.user?.gender,
    toneContext?.companion?.avatarAge ?? toneContext?.user?.avatarAge,
  );

  // Trial countdown banner — shown once per day when ≤14 days remain
  const TRIAL_BANNER_DISMISSED_KEY = "imotara.trial.bannerDismissed.v1";
  const [showTrialBanner, setShowTrialBanner] = useState(false);
  const [quotaCardShown, setQuotaCardShown] = useState(false);
  // #163: true while replies are simpler because today's free replies are used.
  // Cleared by the next cloud reply (credits bought, Plus, or the daily reset).
  const [quotaLimited, setQuotaLimited] = useState(false);
  // #361 step 28 (mock-ups C + H): tokens on ⇒ the token words, the line under the box, and every
  // "Top up / Get Plus" opens the Tokens screen. Off (production today) ⇒ everything below is unused.
  const tokensOnNow = useTokensOn();
  const { t: tokT } = useScreenText("tokens", TOKENS_EN);
  const { t: cmT, lang: cmLang } = useScreenText("chatMenu", CHATMENU_EN);
  const cmTv = tvMenuStrings(cmLang);
  const [tokStatus, setTokStatus] = useState<TokenStatus | null>(null);
  const [tokCardDismissed, setTokCardDismissed] = useState<Record<string, boolean>>({});
  const tokenStatusKey = messages.length;
  useEffect(() => {
    if (!tokensOnNow) return;
    const bearer = accessToken ?? anonymousAccessToken ?? null;
    const timer = setTimeout(() => { void fetchTokenStatus(bearer).then((st) => { if (st) setTokStatus(st); }); }, tokStatus ? 1200 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokensOnNow, tokenStatusKey, accessToken, anonymousAccessToken]);
  useEffect(() => onTokensChanged(() => {
    void fetchTokenStatus(accessToken ?? anonymousAccessToken ?? null).then((st) => { if (st) setTokStatus(st); });
  }), [accessToken, anonymousAccessToken]);
  const tokLine = tokensOnNow && !orgId ? tokenChatLine(tokStatus, tokT, composerLangOf(toneContext?.user?.preferredLang)) : null;
  /** "Top up" / "Get Plus" / "Buy" / "Add tokens": the Tokens screen while tokens are on, else the old sheet. */
  const openBuy = () => { if (tokensOnNow) { void openTokens().then((ok) => { if (!ok) setShowUpgradeSheet(true); }); } else setShowUpgradeSheet(true); };
  openBuyRef.current = openBuy;
  // #361 step 32 (owner 01 Jan 2027, card design A): the 30-day "What's changing" notice. The website builds
  // the words for THIS person (their language, their lines); outside the window it says show:false ⇒ nothing.
  // Asked again when the account or language changes. Card = top of the chat until "Got it" / "See what
  // changes" or until the person writes; the menu rows + full notice read the same shared answer.
  const noticeLang = composerLangOf(toneContext?.user?.preferredLang);
  const [changesNotice, setChangesNoticeLocal] = useState<ChangesNotice | null>(null);
  const [changesSeen, setChangesSeen] = useState(true);
  const [changesShownAt, setChangesShownAt] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    const bearer = accessToken ?? anonymousAccessToken ?? null;
    let tz = "Asia/Kolkata";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz; } catch { /* keep India time */ }
    void fetchChangesNotice({ bearer, lang: noticeLang, tz, app: APP_VERSION, preview: __DEV__ }).then(async (n) => {
      if (!live) return;
      setChangesNotice(n);
      setChangesNoticeLocal(n);
      if (n) setChangesSeen(await noticeSeen(n.version));
    });
    return () => { live = false; };
  }, [accessToken, anonymousAccessToken, noticeLang]);
  useEffect(() => {
    if (changesNotice && changesShownAt === null) setChangesShownAt(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changesNotice]);
  // Old messages loading later must not hide it — only something the person sends after it appeared.
  const lastUserAt = useMemo(() => messages.reduce((t, m) => (m.from === "user" && typeof m.timestamp === "number" && m.timestamp > t ? m.timestamp : t), 0), [messages]);
  const changesCardOn = showChangesCard({ notice: changesNotice, seen: changesSeen, shownAt: changesShownAt, lastUserAt });
  const dismissChanges = () => { if (changesNotice) markNoticeSeen(changesNotice.version); setChangesSeen(true); };
  // Once per app run at most; the stored state makes it once EVER ⇒ checkInInvite.
  const inviteOfferedRef = useRef(false);
  const exitAskedRef = useRef(false);
  const feelingHintRef = useRef(false);

  // 🌿 #16 C (owner, 10 Nov 2026): "Welcome back — last time we talked about: <topic>".
  //    Decided once, on arrival; hidden as soon as they talk again ⇒ lib/welcome.
  const [welcomeBack, setWelcomeBack] = useState<PhoneLastSession | null>(null);
  // 🔑 Owner 18 Dec 2026 (A–G, as on the phone website): one card in the chat, the rest behind a 🔔 ⇒ lib/welcome/phoneCapsules.
  const [pastFirstDay, setPastFirstDay] = useState(false);
  const pastFirstDayRef = useRef(false);
  const [capsuleGone, setCapsuleGone] = useState<ReadonlySet<string>>(() => new Set());
  const [bellOpen, setBellOpen] = useState(false);
  // #214b ③ (owner 21 Dec 2026, same as the website): ⓘ beside the name → all 6 'why different' points.
  const [whyOpen, setWhyOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      const v = isPastFirstDay(await firstVisitDay(), localDay(Date.now()));
      const off = await readCapsulesOff();
      if (!alive) return;
      pastFirstDayRef.current = v;
      setPastFirstDay(v);
      if (off.length) setCapsuleGone((g) => new Set([...g, ...off]));
    })().catch(() => {});
    return () => { alive = false; };
  }, []);
  const hideCapsuleNow = useCallback((name: string) => setCapsuleGone((g) => new Set([...g, name])), []);
  const hideCapsuleForever = useCallback((name: string) => {
    void writeCapsuleOff(name);
    setCapsuleGone((g) => new Set([...g, name]));
  }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      const last = await readLastSession();
      const dismissed = await readDismissed();
      if (alive && shouldShowWelcomeBack(last, Date.now(), dismissed)) { setWelcomeBack(last); void tallyFunnel("welcome_shown"); }
    })().catch(() => {});
    return () => { alive = false; };
  }, []);

  // ✨ #214 ② (owner, 29 Nov 2026): "Why Imotara is different" — ONE tip, never on the first day,
  //    at most once a day, every 3 days after all six ⇒ lib/imotara/imotaraDifferentStrings (same as web).
  const [differentTip, setDifferentTip] = useState<number | null>(null);
  const [differentTipClosed, setDifferentTipClosed] = useState(false);
  const differentTipRecordedRef = useRef(false);
  const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  useEffect(() => {
    let alive = true;
    (async () => {
      const today = localToday();
      const state = parseDifferentTipState(await AsyncStorage.getItem(DIFFERENT_TIP_KEY));
      if (!state) { await AsyncStorage.setItem(DIFFERENT_TIP_KEY, JSON.stringify({ first: today, last: "", shown: 0 })); return; }
      const idx = pickDifferentTip(state, today);
      if (alive && idx !== null) setDifferentTip(idx);
    })().catch(() => {});
    return () => { alive = false; };
  }, []);
  // One card at a time above the message box: "welcome back", a discovery card and the
  // spoken-language question go first; never in a conversation with a crisis signal.
  const differentTipCrisis = useMemo(
    () => messages.some((m) => m.from === "user" && detectMobileCrisisTier(m.text ?? "") > 0),
    [messages],
  );
  // Owner 18 Dec 2026: it now waits behind the 🔔 with the other tips — no longer competes for the place above the box.
  const differentTipVisible = differentTip !== null && !differentTipClosed && !differentTipCrisis;
  // Counted only once it has STAYED on screen 1.5 s — a card that takes the place a moment later cancels it (web, 29 Nov).
  useEffect(() => {
    if (!differentTipVisible || differentTipRecordedRef.current) return;
    const timer = setTimeout(() => {
      differentTipRecordedRef.current = true;
      void (async () => {
        const state = parseDifferentTipState(await AsyncStorage.getItem(DIFFERENT_TIP_KEY));
        if (!state) return;
        await AsyncStorage.setItem(DIFFERENT_TIP_KEY, JSON.stringify({ ...state, last: localToday(), shown: state.shown + 1 }));
        void tallyFunnel("different_tip_shown");
      })().catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, [differentTipVisible]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showUpgradeSheet, setShowUpgradeSheet] = useState(false);
  useEffect(() => {
    if (!licenseExpiresAt || cloudSyncAllowed) return;
    const msLeft = new Date(licenseExpiresAt).getTime() - Date.now();
    const daysLeft = Math.ceil(msLeft / 86_400_000);
    if (daysLeft <= 0 || daysLeft > 14) return;
    AsyncStorage.getItem(TRIAL_BANNER_DISMISSED_KEY).then((dismissed) => {
      const today = new Date().toISOString().slice(0, 10);
      if (dismissed !== "never" && dismissed !== today) setShowTrialBanner(true);
    }).catch(() => { });
  }, [licenseExpiresAt, cloudSyncAllowed]); // eslint-disable-line react-hooks/exhaustive-deps

  function dismissTrialBanner() {
    setShowTrialBanner(false);
    AsyncStorage.setItem(TRIAL_BANNER_DISMISSED_KEY, "never").catch(() => { });
  }

  // C-3: Show timestamps — default ON; user can hide via Settings
  const [showMsgTimestamps, setShowMsgTimestamps] = useState(true);
  // (loaded by loadChatSettings, with every other setting.)

  // Weekly mood recap — compute from history once it's loaded
  useEffect(() => {
    if (history.length === 0) return;
    const now = Date.now();
    const weekMs = 7 * 86_400_000;
    const thisWeek = history.filter(
      (r: any) => !r.deleted && r.from === "user" && (r.timestamp ?? 0) >= now - weekMs && r.emotion && r.emotion !== "neutral",
    );
    if (thisWeek.length < 5) return;
    const freq: Record<string, number> = {};
    for (const r of thisWeek as any[]) freq[r.emotion] = (freq[r.emotion] ?? 0) + 1;
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
    if (!top) return;
    const lang = concreteLang(toneContext?.user?.preferredLang);
    const recapText = getWeeklyRecapText(top[0], top[1], lang);
    setWeeklyRecap(recapText);
    savePendingInsight("weeklyRecap", recapText).catch(() => {});
  }, [history.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // P1 — Emotional Open Loops + NF-1 milestone celebration
  useEffect(() => {
    if (openLoopCheckedRef.current || history.length < 10) return;
    openLoopCheckedRef.current = true;
    (async () => {
      try {
        const prevLoops = await loadOpenLoops();
        const loops = await detectAndUpdateOpenLoops(history);
        // NF-1: detect any loop that just transitioned to "closed"
        const newlyClosed = loops.find(
          (l) => l.status === "closed" &&
            prevLoops.some((p) => p.id === l.id && p.status !== "closed")
        );
        if (newlyClosed) {
          setMilestoneLoop({ themeName: newlyClosed.themeName });
          savePendingInsight("milestone", { id: newlyClosed.id ?? "milestone", themeName: newlyClosed.themeName }).catch(() => {});
        }
        setActiveOpenLoop(getActiveLoop(loops));
      } catch {}
    })();
  }, [history.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep voiceLangRef and voiceLang state in sync with toneContext so transcription
  // uses the correct language. Both must be updated: ref for instant access in callbacks,
  // state to trigger a re-render so useVoiceInput receives the updated opts.lang.
  //
  // 🔴 NOT concreteLang — the same trap as the chat-reply payload below, which
  // carries its own note about it. concreteLang turns "auto" AND an unset
  // preference into "en" (aiClient statedPreference: `if (!v || v === AUTO_LANG)
  // return undefined`), and /api/voice/transcribe passes a recognised code
  // straight to Whisper as `language=en`. Whisper then renders Bengali speech
  // as English words — which is exactly what was reported on 2026-10-10:
  // "spoke in Bengali ... that is translated into english".
  //
  // 🔑 Whisper does NOT need a language. The route already omits the parameter
  // for any code it does not recognise and lets Whisper auto-detect, so "auto"
  // reaches it and does the right thing. concreteLang's own doc comment lists
  // what it is for — "a TTS voice, a BCP-47 locale, a canned string table, an
  // RTL check" — and transcription is not one of them.
  //
  // ⚖️ Effect of this change: a user who has CHOSEN a language still sends that
  // code, exactly as before. Only "auto" and unset change, and they change
  // from a wrong answer ("en") to no answer, which is what auto-detect wants.
  React.useEffect(() => {
    const lang = transcriptionLangHint(
      toneContext?.user?.preferredLang,
      // Last few turns, oldest first — enough to see the current language
      // without letting a long-abandoned one win.
      messages.slice(-6).map((m) => m.text),
    );
    voiceLangRef.current = lang;
    setVoiceLang(lang);
    // ⚠️ messages.LENGTH, not `messages`. The array identity changes on every
    // streamed token, so depending on it would re-run this — and re-render the
    // voice hook — dozens of times per reply. A new turn changes the length,
    // which is the only thing that can change the conversation's language.
  }, [toneContext?.user?.preferredLang, messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // P3/P5 — Companion insight effect (needs history, toneContext, accessToken)
  useEffect(() => {
    if (insightCheckedRef.current || history.length < 15) return;
    insightCheckedRef.current = true;
    (async () => {
      const { isLetterDue, loadStoredLetter, generateCompanionLetter } = await import("../lib/imotara/companionLetter");
      const { isArcDue, loadStoredArc, generateEmotionalArc } = await import("../lib/imotara/emotionalArc");

      if (await isLetterDue()) {
        const stored = await loadStoredLetter();
        if (stored) {
          setCompanionInsight({ variant: "letter", title: `A letter from ${stored.companionName}`, body: stored.body });
          savePendingInsight("companionInsight", { variant: "letter", title: `A letter from ${stored.companionName}`, body: stored.body }).catch(() => {});
          return;
        }
        const companionName = (toneContext as any)?.companion?.name ?? "Imotara";
        const userName = (toneContext as any)?.user?.name ?? "you";
        const letter = await generateCompanionLetter(history, companionName, userName, localUserScopeId, accessToken ?? undefined).catch(() => null);
        if (letter) {
          setCompanionInsight({ variant: "letter", title: `A letter from ${letter.companionName}`, body: letter.body });
          savePendingInsight("companionInsight", { variant: "letter", title: `A letter from ${letter.companionName}`, body: letter.body }).catch(() => {});
          return;
        }
      }

      if (await isArcDue()) {
        const stored = await loadStoredArc();
        if (stored) {
          setCompanionInsight({ variant: "arc", title: `Your ${stored.periodLabel}`, body: stored.narrative });
          savePendingInsight("companionInsight", { variant: "arc", title: `Your ${stored.periodLabel}`, body: stored.narrative }).catch(() => {});
          return;
        }
        const userName = (toneContext as any)?.user?.name ?? "you";
        const arc = await generateEmotionalArc(history, userName, localUserScopeId, accessToken ?? undefined).catch(() => null);
        if (arc) {
          setCompanionInsight({ variant: "arc", title: `Your ${arc.periodLabel}`, body: arc.narrative });
          savePendingInsight("companionInsight", { variant: "arc", title: `Your ${arc.periodLabel}`, body: arc.narrative }).catch(() => {});
        }
      }
    })();
  }, [history.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ✅ Scoped bookmarks key — isolates bookmarks per user/session to prevent cross-user leakage
  const bookmarksKey = chatLinkKey
    ? `imotara.chat.bookmarks.v1:${chatLinkKey}`
    : localUserScopeId
      ? `imotara.chat.bookmarks.v1:local:${localUserScopeId}`
      : "imotara.chat.bookmarks.v1";

  useEffect(() => {
    setBookmarks(new Set());
    AsyncStorage.getItem(bookmarksKey).then((raw) => {
      if (raw) { try { setBookmarks(new Set(JSON.parse(raw))); } catch {} }
    });
  }, [bookmarksKey]);

  const handleToggleBookmark = async (id: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      AsyncStorage.setItem(bookmarksKey, JSON.stringify([...next])).catch(() => {});
      return next;
    });
    setActionMessage(null);
  };

  // ---------------------------------------------------------------------------
  // Account backup trigger (centralized in HistoryContext)
  // ChatScreen does NOT pull cloud chat directly anymore.
  // It simply triggers runSync(); HistoryContext handles remote pull + merge into History.
  // The existing "hydrate from history" effect will populate the chat UI.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    (async () => {
      try {
        // Respect privacy/consent: local-only means never touch cloud.
        if (analysisMode === "local") return;

        // Respect license gate
        if (!cloudSyncAllowed) return;

        // Centralized sync (pull+merge lives in HistoryContext)
        if (typeof runSync === "function") {
          await runSync();
        } else if (typeof syncNow === "function") {
          await syncNow();
        }
      } catch (e) {
        debugWarn("[imotara] ChatScreen runSync trigger failed:", e);
      }
    })();
    // Re-trigger when identity scope changes (cross-device continuity)
  }, [analysisMode, cloudSyncAllowed, chatLinkKey, runSync, syncNow]);

  // ✅ Web parity: load companion memories once on mount into a ref (zero per-send I/O)
  // #94 "keep, but hide": and again whenever the person changes (sign-in / sign-out).
  useEffect(() => {
    const load = () => { loadMemories().then((items) => { memoriesRef.current = items; }).catch(() => {}); };
    load();
    return onPersonalDataChanged(load);
  }, []);

  const scrollViewRef = useRef<FlatList | null>(null);
  // Tracks whether the user has manually scrolled up away from the bottom.
  // "New messages" button only shows when this is true — never on initial load
  // or programmatic scrolls.
  const userScrolledUpRef = useRef(false);
  // Deadline (epoch ms) until which list growth re-pins to the bottom. 0 means
  // no intent — see scrollToBottom and handleListContentSizeChange.
  const pinToBottomUntilRef = useRef(0);
  const toastRef = useRef<ToastHandle>(null);

  // ✅ RN-safe typing (fixes TS issues in many RN setups)
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Message undo — undo button shows immediately, abort cancels in-flight request
  const [pendingUndo, setPendingUndo] = useState<{ messageId: string } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const undoAbortRef = useRef<AbortController | null>(null);

  // ✅ 80/20: prevent double-send / overlapping async flows
  const isSendingRef = useRef(false);

  // ✅ 80/20: avoid setState on unmounted
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  // ITEM 2: track initial mount so we can show a spinner instead of starters
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const openStep = useSteps(!initialLoadDone, [statusT.openingImotara, statusT.loadingChats], 1200);
  useEffect(() => {
    // After one render cycle, mark load as done (messages are hydrated from storage by then)
    const t = setTimeout(() => {
      if (mountedRef.current) setInitialLoadDone(true);
    }, 300);
    return () => clearTimeout(t);
  }, []);

  // NEW: lifecycle safety refs (additive)
  const typingStartedAtRef = useRef<number>(0);
  const sendStartedAtRef = useRef<number>(0);
  const lastLifecycleResetAtRef = useRef<number>(0);

  // ✅ Web parity: cached companion memories (loaded once on mount, refreshed after new facts)
  // Avoids per-send AsyncStorage I/O while keeping memories available for emotionMemory context.
  const memoriesRef = useRef<MemoryItem[]>([]);

  const resetTypingState = (reason: string) => {
    // Avoid repeated rapid resets on noisy AppState transitions
    const now = Date.now();
    if (now - lastLifecycleResetAtRef.current < 250) return;
    lastLifecycleResetAtRef.current = now;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
      setPendingUndo(null);
    }

    // Release send lock as well (prevents stuck send disabled)
    isSendingRef.current = false;

    if (!mountedRef.current) return;

    // Only update state if needed
    setIsTyping(false);
    setTypingStatus("idle");
    setTypingDots(1);

    // (kept for future debugging; no UI impact)
    void reason;
  };

  // ONE source of truth for connectivity — the NetInfo watch in
  // lib/network/online.ts, which probes Imotara's OWN health endpoint and
  // requires a 200.
  //
  // This used to be a second, independent poller (useOnlineStatus) that asked
  // connectivitycheck.gstatic.com and NEVER CHECKED THE RESPONSE STATUS, so a
  // captive portal's login page counted as "online" — the exact fault
  // online.ts was written to catch. Worse, the two disagreed about different
  // hosts: the careful one guarded fetches while the sloppy one decided
  // whether to try the cloud at all. Suspected cause of the 2026-09-16
  // emulator report where the app fell back to on-device replies while
  // imotara.com/api/health answered 200 the whole time — nobody had tested
  // the third host the app was actually asking.
  const isOnline = useIsOnline();

  // NEW: app lifecycle handling (prevents stuck typing on background/foreground)
  useAppLifecycle({
    debounceMs: 350,
    onBackground: () => {
      // Cancel any active recording — the OS reclaims the audio session on background,
      // leaving expo-av's native recorder stopped while JS state shows "recording".
      if (voiceStateRef.current === "recording") {
        void voiceInput.cancelRecording();
      } else if (voiceStateRef.current === "transcribing") {
        // Recording had already finished and the upload was in flight. Cancelling
        // has nothing left to cancel, so the transcript used to land while the app
        // was in the background and send itself. Drop it instead.
        voiceInput.abandonTurn();
      }
      // If the app goes background mid "typing", clear timers and unlock
      if (isTyping || isSendingRef.current) {
        resetTypingState("background");
      }
      // Schedule inactivity nudge in the user's preferred language.
      // ⛔ The message TEXT is deliberately not read here any more. The nudge
      // names the day of the last conversation, never what was said, because a
      // lock screen is read by whoever picks the phone up.
      const lastUserMsg = [...messages].reverse().find((m) => m.from === "user");
      const lastActivityTs = lastUserMsg?.timestamp ?? Date.now();
      const notifLang = toneContext?.user?.preferredLang || undefined;
      scheduleInactivityReminder(lastActivityTs, notifLang).catch(() => {});
    },
    onForeground: () => {
      // If we come back and a typing cycle has been hanging too long, reset.
      const now = Date.now();
      const typingAge = typingStartedAtRef.current
        ? now - typingStartedAtRef.current
        : 0;
      const sendAge = sendStartedAtRef.current
        ? now - sendStartedAtRef.current
        : 0;

      // Conservative: only reset if it looks stuck (e.g., OS paused timers)
      if (isTyping && typingAge > 20_000) {
        resetTypingState("foreground-stale-typing");
        return;
      }
      if (isSendingRef.current && sendAge > 25_000) {
        resetTypingState("foreground-stale-sendlock");
      }
      // Scroll to latest message when user returns to the app
      userScrolledUpRef.current = false;
      setShowScrollButton(false);
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: false }), 100);
      // Coming back to the app does NOT reopen the microphone.
      //
      // It used to. onBackground cancels any recording (the OS reclaims the
      // audio session), and this restarted one 600ms after you returned, so
      // that a hands-free conversation was not silently over the moment you
      // checked a notification. That intent is right; opening the microphone
      // to achieve it is not.
      //
      // Watched it happen on the owner's iPhone, 2026-09-16: they switched
      // apps for a moment, came back, and the mic opened by itself, recorded
      // the room, and posted invented words into their real chat history.
      // Returning to the app is not a statement that you want to talk — you
      // may be showing someone the screen, or re-reading a reply.
      //
      // So the conversation stays alive and says so, and one tap on the mic
      // resumes it. Reopening after Imotara finishes SPEAKING is untouched:
      // that is the hands-free loop itself, and it follows something you said.
      if (handsfreeRef.current) setHandsfreeNeedsTap(true);
    },
  });

  const [showScrollButton, setShowScrollButton] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", (e) => {
      setKeyboardVisible(true);
    });
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => {
      setKeyboardVisible(false);
    });
    return () => { show.remove(); hide.remove(); };
  }, []);

  // iPad: the KeyboardAvoidingView below is switched off on iPad (App Store
  // review, April 2026: the FLOATING iPad keyboard sent frames that made it push
  // the message box off-screen). With it off, the ordinary DOCKED keyboard
  // covered the message box in every orientation. So on iPad only, lift the
  // chat by the docked keyboard's real overlap, and by nothing when the
  // keyboard floats (narrower than the window) or is not at the bottom edge.
  const [iPadKeyboardLift, setIPadKeyboardLift] = useState(0);
  useEffect(() => {
    if (!(Platform.OS === "ios" && Platform.isPad)) return;
    const onFrame = (e: any) => {
      const k = e?.endCoordinates;
      const win = Dimensions.get("window");
      if (!k || !(k.height > 0)) { setIPadKeyboardLift(0); return; }
      const docked = k.width >= win.width - 1 && Math.abs(k.screenY + k.height - win.height) <= 2;
      if (!docked) { setIPadKeyboardLift(0); return; }
      setIPadKeyboardLift(Math.max(0, Math.min(k.height, win.height - k.screenY)));
    };
    const change = Keyboard.addListener("keyboardWillChangeFrame", onFrame);
    const show = Keyboard.addListener("keyboardWillShow", onFrame);
    const hide = Keyboard.addListener("keyboardWillHide", () => setIPadKeyboardLift(0));
    return () => { change.remove(); show.remove(); hide.remove(); };
  }, []);

  const [typingStatus, setTypingStatus] = useState<TypingStatus>("idle");
  const [typingGlow] = useState(new Animated.Value(0));

  const hasUnsynced = useMemo(
    () => history.some((h: any) => !h.isSynced),
    [history],
  );

  // 🟡 #121a: the header dot goes amber only when a message is REALLY behind ⇒ lib/chat/syncDot.
  //    A 30 s tick re-checks while anything is waiting, so a stuck message still shows.
  const [syncDotNow, setSyncDotNow] = useState(() => Date.now());
  useEffect(() => {
    if (!hasUnsynced) return;
    const id = setInterval(() => setSyncDotNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [hasUnsynced]);
  const [cloudBackupOnForDot] = useCloudBackup();
  const syncDot = useMemo(() => syncDotState(history, lastSyncStatus, Math.max(syncDotNow, Date.now()), cloudBackupOnForDot), [history, lastSyncStatus, syncDotNow, cloudBackupOnForDot]);

  const showRecentlySyncedPulse = useMemo(() => {
    if (recentlySyncedAt == null) return false;
    const diff = Date.now() - recentlySyncedAt;
    return diff < 8000;
  }, [recentlySyncedAt]);

  // Align message isSynced with history store
  useEffect(() => {
    if (history.length === 0) return;

    let anyNewlySynced = false;

    setMessages((prev) => {
      const updated = prev.map((m) => {
        const h = history.find((hh: any) => hh.id === m.id);
        if (!h) return m;
        if (m.isSynced === h.isSynced) return m;
        if (h.isSynced) anyNewlySynced = true;
        return {
          ...m,
          isSynced: h.isSynced,
          isPending: h.isSynced ? false : m.isPending,
        };
      });

      if (anyNewlySynced) setRecentlySyncedAt(Date.now());
      return updated;
    });
  }, [history]);

  const syncHint = useMemo(() => {
    if (!lastSyncAt)
      return "Some messages are stored locally until account backup is enabled.";

    if (hasUnsynced && isSyncing)
      return "Saving your messages\u2026";

    const lower = (lastSyncStatus || "").toLowerCase();
    if (lower.includes("failed") || lower.includes("error")) {
      return "Connection issue \u00b7 your latest messages are only on this device.";
    }

    if (
      lower.includes("pushed") ||
      lower.includes("merged") ||
      lower.includes("synced")
    ) {
      return "Recent messages are safely saved to your account.";
    }

    return "Messages synced \u00b7 safely stored in your account.";
  }, [lastSyncAt, lastSyncStatus, hasUnsynced, isSyncing]);

  const syncHintAccent = useMemo(() => {
    if (!lastSyncAt) return "#9ca3af";

    const lower = (lastSyncStatus || "").toLowerCase();
    if (lower.includes("failed") || lower.includes("error")) {
      return "#fca5a5";
    }

    if (
      lower.includes("pushed") ||
      lower.includes("merged") ||
      lower.includes("synced")
    ) {
      return colors.primary;
    }

    return colors.primary;
  }, [lastSyncAt, lastSyncStatus]);

  // Banner priority queue — max 1 Tier-2 banner visible at once
  const activeTier2Banner = useMemo((): "returnGreeting" | "sessionGreeting" | "dailyCheckin" | "trialCountdown" | "milestoneLoop" | "weeklyRecap" | "collectivePulse" | "growNudge" | null => {
    // Owner 18 Dec 2026 (D): ONE welcome back — the 22-language card. These two English lines no longer show.
    if (showDailyCheckin && intakeStep === 0 && dailyCheckinEnabled) return "dailyCheckin";
    // Org-issued licenses aren't something the member can personally renew/upgrade —
    // a trial-expiry countdown pushing them to UpgradeSheet doesn't apply to them.
    if (showTrialBanner && licenseExpiresAt && trialBannerEnabled && !orgId) return "trialCountdown";
    if (milestoneLoop && milestoneEnabled) return "milestoneLoop";
    if (weeklyRecap && !weeklyRecapDismissed && weeklyRecapSettingEnabled) return "weeklyRecap";
    if (collectivePulse && !pulseDismissed && collectivePulseEnabled) return "collectivePulse";
    if (!growNudgeDismissed && messages.filter((m) => m.from === "user").length >= 3) return "growNudge";
    return null;
  }, [showReturnGreeting, returnGreetingEnabled, sessionGreeting, sessionGreetingEnabled, showDailyCheckin, dailyCheckinEnabled, intakeStep, showTrialBanner, trialBannerEnabled, licenseExpiresAt, orgId, milestoneLoop, milestoneEnabled, weeklyRecap, weeklyRecapDismissed, weeklyRecapSettingEnabled, collectivePulse, pulseDismissed, collectivePulseEnabled, growNudgeDismissed, messages]);

  useEffect(() => {
    if (!isTyping) {
      setTypingDots(1);
      return;
    }

    const interval = setInterval(() => {
      setTypingDots((prev) => (prev % 3) + 1);
    }, 400);

    return () => clearInterval(interval);
  }, [isTyping]);

  useEffect(() => {
    if (!isTyping) {
      typingGlow.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(typingGlow, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(typingGlow, {
          toValue: 0,
          duration: 650,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [isTyping, typingGlow]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  // Stop TTS on unmount — prevents audio continuing after navigating away
  useEffect(() => {
    return () => { stopSpeaking(); };
  }, []);

  useEffect(() => {
    if (recentlySyncedAt == null) return;
    const t = setTimeout(() => setRecentlySyncedAt(null), 900);
    return () => clearTimeout(t);
  }, [recentlySyncedAt]);

  const slideAnim = useRef<Animated.Value>(new Animated.Value(20)).current;
  const fadeAnim = useRef<Animated.Value>(new Animated.Value(0)).current;

  useEffect(() => {
    if (showScrollButton) {
      slideAnim.setValue(20);
      fadeAnim.setValue(0);
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 20,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [showScrollButton, slideAnim, fadeAnim]);

  // NOTE: Hooks remain (hook-safe), but debug-only UI/trigger is gated via DEBUG_UI_ENABLED
  const [refreshing, setRefreshing] = useState(false);
  const [pullOffset, setPullOffset] = useState(0);
  const [pullAnim] = useState(new Animated.Value(0));

  // ✅ DEV-only: QA run state (prevents concurrent runs; no prod impact)
  const [devQaRunning, setDevQaRunning] = useState(false);
  const devQaRunningRef = useRef(false);

  // ✅ DEV-only: cancel flag for QA runs (used by Stop QA)
  const devQaCancelRef = useRef(false);

  useEffect(() => {
    if (!refreshing) return;

    Animated.sequence([
      Animated.timing(pullAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(pullAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [refreshing, pullAnim]);

  // ✅ DEV-only: probe cloud emotion label if returned by the API
  // Safe: if API doesn't provide an emotion label, returns undefined ("unknown" in logs).
  const devQaCloudProbe = async (
    prompt: string,
  ): Promise<string | undefined> => {
    try {
      const remote: any = await callImotaraAI(prompt, {
        toneContext: toneContext
          ? {
              ...toneContext,
              user: toneContext.user
                ? {
                    ...toneContext.user,
                    ageTone:
                      toneContext.user.ageTone ?? toneContext.user.ageRange,
                  }
                : undefined,
              companion: toneContext.companion
                ? {
                    ...toneContext.companion,
                    ageTone:
                      toneContext.companion.ageTone ??
                      toneContext.companion.ageRange,
                  }
                : undefined,
            }
          : undefined,

        countryCode: detectCountryCode(),

        analysisMode: analysisMode,
        emotionInsightsEnabled: true,

        settings: {
          // Always forward companion tone preferences as persona hints.
          // companion.enabled controls the named persona; tone prefs apply regardless.
          relationshipTone:
            (toneContext?.companion?.relationship !== "prefer_not"
              ? toneContext?.companion?.relationship
              : undefined) ?? toneContext?.user?.relationship,

          ageTone:
            (toneContext?.companion?.ageTone !== "prefer_not"
              ? (toneContext?.companion?.ageTone ?? toneContext?.companion?.ageRange)
              : undefined) ??
            toneContext?.user?.ageTone ??
            toneContext?.user?.ageRange,

          genderTone:
            (toneContext?.companion?.gender !== "prefer_not"
              ? toneContext?.companion?.gender
              : undefined) ?? toneContext?.user?.gender,
        },
      });

      // ✅ DEV-only: normalize labels into UI buckets (parity with web)
      const normalizeCloudEmotionLabel = (v: string): string => {
        const x = v.trim().toLowerCase();
        if (
          x === "anxious" ||
          x === "anxiety" ||
          x === "fear" ||
          x === "stress"
        )
          return "stressed";
        return x;
      };

      // Prefer the same canonical field the mobile UI uses first (aiClient.ts returns `emotion`).
      // This keeps QA-CLOUD aligned with what the app would actually show.
      const directLabel =
        remote?.emotion ??
        remote?.meta?.emotionLabel ??
        remote?.response?.meta?.emotionLabel ??
        remote?.emotionLabel;

      if (typeof directLabel === "string") {
        const v = normalizeCloudEmotionLabel(directLabel);
        return v || undefined;
      }

      // Some responses may only include meta.emotion (object) without emotionLabel.
      const primary =
        (typeof remote?.meta?.emotion?.primary === "string"
          ? remote.meta.emotion.primary
          : typeof remote?.response?.meta?.emotion?.primary === "string"
            ? remote.response.meta.emotion.primary
            : undefined) ?? undefined;

      if (typeof primary === "string") {
        const p = primary.trim().toLowerCase();
        const derived =
          p === "sadness"
            ? "sad"
            : p === "fear" || p === "anxiety"
              ? "stressed"
              : p === "anger"
                ? "angry"
                : p === "joy"
                  ? "joy"
                  : p === "neutral"
                    ? "neutral"
                    : p;
        return derived || undefined;
      }

      // Legacy tolerant fallbacks (keep, but normalize)
      const candidate =
        remote?.meta?.emotion ??
        remote?.response?.meta?.emotion ??
        remote?.emotion;

      if (typeof candidate === "string") {
        const v = normalizeCloudEmotionLabel(candidate);
        return v || undefined;
      }

      if (
        candidate &&
        typeof candidate === "object" &&
        typeof candidate.label === "string"
      ) {
        const v = normalizeCloudEmotionLabel(String(candidate.label));
        return v || undefined;
      }

      return undefined;
    } catch {
      return undefined;
    }
  };

  const startDevQaRun = async (
    options: { cloud?: boolean } = {},
  ): Promise<void> => {
    // DEV-only concurrency guard
    if (!DEBUG_UI_ENABLED) return;
    if (devQaRunningRef.current) return;

    devQaCancelRef.current = false; // reset cancel at the start of a run
    devQaRunningRef.current = true;
    setDevQaRunning(true);

    try {
      await runDevQaSuite({
        cancelRef: devQaCancelRef,
        cloudProbe: options.cloud ? devQaCloudProbe : undefined,
      });
    } finally {
      devQaRunningRef.current = false;
      if (mountedRef.current) setDevQaRunning(false);
    }
  };

  const handleRefresh = () => {
    if (!DEBUG_UI_ENABLED) return; // gated (no behavior change in prod)
    if (refreshing) return;

    // ✅ Prevent overlapping QA runs
    if (devQaRunningRef.current) return;

    setRefreshing(true);

    // ✅ DEV-only: quick QA replay logger (no UI changes)
    void startDevQaRun({ cloud: false });

    setTimeout(() => {
      if (!mountedRef.current) return;
      setRefreshing(false);
    }, 800);
  };

  // Tapping "New messages ↓" must land on the new message.
  //
  // This used to scroll to the bottom and then, after a FIXED 350ms, jump to
  // the bottom a second time. The worry behind that second jump was right —
  // the content can still be growing — but a fixed delay is the wrong
  // instrument for it: 350ms is a guess about how long growth lasts, and the
  // things that grow after the tap do not respect it. A long reply's bubble
  // reflows, the companion-insight and open-loop cards mount, the emotion
  // strip lays out. Growth that lands at 360ms left the list short of the
  // bottom with no further attempt, which is the owner's "doesn't always go
  // to last message" (2026-09-13) — always, because when growth happened to
  // finish early the old code was fine.
  //
  // So stop guessing and let the LIST say when it grew: onContentSizeChange
  // fires on every real change, and each one re-pins while this intent stands.
  const scrollToBottom = () => {
    userScrolledUpRef.current = false;
    setShowScrollButton(false);
    scrollViewRef.current?.scrollToEnd({ animated: true });
    pinToBottomUntilRef.current = Date.now() + PIN_TO_BOTTOM_MS;
  };

  // Re-pin to the bottom when the list grows, but ONLY while the tap's intent
  // is live. Ungated, this would yank the list down on every content change,
  // including while someone is reading back through history — far worse than
  // the bug it fixes. Bounded for the same reason: a window that never closed
  // would take scrolling away from the person the moment any later message
  // arrived.
  const handleListContentSizeChange = () => {
    if (Date.now() > pinToBottomUntilRef.current) return;
    scrollViewRef.current?.scrollToEnd({ animated: false });
  };

  const closeActionSheet = () => {
    setActionMessage(null);
  };

  const handleClearLocalChat = () => {
    appAlert(
      "Clear local chat?",
      "This will remove the chat history stored on this device. Your account backup (if any) will remain.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            // Clear persisted local history (scoped key) + reset sync UI state
            if (typeof clearHistory === "function") clearHistory();

            // Clear in-memory UI immediately (extra-safe UX)
            greetingInjectedRef.current = false;
            setMessages([]);
            latestInputRef.current = "";
            setInput("");
            setInputHeight(40);
            setActionMessage(null);
            setUnsentLetterSetup(null);
          },
        },
      ],
    );
  };

  const handleDeleteMessage = (id: string) => {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === id);
      if (idx === -1) return prev;

      const msg = prev[idx];

      // If deleting a user message, delete paired next bot reply (existing behavior)
      if (msg.from === "user") {
        const next = prev[idx + 1];
        const idsToDelete = [msg.id];
        if (next && next.from === "bot") idsToDelete.push(next.id);

        idsToDelete.forEach((deleteId) => deleteFromHistory(deleteId));
        return prev.filter((m) => !idsToDelete.includes(m.id));
      }

      deleteFromHistory(msg.id);
      return prev.filter((m) => m.id !== msg.id);
    });

    setActionMessage(null);
  };

  const handleCopyMessage = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text);
      appAlert("Copied", "Message text copied to clipboard.");
    } catch {
      appAlert("Copy failed", "Could not copy message text.");
    } finally {
      setActionMessage(null);
    }
  };

  const handleShowTimestamp = (msg: ChatMessage) => {
    appAlert("Message timestamp", new Date(msg.timestamp).toLocaleString());
    setActionMessage(null);
  };

  const handleExportChat = async () => {
    if (messages.length === 0) {
      appAlert("Nothing to export", "Start a conversation first.");
      return;
    }
    const lines = messages.map((m) => {
      const who = m.from === "user" ? "You" : effectiveCompanionName;
      const time = new Date(m.timestamp).toLocaleString();
      return `[${time}] ${who}: ${m.text}`;
    });
    const transcript = `Imotara Chat Export\n${"=".repeat(40)}\n\n${lines.join("\n\n")}`;
    try {
      await Share.share({ message: transcript, title: "Imotara Chat" });
    } catch {
      appAlert("Export failed", "Could not open the share sheet.");
    }
  };

  // ✅ Explicit "sync now" action (uses deduped sync trigger when available)
  const handleSyncNowForMessage = async (msg: ChatMessage) => {
    try {
      // ✅ Hardening: don't start a sync attempt when cloud is gated off
      if (!cloudSyncAllowed) {
        appAlert(
          "Account backup unavailable",
          lastSyncStatus || "Account backup is not included in your current plan.",
        );
        return;
      }

      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, isPending: true } : m)),
      );

      const syncFn =
        typeof syncNow === "function"
          ? syncNow
          : typeof runSync === "function"
            ? runSync
            : pushHistoryToRemote;

      const result = await syncFn({ reason: "ChatScreen: message sync now" });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                isPending: false,
                // This UI flag mirrors what HistoryContext will mark after a successful push.
                isSynced: result.ok ? true : m.isSynced,
              }
            : m,
        ),
      );

      if (!result.ok) {
        appAlert(
          "Connection issue",
          result.errorMessage ||
            "Connection issue. Your message is safe on this device.",
        );
      }
    } catch (err) {
      debugWarn("Back up now failed:", err);

      appAlert(
        "Connection issue",
        "Connection issue. Your message is safe on this device.",
      );
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, isPending: false } : m)),
      );
    } finally {
      setActionMessage(null);
    }
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;

    const distanceFromBottom =
      contentSize.height - (contentOffset.y + layoutMeasurement.height);

    if (distanceFromBottom < 24) {
      // Reached the bottom — clear the intent flag and hide button
      userScrolledUpRef.current = false;
      setShowScrollButton(false);
    } else if (distanceFromBottom > 150 && userScrolledUpRef.current) {
      // Only show when the user has deliberately scrolled up, not on initial render
      setShowScrollButton(true);
    }
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset } = e.nativeEvent;
    setPullOffset(contentOffset.y);
    onScroll(e);
  };

  const CHAR_LIMIT = 2000;

  const handleSend = (overrideText?: string) => {
    // #229: read the "spoken" mark ONCE and clear it before any early return, so it can
    // never stick to a later typed message.
    const spokenNow = pendingSpokenRef.current;
    pendingSpokenRef.current = false;
    // Use ref value (always current) instead of state (may be stale due to async setState)
    // #204 (29 Nov 2026): ’ ‘ ʼ ＇ → ' ONCE, where the message enters — iPhone Smart Punctuation types
    // "I’m lonely", and ~40 on-phone feeling / tone / offline-reply patterns (incl. the offline crisis reply's
    // "can't go on") were written with a plain '. Crisis-card patterns accept both (#201).
    const trimmed = straightApostrophes((overrideText ?? latestInputRef.current).trim());
    if (!trimmed) return;
    if (trimmed.length > CHAR_LIMIT) {
      appAlert("Message too long", `Please shorten your message to under ${CHAR_LIMIT} characters.`);
      return;
    }

    // ✅ 80/20: block double taps / overlapping send cycles
    if (isTyping || isSendingRef.current) return;
    // #77d: anonymous count only (+1 message in this visit) — no text, no id.
    void noteMessageSent();
    // Owner 18 Dec 2026 (B): the invite / survey card shown while they wrote is done once they send.
    setMessages((prev) => (prev.some((m) => m.isCheckInInvite || m.isExitQuestion) ? prev.filter((m) => !m.isCheckInInvite && !m.isExitQuestion) : prev));
    // #229: spoken messages in a row (a typed one or a 30-min pause starts over).
    spokenStateRef.current = nextSpokenState(spokenStateRef.current, spokenNow, Date.now());
    const spokenExtra = spokenFields(spokenStateRef.current, spokenNow);

    // The person has moved on, so stop reading the previous reply aloud.
    //
    // Every other way of moving on already did this — tapping the mic, tapping
    // the speaker button, leaving the screen — but sending did not, so with
    // auto-read on the old reply kept talking over the new turn. That is the
    // "message read is not stopping" report.
    //
    // Deliberately placed AFTER the early returns: a message over the
    // character limit, or a double tap, must not silence a reply someone is
    // still listening to.
    stopSpeaking();
    setSpeakingMessageId(null);
    setPreparingSpeechId(null);

    isSendingRef.current = true;
    pauseAutoSync();
    haptic.tap();
    sendStartedAtRef.current = Date.now();

    const timestamp = Date.now();

    // ✅ Phase 3.1 — persist user moodHint + emotion for history moodSummary
    const wantsInsights = emotionInsightsEnabled;
    const userMood = wantsInsights ? getLocalMoodHintWithPrimary(trimmed, effectiveCompanionName) : null;
    const userMoodHint = userMood?.hint;
    const userEmotion = userMood?.primary ?? undefined;

    const userMessage: ChatMessage = {
      id: `u-${timestamp}`,
      from: "user",
      text: trimmed,
      timestamp,
      isSynced: false,
      moodHint: userMoodHint,
    };

    addToHistory({
      id: userMessage.id,
      text: userMessage.text,
      from: "user",
      timestamp: userMessage.timestamp,
      isSynced: false,
      threadId: activeThreadId,

      // ✅ emotion required for moodSummary / session insight card in HistoryScreen
      ...(userEmotion ? { emotion: userEmotion } : {}),
    });

    setMessages((prev) => [...prev, userMessage]);
    latestInputRef.current = "";
    setInput("");
    setInputHeight(40);
    Keyboard.dismiss();

    // Dismiss first-time onboarding hint on first send
    if (showFirstTimeTip) {
      setShowFirstTimeTip(false);
      AsyncStorage.setItem(FIRST_MSG_SEEN_KEY, "1").catch(() => { });
    }

    // UX-3 — contextual unsent-letter hint
    if (!unsentHintShownRef.current && !unsentLetterSetup) {
      const relKeywords = /\b(can't say|never told|wish i could tell|unsent|dear |letter to|miss you|hurt me|forgive|goodbye|i love you|you left|you never|i need you to know|i wanted to say|never got to)\b/i;
      if (relKeywords.test(trimmed)) {
        AsyncStorage.getItem(UNSENT_TRIED_KEY).then((tried) => {
          if (!tried) { unsentHintShownRef.current = true; setShowUnsentHint(true); }
        }).catch(() => {});
      }
    }

    // Undo: show button immediately; 5s dismiss timer runs concurrently with API call
    undoAbortRef.current?.abort();
    const undoAbortCtrl = new AbortController();
    undoAbortRef.current = undoAbortCtrl;

    if (undoSettingEnabled) {
      setPendingUndo({ messageId: userMessage.id });
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => {
        setPendingUndo(null);
        undoTimerRef.current = null;
        if (undoAbortRef.current === undoAbortCtrl) undoAbortRef.current = null;
      }, 5000);
    }

    // API call starts immediately — no undo delay
    if (!mountedRef.current) {
      isSendingRef.current = false;
      resumeAutoSync();
      return;
    }

    setIsTyping(true);
    typingStartedAtRef.current = Date.now();
    setTypingStatus("thinking");

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    // networkNote removed — was intrusive in every offline bubble

    // Previously wrapped in a flat 800ms setTimeout before the send pipeline
    // even started — pure added latency with no debounce/coalescing purpose
    // (isSendingRef above already blocks double-sends). Removed so the
    // pipeline starts immediately; resetTypingState()'s clearTimeout(
    // typingTimeoutRef.current) calls elsewhere remain as harmless no-ops
    // for this path since nothing sets the ref here anymore.
    (async () => {
      try {
          // ── Adult content safety gate ─────────────────────────
          // "relaxed" skips the check to reduce false positives on mature-but-safe topics
          if (contentGuardSensitivity !== "relaxed" && detectAdultContent(trimmed)) {
            void tallyFunnel("content_guard_refused");
            const lang = concreteLang(toneContext?.user?.preferredLang);
            const userAge = toneContext?.user?.ageRange ?? undefined;
            const safetyTs = Date.now();
            const safetyMsg: ChatMessage = {
              id: `b-${safetyTs}`,
              from: "bot",
              text: buildAdultSafetyRefusal(lang, userAge),
              timestamp: safetyTs,
              isSynced: false,
              source: "local",
              // ⛔ Never went to the cloud by design. Labelling this "(offline)"
              // told people their connection had failed while they were being
              // shown a content-guard message — false, and alarming.
              localReason: "by_design",
            };
            if (mountedRef.current) {
              addToHistory({
                id: safetyMsg.id,
                text: safetyMsg.text,
                from: "bot",
                timestamp: safetyMsg.timestamp,
                isSynced: false,
                source: safetyMsg.source,
                threadId: activeThreadId,
              });
              setTypingStatus("responding");
              haptic.receive();
              setMessages((prev) => appendOnce(prev, [safetyMsg]));
              smoothScrollToBottom(scrollViewRef);
            }
            return; // finally block handles cleanup
          }
          // ─────────────────────────────────────────────────────

          const wantsCloud = analysisMode !== "local";
          const wantsInsights = emotionInsightsEnabled;

          // ── Companion memory ──────────────────────────────────
          // Detect facts and persist (fire-and-forget; refresh cached ref after save)
          const memoryCaptureEnabled = await AsyncStorage.getItem("imotara.memory.capture.enabled.v1").catch(() => "1");
          if (memoryCaptureEnabled !== "0") {
              const newFacts = detectMemories(trimmed);
              for (const fact of newFacts) {
                  void addMemory({ text: fact, source: trimmed.slice(0, 80) }).then(() => {
                      loadMemories().then((items) => { memoriesRef.current = items; }).catch(() => {});
                  }).catch(() => {});
              }
          }
          // Use cached memories (zero AsyncStorage I/O on hot path)
          const memories = memoriesRef.current;
          const memoryContext = buildMemoryContext(memories);
          // Memory prefix used by local fallback only — cloud receives clean message + emotionMemory field
          const promptWithMemory = memoryContext
              ? `${memoryContext}\nUser message: ${trimmed}`
              : trimmed;

          // ── Build emotionMemory for cloud (mirrors web's runRespondWithConsent) ──
          // Combines factual memories + emotional history pattern into one context string
          const emotionalHistory = buildEmotionMemorySummary(history);

          // ── Cross-thread memory breadcrumb (mirrors web's buildCrossThreadContext) ──
          // Summarises recent past threads so the AI stays aware of long-term topics.
          const crossThreadContext = (() => {
              const allThreads: any[] = Array.isArray(threads) ? threads : [];
              const pastThreads = allThreads
                  .filter((t) => t.id !== activeThreadId)
                  .sort((a: any, b: any) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
                  .slice(0, 5);
              if (pastThreads.length === 0) return "";
              const lines = pastThreads.map((t: any) => {
                  const daysAgo = Math.round((Date.now() - (t.createdAt ?? 0)) / 86_400_000);
                  const when = daysAgo === 0 ? "today" : daysAgo === 1 ? "yesterday" : `${daysAgo}d ago`;
                  const threadMsgs = history.filter((h: any) => (h.threadId ?? "default") === t.id && h.from === "user");
                  const lastSnippets = [...threadMsgs]
                      .sort((a: any, b: any) => (b.timestamp ?? 0) - (a.timestamp ?? 0))
                      .slice(0, 2)
                      .map((h: any) => String(h.text ?? "").slice(0, 100).trim())
                      .filter(Boolean)
                      .join(" / ");
                  const title = String(t.title ?? "").slice(0, 40);
                  return `• [${when}] ${title}${lastSnippets ? ` — ${lastSnippets}` : ""}`;
              });
              return lines.length > 0
                  ? `[Past conversations — brief context only]\n${lines.join("\n")}`
                  : "";
          })();

          const emotionMemory = [memoryContext, emotionalHistory, crossThreadContext]
              .map((s) => s.trim())
              .filter(Boolean)
              .join("\n\n") || undefined;

          // P4 — Unsent Letter: prepend role-play context so AI responds in recipient's voice
          // NF-2 — Grief & Loss: prepend grief-aware system context
          const griefSystemPrompt = `You are holding a dedicated Grief & Loss space. The user has chosen to open this space intentionally. Your role is to be fully present with their grief — not to fix, reframe, or rush toward healing. DO NOT say "they are in a better place", "time heals", "at least...", or any forward-looking reassurance unless the user explicitly asks for it. DO: sit in the weight of the loss with them. DO: name what was lost if they've shared it. DO: acknowledge the specific, irreplaceable nature of who or what they've lost. Speak slowly, softly, and with care. This is sacred ground.`;
          const aiMessage = unsentLetterSetup
            ? `${buildUnsentLetterSystemPrompt(unsentLetterSetup)}\n\nThe user's letter:\n${trimmed}`
            : griefMode
            ? `${griefSystemPrompt}\n\n${trimmed}`
            : trimmed;

          // 1) Try cloud if allowed by Analysis Mode AND device is online
          //    Uses streaming (?stream=1) for faster perceived response — text appears
          //    word-by-word within ~500ms instead of waiting 4-6s for the full reply.
          //    Falls back to non-streaming callImotaraAI() if stream fails.

          // (owner, 27 Nov 2026) a guest's identity is made on first use — at the latest, here.
          // Usually already made while they typed (warmGuestTokenRef); bounded wait otherwise.
          // ⛔ never when DEFINITELY offline (the same no-wait signal fetchWithTimeout uses) — the
          // on-device reply must stay instant.
          const sendToken = wantsCloud && !isDefinitelyOffline() ? await guestTokenNow() : currentGuestToken();

          // Build shared payload for both streaming and non-streaming paths
          // #361 tokens: ONE id for this message — the stream, the retry and the /api/respond fallback
          // all send it, so the server charges this message once.
          const sendMessageId = newMessageId();
          const cloudPayload: Record<string, unknown> = {
            messageId: sendMessageId,
            messages: [
              ...(toneContext?.user?.name?.trim()
                ? [{ role: "system", content: `The user's preferred name is: ${toneContext.user.name.trim()}. Use it naturally — not every line.` }]
                : []),
              ...messages.slice(-10).map((m) => ({
                role: m.from === "user" ? "user" : "assistant",
                content: contentWithOffer(m.text, m.nextStep), // #335: so a "Yes" makes sense
              })),
              { role: "user", content: aiMessage },
            ],
            tone: (() => {
              const rel = String(toneContext?.companion?.relationship ?? "");
              if (rel === "close_friend") return "close_friend";
              if (rel === "coach") return "coach";
              if (rel === "mentor") return "mentor";
              return "calm_companion";
            })(),
            // 🔴 NOT concreteLang — that turns "auto" into "en", and the server
            // does not re-detect (chat-reply/route.ts:833 trusts body.lang), so
            // "en" makes it inject "Always respond in English … do not mirror
            // their non-English script". This payload feeds the STREAMING path,
            // which never actually ran until res.body was fixed, so the bug was
            // masked by the JSON fallback that resolves this properly. Same
            // function as that fallback now — one decision, one place.
            lang: resolveReplyLang(aiMessage, toneContext?.user?.preferredLang),
            ...(toneContext?.user?.gender && toneContext.user.gender !== "prefer_not" ? { userGender: toneContext.user.gender } : {}),
            ...(toneContext?.companion?.gender && toneContext.companion.gender !== "prefer_not" ? { companionGender: toneContext.companion.gender } : {}),
            ...(toneContext?.companion?.name?.trim() ? { companionName: toneContext.companion.name.trim() } : {}),
            ...(emotionMemory ? { emotionMemory } : {}),
            threadId: localUserScopeId || undefined,
            userId: localUserScopeId || undefined,
            // #17 (26 Nov 2026): the reply may name Imotara Connect only when this person can see it
            // #229: spoken + spokenTurn, only for a message from the mic / hands-free
            ...spokenExtra,
            connectVisible: showConnect === true,
          };

          let remote: any = { ok: false, replyText: "" };

          // 🔴 DO NOT GATE THE CLOUD ATTEMPT ON THE CONNECTIVITY PROBE.
          //
          // This used to read `wantsCloud && isOnline`, and that single `&&`
          // was the difference between a real reply and an on-device one.
          //
          // ⚠️ `isOnline` comes from NetInfo, and ON iOS THAT IS A PROBE —
          // a fetch of /api/health with a timeout (online.ts explains why
          // Android uses the native signal and iOS does not). A slow network,
          // a Vercel blip or a cold start makes that probe time out, NetInfo
          // reports "offline", and every reply silently became a template-
          // grade on-device answer while the network was perfectly fine.
          // Observed on the iOS simulator 2026-10-10: the banner read
          // "You're offline — will reply using on-device mode" while the same
          // machine was serving cloud replies to curl.
          //
          // 🔑 online.ts ALREADY SAYS THIS IS THE EXPENSIVE ERROR:
          //   "a false 'offline' -> the person silently gets a degraded
          //    on-device reply when the real one was available. Reply quality
          //    is a protected surface."
          //   "the honest test of 'can we reach the cloud' is the actual
          //    request, which already falls back on its own."
          // The gate contradicted the reasoning in its own dependency.
          //
          // ⚖️ Costs nothing when the device is GENUINELY offline:
          // fetchWithTimeout calls isDefinitelyOffline() on its first line and
          // throws OfflineError IMMEDIATELY — no socket, no timeout, no wait.
          // The local reply arrives just as fast as before, the offline banner
          // still shows, and the "Couldn't connect" toast stays suppressed
          // (it is still guarded by `isOnline`).
          if (wantsCloud) {
            // ── Streaming path (fast perceived response) ──────────────────────
            streamingMsgIdRef.current = null;
            let streamedText = "";
            // 🗣️ Option A: speak finished sentences while the rest is still arriving (null ⇒ not read aloud).
            liveSpeechRef.current?.abandon();
            const liveStart = await startLiveSpeechIfEnabled(trimmed);
            liveSpeechRef.current = liveStart?.live ?? null;
            liveSettleRef.current = liveStart?.settle ?? null;

            // 🔑 guestAccessToken, not accessToken (25 Oct 2026): a guest's chat
            //    carried NO token, so the server could neither record it nor apply
            //    the 20/day that the header's "Free" already promised guests —
            //    guest retention was unmeasurable and guest cost uncapped.
            const streamResult = await streamChatReply(
              cloudPayload,
              sendToken,
              (accumulated) => {
                if (!mountedRef.current) return;
                if (!streamingMsgIdRef.current) {
                  // First token — dismiss undo window (too late to undo) and show reply
                  if (undoTimerRef.current) { clearTimeout(undoTimerRef.current); undoTimerRef.current = null; }
                  if (undoAbortRef.current === undoAbortCtrl) { setPendingUndo(null); undoAbortRef.current = null; }
                  const newId = `b-stream-${Date.now()}`;
                  streamingMsgIdRef.current = newId;
                  const streamMsg: ChatMessage = {
                    id: newId, from: "bot", text: normalizeReplyPunctuation(accumulated),
                    timestamp: Date.now(), isSynced: false, source: "cloud",
                  };
                  setIsTyping(false);
                  setMessages((prev) => [...prev, streamMsg]);
                  smoothScrollToBottom(scrollViewRef);
                  liveSpeechRef.current?.setMessageId(newId);
                } else {
                  // Update streaming message in place
                  streamedText = accumulated;
                  setMessages((prev) => prev.map((m) =>
                    m.id === streamingMsgIdRef.current ? { ...m, text: normalizeReplyPunctuation(accumulated) } : m,
                  ));
                }
                // The SAME normalization the finished reply gets (normalizeReplyPunctuation of the trimmed
                // text) ⇒ what is spoken early is character-for-character the start of the final reply.
                liveSpeechRef.current?.update(normalizeReplyPunctuation(accumulated).trimStart());
              },
              Math.min(apiTimeoutMs, 25_000),
              undoAbortCtrl.signal,
            );

            // If user pressed Undo — discard everything silently
            if (undoAbortCtrl.signal.aborted) { liveSpeechRef.current?.abandon(); liveSpeechRef.current = null; return; }

            if (streamResult.ok && streamResult.text.trim().length > 0) {
              // Streaming succeeded — ensure final text is applied
              streamedText = streamResult.text;
              if (streamingMsgIdRef.current) {
                setMessages((prev) => prev.map((m) =>
                  m.id === streamingMsgIdRef.current ? { ...m, text: normalizeReplyPunctuation(streamResult.text) } : m,
                ));
              }
              remote = { ok: true, replyText: streamResult.text, analysisSource: "cloud" };
              // = botMessage.text below (replyText = normalizeReplyPunctuation(remote.replyText.trim())).
              liveSpeechRef.current?.finish(normalizeReplyPunctuation(String(streamResult.text).trim()));
            } else if (streamResult.partialText) {
              // 🔑 #235 (owner, 10 Dec 2026): the line dropped AFTER real words
              // arrived. The person has already read them; deleting them and
              // starting over (up to another full wait, often ending on the
              // on-device reply) was worse twice over. Keep the reply up to its
              // last finished sentence — the web has done this since 9 Oct.
              streamedText = streamResult.partialText;
              if (streamingMsgIdRef.current) {
                setMessages((prev) => prev.map((m) =>
                  m.id === streamingMsgIdRef.current ? { ...m, text: normalizeReplyPunctuation(streamResult.partialText!) } : m,
                ));
              }
              remote = { ok: true, replyText: streamResult.partialText, analysisSource: "cloud" };
              liveSpeechRef.current?.finish(normalizeReplyPunctuation(String(streamResult.partialText).trim()));
            } else {
              // The streamed reply is thrown away ⇒ so is anything spoken from it; the new reply is
              // read aloud by speakReplyIfEnabled exactly as before.
              liveSpeechRef.current?.abandon();
              liveSpeechRef.current = null;
              // Streaming failed — remove any partial message and fall back to non-streaming
              if (streamingMsgIdRef.current) {
                setMessages((prev) => prev.filter((m) => m.id !== streamingMsgIdRef.current));
                streamingMsgIdRef.current = null;
              }
              if (mountedRef.current) setIsTyping(true);

              // Fallback: full non-streaming call
              remote = await callImotaraAI(aiMessage, {
                messageId: sendMessageId, // #361: same id as the stream above
                toneContext: toneContext ? {
                  ...toneContext,
                  user: toneContext.user ? { ...toneContext.user, ageTone: toneContext.user.ageTone ?? toneContext.user.ageRange } : undefined,
                  companion: toneContext.companion ? { ...toneContext.companion, ageTone: toneContext.companion.ageTone ?? toneContext.companion.ageRange } : undefined,
                } : undefined,
                countryCode: detectCountryCode(),
                analysisMode,
                emotionInsightsEnabled: wantsInsights,
                settings: {
                  relationshipTone: (toneContext?.companion?.relationship !== "prefer_not" ? toneContext?.companion?.relationship : undefined) ?? toneContext?.user?.relationship,
                  ageTone: (toneContext?.companion?.ageTone !== "prefer_not" ? (toneContext?.companion?.ageTone ?? toneContext?.companion?.ageRange) : undefined) ?? toneContext?.user?.ageTone ?? toneContext?.user?.ageRange,
                  genderTone: (toneContext?.companion?.gender !== "prefer_not" ? toneContext?.companion?.gender : undefined) ?? toneContext?.user?.gender,
                },
                recentMessages: messages.slice(-10).map((m) => ({ role: m.from === "user" ? "user" : "assistant", content: contentWithOffer(m.text, m.nextStep) })),
                emotionMemory: emotionMemory || undefined,
                preferredLanguage: toneContext?.user?.preferredLang || undefined,
                threadId: localUserScopeId || undefined,
                userId: localUserScopeId || undefined,
                accessToken: sendToken, // same reason as the stream above
                spoken: spokenExtra, // #229
                timeoutMs: apiTimeoutMs,
                connectVisible: showConnect === true,
              });
            }
          }

          debugLog("[imotara] remote:", {
            ok: remote?.ok,
            errorMessage: remote?.errorMessage,

            // What user sees
            replyText: remote?.replyText,
            followUp: remote?.followUp,
            reflectionSeed: remote?.reflectionSeed,

            // What we need to debug "Cloud but same reply"
            analysisMode,
            meta: remote?.meta,
          });

          const cloudAttempted = wantsCloud;
          const cloudFailed =
            cloudAttempted &&
            !(remote?.ok && String(remote?.replyText || "").trim().length > 0);
          const cloudQuotaHit = cloudFailed && remote?.errorMessage === "quota_exceeded";

          // 🔑 Stamp WHY a reply is local HERE, where the answer is actually
          // known, instead of letting the renderer guess from `isOnline` — see
          // lib/chat/localSourceLabel.ts. This is the same triple the honest
          // toast below already uses, so the label and the toast can no longer
          // disagree with each other.
          // #235: "offline" only when the PHONE says there is no network. A
          // failed reachability check while other apps work is not "offline".
          const localReason: LocalReason = cloudQuotaHit
            ? "quota"
            : isDefinitelyOffline()
              ? "offline"
              : "cloud_failed";

          // #235: count it (platform + reason only — see fallbackBeacon.ts).
          if (cloudFailed) reportReplyFallback(cloudQuotaHit ? "quota" : isDefinitelyOffline() ? "offline" : "server");

          if (cloudFailed && isOnline && !cloudQuotaHit) {
            toastRef.current?.show("Couldn't connect — used on-device mode.", "error");
          }

          const remoteUrl: string | undefined =
            typeof remote?.remoteUrl === "string"
              ? remote.remoteUrl
              : undefined;

          const remoteStatus: number | undefined =
            typeof remote?.remoteStatus === "number"
              ? remote.remoteStatus
              : undefined;

          const remoteError: string | undefined =
            typeof remote?.remoteError === "string" && remote.remoteError.trim()
              ? remote.remoteError.trim()
              : typeof remote?.errorMessage === "string" &&
                  remote.errorMessage.trim()
                ? remote.errorMessage.trim()
                : cloudFailed
                  ? "Unknown error"
                  : undefined;

          let replyText: string;
          let moodHint: string | undefined;
          let source: ChatMessageSource = "local";

          // ✅ NEW: parity metadata (optional; safe if aiClient doesn't return it yet)
          let reflectionSeed: ReflectionSeed | undefined;
          let followUp: string | undefined;
          let compatibility: any | undefined;

          // 2) If cloud succeeded, respect it
          const remoteReply = normalizeReplyPunctuation(String(remote.replyText || "").trim());
          if (remote.ok && remoteReply.length > 0) {
            replyText = remoteReply;
            source = "cloud";

            reflectionSeed =
              (remote as any)?.reflectionSeed ??
              (remote as any)?.response?.reflectionSeed;

            followUp =
              typeof (remote as any)?.followUp === "string"
                ? (remote as any).followUp
                : typeof (remote as any)?.response?.followUp === "string"
                  ? (remote as any).response.followUp
                  : undefined;

            compatibility =
              remote?.meta?.compatibility ??
              remote?.response?.meta?.compatibility;

            // ✅ DEV-only QA contract gate (no UI impact):
            // Confirms server contract fields are present after cloud reply.
            if (DEBUG_UI_ENABLED) {
              const meta =
                (remote as any)?.meta ?? (remote as any)?.response?.meta ?? {};

              const analysisSource =
                typeof meta?.analysisSource === "string"
                  ? meta.analysisSource
                  : "MISSING";

              const emotionLabel =
                typeof meta?.emotionLabel === "string" &&
                meta.emotionLabel.trim()
                  ? meta.emotionLabel.trim().toLowerCase()
                  : "MISSING";

              const primary =
                typeof meta?.emotion?.primary === "string" &&
                meta.emotion.primary.trim()
                  ? meta.emotion.primary.trim().toLowerCase()
                  : "MISSING";

              debugLog(
                `[imotara][QA] respond contract (mobile): analysisSource=${analysisSource} emotionLabel=${emotionLabel} emotion.primary=${primary}`,
              );
            }

            const cloudMoodHint = getMoodHintFromEmotionPrimary(
              remote?.emotion,
            );

            // ✅ Local mood hint must also return a primary emotion bucket (for badge + history)
            const localMood = userMood ?? { primary: undefined, hint: "" };
            const localMoodHint = localMood.hint;
            const localPrimary = localMood.primary;

            moodHint = wantsInsights
              ? (cloudMoodHint ?? (localMood.primary ? localMoodHint : undefined))
              : undefined;

            // ✅ DEV-only visibility: confirm which source won
            if (wantsInsights) {
              debugLog("[imotara][moodHint]", {
                analysisMode,
                remoteEmotion: remote?.emotion,
                source: cloudMoodHint ? "cloud" : "local_fallback",
              });
            }
          } else if (unsentLetterSetup) {
            // P4 — Unsent Letter: cloud-only; show a gentle offline message
            replyText = `I wasn't able to reach ${unsentLetterSetup.recipientName} right now. Please check your connection and try again.`;
            source = "local";
          } else {
            // 3) Otherwise fallback to NEW local reply engine
            const localRecentCtx: LocalRecentContext = {
              recentUserTexts: messages.filter((m) => m.from === "user").slice(-5).map((m) => m.text),
              recentAssistantTexts: messages.filter((m) => m.from === "bot").slice(-3).map((m) => m.text),
              emotionMemory: memoryContext || undefined,
              preferredLang: toneContext?.user?.preferredLang ?? undefined,
            };
            const local = buildLocalReply(trimmed, toneContext, localRecentCtx);

            const localMoodForFallback = userMood ?? { primary: undefined, hint: "" };
            moodHint = wantsInsights && localMoodForFallback.primary
              ? localMoodForFallback.hint
              : undefined;
            source = "local";

            reflectionSeed = local.reflectionSeed
              ? {
                  ...local.reflectionSeed,
                  title: local.reflectionSeed.title ?? "",
                }
              : undefined;

            // ✅ Phase 2.2.1 — avoid duplicating reflectionSeed prompt inside the message body (local source of truth)
            const prompt = local.reflectionSeed?.prompt?.trim();
            const baseMessage = stripReflectionSeedPromptFromMessage(
              local.message,
              prompt,
            );

            replyText = baseMessage || local.message;

            // ✅ Phase 2.2.2 — local followUp parity + de-dupe (enhancement only)
            followUp =
              typeof prompt === "string" && prompt.trim()
                ? varyLocalFollowUpIfRepeated({
                    cacheKey: "local-followup",
                    followUp: prompt.trim(),
                    lowerUserMsg: trimmed.toLowerCase(),
                  })
                : undefined;
          }

          // ✅ Persist resolved emotion/intensity into history (cloud-preferred; additive only)
          const localPrimary = (userMood ?? { primary: undefined }).primary;

          const finalEmotion =
            source === "cloud"
              ? (() => {
                  const raw = trimmed || "";

                  // 1) Prefer backend-provided emotion if present
                  if (
                    typeof remote?.emotion === "string" &&
                    remote.emotion.trim()
                  ) {
                    const e = remote.emotion.trim().toLowerCase();
                    if (e === "sadness" || e === "sad") return "sad";
                    if (
                      e === "fear" ||
                      e === "anxiety" ||
                      e === "anxious" ||
                      e === "stressed"
                    )
                      return "stressed";
                    if (e === "anger" || e === "angry") return "angry";
                    if (e === "joy" || e === "happy") return "joy";
                    if (e === "confused" || e === "confusion")
                      return "confused";
                    if (e === "neutral") return "neutral";
                    return e;
                  }

                  // 2) If backend didn't send emotion, derive from input text (safe fallback)
                  return cloudEmotionFromUserText(raw);
                })()
              : source === "local"
                ? (() => {
                    const raw = trimmed || "";

                    // ✅ Mixed Hindi/Bengali + romanized Bengali should never fall to neutral
                    if (HI_STRESS_REGEX.test(raw)) return "stressed";
                    if (isSadText(raw) || /\bmood\s+off\b/i.test(raw))
                      return "sad";

                    // Use localPrimary if available (keeps existing behavior)
                    if (
                      typeof localPrimary === "string" &&
                      localPrimary.trim()
                    ) {
                      const p = localPrimary.trim().toLowerCase();
                      // normalize to UI buckets
                      if (p === "sadness") return "sad";
                      if (p === "fear" || p === "anxiety") return "stressed";
                      if (p === "anger") return "angry";
                      if (p === "joy") return "joy";
                      if (p === "neutral") return "neutral";
                      return p;
                    }
                    return undefined;
                  })()
                : undefined;

          const finalIntensity =
            source === "cloud" &&
            typeof remote?.intensity === "number" &&
            Number.isFinite(remote.intensity)
              ? remote.intensity
              : source === "local" && finalEmotion
                ? getDefaultIntensityForPrimary(finalEmotion)
                : undefined;

          const botTimestamp = Date.now();
          const botMessage: ChatMessage = {
            id: `b-${botTimestamp}`,
            from: "bot",
            text: replyText,
            timestamp: botTimestamp,
            moodHint,
            isSynced: false,
            source,
            // Only meaningful when `source === "local"`; harmless otherwise.
            ...(source === "local" ? { localReason } : {}),

            // ✅ NEW parity metadata
            reflectionSeed,
            followUp,

            // ✅ cloud attempt diagnostics (additive)
            cloudAttempted,
            ...(cloudFailed
              ? {
                  remoteUrl,
                  remoteStatus,
                  remoteError,
                }
              : {
                  remoteUrl,
                }),

            // Debug-only: attach compatibility meta if present
            ...(compatibility ? { meta: { compatibility } } : {}),
          };

          if (!mountedRef.current) { liveSpeechRef.current?.abandon(); liveSpeechRef.current = null; return; }

          addToHistory({
            id: botMessage.id,
            text: botMessage.text,
            from: "bot",
            timestamp: botMessage.timestamp,
            isSynced: false,
            source: botMessage.source,
            threadId: activeThreadId,

            // ✅ Existing persisted hint
            moodHint: botMessage.moodHint,

            // ✅ NEW persisted emotion payload (HistoryContext now supports this)
            emotion: finalEmotion,
            intensity: finalIntensity,
          });

          // Previously an artificial 1.5s pacing delay sat here for heavy
          // emotions — but by this point the stream placeholder already
          // shows the full final text (set above), so the delay added pure
          // dead time with nothing left to pace. Removed for consistency
          // with the equivalent web fix (see chat/page.tsx's Phase 2.2a).
          setTypingStatus("responding");
          haptic.receive();
          // 🔑 The check-in invite: once ever, after a real exchange, NEVER near a crisis
          //    turn — any distress signal anywhere in this conversation keeps it away.
          //    A card under the reply; the reply itself is untouched ⇒ checkInInvite.
          const trailing: ChatMessage[] = [];
          // Owner 18 Dec 2026 (C): no card on the first day — the invite and the survey wait for day two.
          // #344 ⑤ (WA ESHB 2225): no come-back invitation to anyone under 18.
          if (!cloudQuotaHit && !inviteOfferedRef.current && pastFirstDayRef.current && !isMinorAgeRange(toneContext?.user?.ageTone ?? toneContext?.user?.ageRange)) {
            try {
              const userTexts = [...messages.filter((m) => m.from === "user").map((m) => m.text ?? ""), trimmed];
              const offer = shouldOfferInvite({
                state: await getInviteState(),
                userMessageCount: userTexts.length,
                crisisInThread: userTexts.some((t) => detectMobileCrisisTier(t) > 0),
                remindersOn: await isCheckInReminderEnabled(),
                paused: await isSnoozed(),
              });
              if (offer) {
                inviteOfferedRef.current = true;
                const pref = toneContext?.user?.preferredLang;
                trailing.push({
                  id: `checkin-invite-${botTimestamp}`,
                  from: "bot",
                  text: "",
                  timestamp: botTimestamp + 1,
                  isCheckInInvite: true,
                  inviteLang: pref && pref !== "auto" ? pref : detectLangFromScript(trimmed),
                  inviteThreadId: activeThreadId ?? undefined,
                });
              }
            } catch { /* never let the invite get in the way of a reply */ }
          }
          // 💬 #191 (owner, 28 Nov 2026): one gentle question, once per device ⇒ lib/exitQuestion.
          //    On a goodbye or from the 4th message · never after a crisis · never in the same turn as
          //    the invite or while an invite card is still open · never during hands-free voice.
          if (!cloudQuotaHit && trailing.length === 0 && !handsfreeRef.current && !exitAskedRef.current && pastFirstDayRef.current) {
            try {
              const userTexts = [...messages.filter((m) => m.from === "user").map((m) => m.text ?? ""), trimmed];
              const ask = shouldAskExitQuestion({
                seen: await exitQuestionSeen(),
                userMessageCount: userTexts.length,
                saidGoodbye: isGoodbye(trimmed),
                crisisInThread: userTexts.some((t) => detectMobileCrisisTier(t) > 0),
                otherCardShowing: messages.some((m) => m.isCheckInInvite || m.isExitQuestion || m.isShareLine),
              });
              if (ask) {
                exitAskedRef.current = true;
                await markExitQuestionSeen();
                const pref = toneContext?.user?.preferredLang;
                trailing.push({
                  id: `exit-question-${botTimestamp}`,
                  from: "bot",
                  text: "",
                  timestamp: botTimestamp + 1,
                  isExitQuestion: true,
                  exitLang: pref && pref !== "auto" ? pref : detectLangFromScript(trimmed),
                });
              }
            } catch { /* never let the question get in the way of a reply */ }
          }
          // ✨ #214 ④ (owner, 29 Nov 2026): once per device, a grey line under a CALM / HAPPY reply only
          //    ("only when not distressed") · never after a crisis · never with another card · not hands-free.
          if (trailing.length === 0 && !handsfreeRef.current && !feelingHintRef.current) {
            try {
              const userTexts = [...messages.filter((m) => m.from === "user").map((m) => m.text ?? ""), trimmed];
              const show = shouldShowFeelingHint({
                seen: (await AsyncStorage.getItem(FEELING_HINT_KEY)) === "1",
                // the server's feeling when it sent one, else the phone's own reading (the "Mood glimpse") —
                // on the simulator 29 Nov the server sent none for 3 happy replies, the phone said "joy".
                emotion: finalEmotion ?? userEmotion,
                crisisInThread: userTexts.some((t) => detectMobileCrisisTier(t) > 0),
                otherCardShowing: messages.some((m) => m.isCheckInInvite || m.isExitQuestion || m.isFeelingHint || m.isShareLine),
                userMessageCount: userTexts.length,
              });
              if (show) {
                feelingHintRef.current = true;
                await AsyncStorage.setItem(FEELING_HINT_KEY, "1");
                void tallyFunnel("feeling_hint_shown");
                const pref = toneContext?.user?.preferredLang;
                trailing.push({
                  id: `feeling-hint-${botTimestamp}`,
                  from: "bot",
                  text: "",
                  timestamp: botTimestamp + 1,
                  isFeelingHint: true,
                  hintLang: pref && pref !== "auto" ? pref : detectLangFromScript(trimmed),
                });
              }
            } catch { /* never let the hint get in the way of a reply */ }
          }
          // 💌 #196 ②: a thank-you ⇒ maybe the quiet "Share Imotara" line under this reply (rules in shareLineFor).
          if (trailing.length === 0 && isThanks(trimmed)) {
            try {
              const line = await shareLineFor(messages, trimmed);
              if (line) trailing.push({ ...line, timestamp: botTimestamp + 1 });
            } catch { /* never let it get in the way of a reply */ }
          }
          // 🌿 #16 C: remember what this conversation is about (a topic KEY from a closed
          //    list, asked separately — the reply is untouched). Crisis ⇒ no card, ever.
          if (activeThreadId) {
            const userTexts = [...messages.filter((m) => m.from === "user").map((m) => m.text ?? ""), trimmed];
            const pref = toneContext?.user?.preferredLang;
            setWelcomeBack(null);
            void noteSession({
              threadId: activeThreadId,
              userTexts,
              crisis: userTexts.some((t) => detectMobileCrisisTier(t) > 0),
              lang: pref && pref !== "auto" ? pref : detectLangFromScript(trimmed),
            });
          }
          // ⭐ The rating prompt — rare, never near distress, never with the invite
          //    in the same turn, never during hands-free voice ⇒ feedback/ratingPrompt.
          //    Asked a few seconds AFTER the reply shows so the OS sheet never covers
          //    a reply someone is still reading.
          if (!cloudQuotaHit && trailing.length === 0 && !handsfreeRef.current) {
            try {
              const userTexts = [...messages.filter((m) => m.from === "user").map((m) => m.text ?? ""), trimmed];
              const now = Date.now();
              // #196 (owner, 3 Dec 2026: A): one ask at a time — on a day the "Share Imotara" line
              // was shown (even if closed with ×), the rating sheet waits for another day.
              const shareShownToday = (await AsyncStorage.getItem(SHARE_LINE_KEY)) === localDay(now);
              if (!shareShownToday && shouldAskForRating({
                state: await getRatingState(now),
                now,
                userMessageCount: userTexts.length,
                crisisInThread: userTexts.some((t) => detectMobileCrisisTier(t) > 0),
                inviteThisTurn: false,
              })) {
                setTimeout(() => {
                  if (mountedRef.current && !handsfreeRef.current && AppState.currentState === "active") void askForRating();
                }, 6000);
              }
            } catch { /* never let the prompt get in the way of a reply */ }
          }
          const extraMessages: ChatMessage[] = [];
          // #163: keep the strip in step with what actually happened this turn.
          if (cloudQuotaHit) { setQuotaLimited(true); void tallyFunnel("quota_hit"); }
          else if (source === "cloud") setQuotaLimited(false);
          if (cloudQuotaHit && !quotaCardShown) {
            setQuotaCardShown(true);
            // #361 step 28 (mock-up H): voice-first TV says it once, short.
            if (tokensOnNow && tvVoiceOn) void speakReplyIfEnabled({ id: `quota-voice-${Date.now()}`, text: tokT.tvOutSpoken }, undefined);
            extraMessages.push({
              id: `quota-notice-${Date.now()}`,
              from: "bot",
              text: "",
              timestamp: botTimestamp - 1,
              isQuotaNotice: true,
            });
          }

          // If streaming was used, replace the streaming placeholder with the
          // finalised botMessage (which carries emotion, reflectionSeed, etc.).
          // Otherwise, add the botMessage as a new entry.
          const streamId = streamingMsgIdRef.current;
          streamingMsgIdRef.current = null;
          if (streamId && source === "cloud") {
            setMessages((prev) => [
              ...extraMessages,
              ...prev.map((m) => (m.id === streamId ? { ...botMessage, id: streamId } : m)),
              ...trailing,
            ]);
          } else {
            // #44 (28 Nov 2026): the history rebuild may already hold this reply (same id) ⇒ never twice.
            setMessages((prev) => appendOnce(prev, [...extraMessages, botMessage, ...trailing]));
          }
          // #214 (29 Nov 2026, simulator): one scroll 30 ms after the reply stopped SHORT of what grew after it —
          // the reply's ⧉/🔊/⋯ row and a line under it ended behind the suggestion chips. Stay pinned while the
          // list grows (same window as "New messages ↓"); a finger on the list cancels it at once.
          pinToBottomUntilRef.current = Date.now() + PIN_TO_BOTTOM_MS;
          smoothScrollToBottom(scrollViewRef);
          // #335 (web parity, owner 27 Dec 2026): the next step, AFTER the reply (the reply itself is untouched).
          // Never on the first message, never in an unsent letter, never in a conversation with a crisis line
          // (the server checks distress again). Read aloud after the reply, before the mic reopens.
          if (
            source === "cloud" && !unsentLetterSetup && !differentTipCrisis && detectMobileCrisisTier(trimmed) === 0 &&
            messages.some((m) => m.from === "user") && (await nextStepEnabled())
          ) {
            const shownId = streamId ? streamId : botMessage.id;
            const earlier = messages.filter((m) => m.from === "bot" && m.nextStep);
            const stepP = fetchNextStep({
              lang: resolveReplyLang(trimmed, toneContext?.user?.preferredLang),
              userText: trimmed,
              reply: botMessage.text,
              prior: earlier.map((m) => m.nextStep?.offer ?? "").filter(Boolean).slice(-6),
              crisis: false,
              linkUsed: griefMode || earlier.some((m) => Boolean(m.nextStep?.link)),
              connectShown: showConnect === true,
              token: sendToken,
            }).then((step) => {
              if (step && mountedRef.current) setMessages((prev) => prev.map((m) => (m.id === shownId ? { ...m, nextStep: step } : m)));
              return step;
            });
            pendingOfferRef.current = { msgId: shownId, at: Date.now(), promise: stepP };
          } else {
            pendingOfferRef.current = null;
          }
          const live = liveSpeechRef.current;
          liveSpeechRef.current = null;
          if (live && streamId && source === "cloud" && botMessage.text) {
            // Already speaking (or handed to speakMessage at the stream's end) — the turn is settled,
            // so the hands-free mic may reopen once speech ends.
            liveSettleRef.current?.();
          } else {
            live?.abandon();
            await speakReplyIfEnabled(botMessage, finalEmotion);
          }
          liveSettleRef.current = null;
        } catch (error) {
          liveSpeechRef.current?.abandon();
          liveSpeechRef.current = null;
          liveSettleRef.current = null;
          // Undo abort — discard silently, no local fallback
          if (undoAbortCtrl.signal.aborted) return;

          debugWarn("Imotara mobile AI error:", error);

          // Surface a brief, actionable toast based on error type.
          //
          // 🔴 This block used to classify by substring-matching the error
          // MESSAGE, and its first branch could never be false: the last
          // clause was `typeof navigator !== "undefined" && !navigator.onLine`,
          // and React Native defines navigator WITHOUT onLine, so `!undefined`
          // made it true for every error. Every AI failure said "No internet"
          // and the other two branches were unreachable. The cause now comes
          // from the error's type — see replyFallbackNotice.
          toastRef.current?.show(replyFallbackNotice(error), "info");
          // #235: count it — reason from the error's TYPE, never its words.
          reportReplyFallback(classifyNetworkFailure(error) ?? "server");

          const wantsCloud = analysisMode !== "local" && cloudSyncAllowed;
          const wantsInsights = emotionInsightsEnabled;

          const localRecentCtxErr: LocalRecentContext = {
            recentUserTexts: messages.filter((m) => m.from === "user").slice(-5).map((m) => m.text),
            recentAssistantTexts: messages.filter((m) => m.from === "bot").slice(-3).map((m) => m.text),
            preferredLang: toneContext?.user?.preferredLang ?? undefined,
          };
          const local = buildLocalReply(trimmed, toneContext, localRecentCtxErr);

          const reflectionSeed = local.reflectionSeed
            ? {
                ...local.reflectionSeed,
                title: local.reflectionSeed.title ?? "",
              }
            : undefined;

          /// ✅ Phase 2.2.1 — avoid duplicating reflectionSeed prompt inside the message body (catch path too)
          const prompt = reflectionSeed?.prompt?.trim();
          const baseMessage = stripReflectionSeedPromptFromMessage(
            local.message,
            prompt,
          );

          const replyWithNote = baseMessage || local.message;

          const botTimestamp = Date.now();

          const followUp = reflectionSeed?.prompt;

          const botMessage: ChatMessage = {
            id: `b-${botTimestamp}`,
            from: "bot",
            text: replyWithNote,
            timestamp: botTimestamp,
            moodHint: wantsInsights && userMood?.primary ? userMood.hint : undefined,
            isSynced: false,
            source: "local",
            // 🔴 This is the CATCH path — the cloud call threw. On 2026-10-11
            // that produced "Imotara (offline)" on a phone with wifi AND mobile
            // data on. If NetInfo says we have a connection, the failure was
            // ours, not theirs, and the label must not say otherwise.
            localReason: isDefinitelyOffline() ? "offline" : "cloud_failed", // #235

            // ✅ parity metadata for local fallback
            reflectionSeed,
            followUp,
          };

          // ✅ Additive: persist user emotion for timelines/insights (stable primary label)
          const userPrimary = wantsInsights ? userMood?.primary : undefined;

          const userEmotion =
            typeof userPrimary === "string" && userPrimary.trim()
              ? userPrimary.trim()
              : undefined;

          const userIntensity = userEmotion
            ? getDefaultIntensityForPrimary(userEmotion)
            : undefined;

          if (!mountedRef.current) return;

          // User message already added to history at send time (line ~2182).
          // Do NOT call addToHistory again here — addToHistory always appends
          // and would create a duplicate entry in history on every cloud failure.

          // Previously an artificial 1.5s pacing delay sat here too (local
          // fallback path) — removed for the same reason and for consistency
          // with the web fix (Phase 2.2a): it only added dead time before the
          // locally-generated reply was shown, no pacing purpose served.
          setTypingStatus("responding");
          haptic.receive();
          setMessages((prev) => appendOnce(prev, [botMessage]));
          smoothScrollToBottom(scrollViewRef);
          await speakReplyIfEnabled(botMessage, userEmotion);
        } finally {
          // Always release send-lock regardless of mount state
          isSendingRef.current = false;
          resumeAutoSync();

          if (!mountedRef.current) return;

          setIsTyping(false);
          setTypingStatus("idle");
        }
    })();
  };

  function handleUndo() {
    if (!pendingUndo) return;
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    // Abort any in-flight request so the AI reply is cancelled immediately
    undoAbortRef.current?.abort();
    undoAbortRef.current = null;
    const { messageId } = pendingUndo;
    setPendingUndo(null);
    isSendingRef.current = false;
    resumeAutoSync();
    setIsTyping(false);
    setTypingStatus("idle");
    // Remove streaming placeholder if first token already arrived
    if (streamingMsgIdRef.current) {
      setMessages((prev) => prev.filter((m) => m.id !== streamingMsgIdRef.current));
      streamingMsgIdRef.current = null;
    }
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    deleteFromHistory(messageId);
  }

  // ✅ DEV-only helper: fill input with a local test prompt (auto-send only in local mode)
  const runLocalDevPrompt = (prompt: string) => {
    setInput(prompt);

    // Auto-send only when explicitly in local mode (prevents surprise cloud sends)
    if (analysisMode === "local") {
      setTimeout(() => handleSend(), 0);
    }
  };

  // Hydrate from persisted history whenever active thread changes
  const hydratedThreadRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeHistory.length === 0) {
      // Thread switched or cleared → reset local messages
      setMessages([]);
      return;
    }

    const sorted = [...activeHistory].sort(
      (a: any, b: any) => (a.timestamp ?? 0) - (b.timestamp ?? 0),
    );

    const hydrated: ChatMessage[] = sorted.map((h: any) => ({
      id: h.id,
      text: h.text,
      from: h.from,
      timestamp: h.timestamp,
      isSynced: !!h.isSynced,
      source: h.source,

      // ✅ Baby Step 10.4 — rehydrate emotion from persisted history
      moodHint: h.moodHint,
    }));

    // 🔴 FIX (11 Nov 2026): the check-in invite and the quota notice are CARDS that
    //    never go into history. Every history change (the reply being saved, a
    //    sync mark) re-ran this and replaced the list ⇒ the invite was wiped before
    //    anyone saw it (simulator, fresh install: never shown, state never set).
    //    Keep those cards while the SAME conversation is open; drop them on a switch.
    const sameThread = hydratedThreadRef.current === activeThreadId;
    hydratedThreadRef.current = activeThreadId;
    setMessages((prev) => keepTransientCards(prev, hydrated, sameThread));
    smoothScrollToBottom(scrollViewRef);
  }, [activeHistory]);

  // ✅ NEW: when history updates (e.g., after Back up now), reflect isSynced/source changes in chat bubbles
  useEffect(() => {
    if (!history || history.length === 0) return;
    if (!messages || messages.length === 0) return;

    const byId = new Map<string, any>(history.map((h: any) => [h.id, h]));

    setMessages((prev) =>
      prev.map((m) => {
        const h = byId.get(m.id);
        if (!h) return m;

        const nextIsSynced = !!h.isSynced;
        const nextSource = (h as any).source ?? m.source;

        if (m.isSynced === nextIsSynced && m.source === nextSource) return m;

        return {
          ...m,
          isSynced: nextIsSynced,
          source: nextSource,
        };
      }),
    );
  }, [history]); // intentionally NOT depending on `messages` to avoid loops

  // Time-aware greeting + companion memory signal
  // Fires once per app session when messages hydrate.
  const greetingInjectedRef = useRef(false);
  useEffect(() => {
    if (greetingInjectedRef.current) return;
    // Wait until hydration settles (history loaded)
    const now = Date.now();
    const hour = new Date().getHours();
    const name = toneContext?.user?.name ?? "";

    const timeGreet =
      hour < 12
        ? name ? `Good morning, ${name}.` : "Good morning."
        : hour < 17
          ? name ? `Good afternoon, ${name}.` : "Good afternoon."
          : name ? `Good evening, ${name}.` : "Good evening.";

    let greetText = "";

    // 🔑 #290 22-language check (20 Dec 2026): the empty-chat opener below is ENGLISH ONLY — a Bengali
    //    or Tamil person reopening on an empty chat (on TV: after every 2-minute screen clear) got
    //    "Good evening. I'm Imotara…". Non-English ⇒ the same warm welcome a first start shows,
    //    in their language. English keeps the depth-aware lines unchanged.
    const openerLang = welcomeLang(toneContext?.user?.preferredLang);
    if (messages.length === 0 && openerLang !== "en" && warmWelcomeText(openerLang, name) !== warmWelcomeText("en", name)) {
      greetText = warmWelcomeText(openerLang, name);
    } else if (messages.length === 0) {
      // EN-1 — depth-aware welcome based on total conversation history
      const { level } = getConversationDepth(history);
      if (level === 3) {
        greetText = `${timeGreet} You know I'm always here. How are you carrying things today?`;
      } else if (level === 2) {
        greetText = `${timeGreet} It's been good walking alongside you lately. What's on your heart today?`;
      } else if (level === 1) {
        greetText = `${timeGreet} We've been talking for a while now — I'm glad you're here. How are you today?`;
      } else {
        greetText = `${timeGreet} I'm ${effectiveCompanionName}, and I'm here with you. How are you feeling right now?`;
      }
    } else {
      // Returning session — check time gap and last emotion
      const lastMsg = [...messages].sort((a, b) => b.timestamp - a.timestamp)[0];
      const gapHours = (now - (lastMsg?.timestamp ?? now)) / 3_600_000;

      if (gapHours >= 6) {
        // EN-2: topic-specific re-opener from last user messages
        const EN2_TOPICS: Array<{ pattern: RegExp; reOpener: string }> = [
          { pattern: /\b(work|job|boss|deadline|career|burnout|workload|promotion|fired|manager|office|salary)\b/i,
            reOpener: `${timeGreet} Last time you were navigating some work stress. How has that been since we spoke?` },
          { pattern: /\b(lonely|loneliness|alone|isolated|no friends|disconnected|left out|no one cares)\b/i,
            reOpener: `${timeGreet} Last time you were feeling a bit lonely. How are you doing today?` },
          { pattern: /\b(anxious|anxiety|worry|worried|nervous|panic|overwhelmed|overthinking|dread)\b/i,
            reOpener: `${timeGreet} Last time you were carrying some anxiety. How is that sitting with you now?` },
          { pattern: /\b(grief|grieving|loss|lost someone|died|death|passed away|miss them|mourning)\b/i,
            reOpener: `${timeGreet} Last time you were sitting with some grief. How have you been holding up?` },
          { pattern: /\b(relationship|partner|boyfriend|girlfriend|husband|wife|breakup|broke up|divorce|fight|conflict)\b/i,
            reOpener: `${timeGreet} Last time there was some relationship tension on your mind. How have things been?` },
          { pattern: /\b(can'?t sleep|insomnia|sleepless|exhausted|no energy|fatigue|nightmares|awake all night)\b/i,
            reOpener: `${timeGreet} Last time you were struggling with sleep. Has that improved at all?` },
          { pattern: /\b(worthless|not good enough|failure|shame|hate myself|inadequate|imposter|don'?t deserve)\b/i,
            reOpener: `${timeGreet} Last time some questions of self-worth were coming up for you. How are you feeling today?` },
          { pattern: /\b(family|parents?|toxic|controlling|expectations|family pressure|family conflict)\b/i,
            reOpener: `${timeGreet} Last time there was some family tension weighing on you. How has that been?` },
        ];
        const userTexts = messages.filter((m) => m.from === "user").map((m) => m.text ?? "");
        const recentUserText = userTexts.slice(-4).join(" ");
        const matched = EN2_TOPICS.find((t) => t.pattern.test(recentUserText));
        // UX-4: the "things seemed heavy" signal from the last replies' mood
        const lastBotMsgs = messages.filter((m) => m.from === "bot").slice(-3);
        const prevEmotion = lastBotMsgs
          .map((m) => m.moodHint ?? "")
          .find((h) => /low|tense|worried|upset|frustrated|stuck/i.test(h));
        // #77c: in their language, crisis-safe. English keeps "Good evening, Name." + the topic lines.
        greetText = mobileReturningLine({
          userTexts,
          preferredLang: toneContext?.user?.preferredLang,
          // these topic lines already open with "Good evening, Name." — no second prefix
          englishTopicLine: matched?.reOpener ?? null,
          heavy: !!prevEmotion,
          englishPrefix: matched ? undefined : timeGreet,
        }).text;
      }
    }

    if (!greetText) return;

    greetingInjectedRef.current = true;
    const greetMsg: ChatMessage = {
      id: `greeting-${now}`,
      from: "bot",
      text: greetText,
      timestamp: now,
      isSynced: false,
      source: "local",
      // ⛔ A greeting is not a degraded reply. It used to render as
      // "Imotara (offline)" before the person had even typed anything.
      localReason: "by_design",
    };
    setMessages((prev) => [greetMsg, ...prev.filter((m) => !m.id.startsWith("greeting-"))]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history.length]);

  // 🔑 #290 22-language check (20 Dec 2026): the opener is written once per session — after a language
  //    change in Settings it stayed in the OLD language. While nothing has been said yet (the opener is
  //    the only message), rewrite it in the new language. Never touches a conversation.
  const openerLangRef = useRef<string | null>(null);
  useEffect(() => {
    const lang = welcomeLang(toneContext?.user?.preferredLang);
    if (openerLangRef.current === null) { openerLangRef.current = lang; return; }
    if (openerLangRef.current === lang) return;
    openerLangRef.current = lang;
    const text = warmWelcomeText(lang, toneContext?.user?.name ?? "");
    setMessages((prev) =>
      prev.length === 1 && prev[0].from === "bot" && prev[0].id.startsWith("greeting-")
        ? [{ ...prev[0], text }]
        : prev,
    );
  }, [toneContext?.user?.preferredLang]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInputChange = (text: string) => {
    if (text.trim()) warmGuestTokenRef.current(); // (27 Nov 2026) guest identity on first use
    latestInputRef.current = text;
    setInput(text);
  };

  // ✅ Better multiline resize than onLayout (keeps your behavior, but actually works as text grows)
  const handleContentSizeChange = (e: any) => {
    const height = e?.nativeEvent?.contentSize?.height ?? 40;
    const minHeight = 40;
    const maxHeight = 120;
    const nextHeight = Math.min(Math.max(height + 14, minHeight), maxHeight);
    setInputHeight(nextHeight);
  };

  const renderActionSheet = () => {
    if (!actionMessage) return null;

    const canSyncNow =
      !actionMessage.isSynced && !actionMessage.isPending && !isSyncing;

    const deleteLabel =
      actionMessage.from === "user"
        ? "Delete (and delete paired reply)"
        : "Delete message";

    return (
      <>
        <Pressable
          onPress={closeActionSheet}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.25)",
          }}
        />
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: colors.surface,
            paddingHorizontal: 16,
            paddingTop: 10,
            paddingBottom: 20,
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <View style={{ alignItems: "center", marginBottom: 8 }}>
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 999,
                backgroundColor: "rgba(148, 163, 184, 0.9)",
              }}
            />
          </View>

          <Text
            style={{
              fontSize: 13,
              color: colors.textSecondary,
              marginBottom: 10,
            }}
          >
            Message actions
          </Text>

          <View
            style={{
              backgroundColor: colors.surfaceSoft,
              borderRadius: 12,
              padding: 10,
              marginBottom: 10,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text style={{ fontSize: 12, color: colors.textPrimary }}>
              {actionMessage.text}
            </Text>
          </View>

          {/* Reactions.
              These used to be six hardcoded emoji, which (a) ignored the
              "Reaction set" setting the inline row has always honoured, and
              (b) stored an emoji CHARACTER where the inline row stores an
              Ionicons NAME — into the same Map and the same storage key. The
              inline row matches on Ionicons names, so a reaction made here
              could never be found, and reacting to a bot message from this
              sheet showed nothing anywhere. One vocabulary now. */}
          <View style={{ flexDirection: "row", justifyContent: "space-around", paddingVertical: 10, marginBottom: 4 }}>
            {reactionOptionsFor(chatReactionsSet, colors).map((opt) => {
              const isActive = reactions.get(actionMessage.id) === opt.icon;
              return (
                <TouchableOpacity
                  key={opt.icon}
                  onPress={() => addReaction(actionMessage.id, opt.icon)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  accessibilityLabel={`React with ${opt.label}`}
                  style={{
                    padding: 8,
                    borderRadius: 999,
                    backgroundColor: isActive ? "rgba(56,189,248,0.18)" : "transparent",
                    borderWidth: isActive ? 1 : 0,
                    borderColor: colors.primary,
                  }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={22}
                    color={opt.color}
                    style={{ opacity: isActive ? 1 : 0.55 }}
                  />
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            onPress={async () => {
              const id = actionMessage.id;
              const text = actionMessage.text;
              const gender = toneContext?.companion?.enabled
                ? toneContext?.companion?.gender
                : toneContext?.user?.gender as string | undefined;
              const lang = concreteLang(toneContext?.user?.preferredLang);
              const isCurrentlySpeaking = speakingMessageId === id || preparingSpeechId === id;
              if (isCurrentlySpeaking) {
                stopSpeaking();
                setSpeakingMessageId(null);
                setPreparingSpeechId(null);
              } else {
                setPreparingSpeechId(id);
                speakMessage(
                  id, text, gender, lang,
                  () => { /* 🔴 clear BOTH: a terminal path that never fired onStart (no device voice for this language, a failed fetch) would otherwise leave the speaker spinning forever. */ setPreparingSpeechId(null); setSpeakingMessageId(null); },
                  ttsRate, ttsPitch, await guestTokenNow(),
                  () => { setPreparingSpeechId(null); setSpeakingMessageId(id); },
                  VOICE_QUALITY_IS_TIER_BLIND,
                  () => { setPreparingSpeechId(null); toastRef.current?.show("Voice not available for this language on your device. Either install this language in your mobile or login into Imotara account from Settings", "info"); },
                  undefined,   // emotion — not tracked on the history re-read path
                  () => { toastRef.current?.show(VOICE_QUOTA_NUDGE, "info"); },
                ).catch((e: unknown) => {
                  /* 🔴 LAST RESORT. Every speakMessage call is fire-and-forget, so a throw anywhere inside it used to leave the speaker spinning with nothing to stop it. The spinner must not outlive the attempt, whatever went wrong. */
                  setPreparingSpeechId(null);
                  setSpeakingMessageId(null);
                  console.warn("[chat] speakMessage threw", e);
                });
              }
              setActionMessage(null);
            }}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 14, color: colors.textPrimary }}>
              {(speakingMessageId === actionMessage.id || preparingSpeechId === actionMessage.id) ? "Stop speaking" : "Speak aloud 🔊"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleCopyMessage(actionMessage.text)}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 14, color: colors.textPrimary }}>
              Copy text
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleToggleBookmark(actionMessage.id)}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 14, color: bookmarks.has(actionMessage.id) ? "#fde68a" : colors.textPrimary }}>
              {bookmarks.has(actionMessage.id) ? "★ Remove bookmark" : "☆ Bookmark message"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleShowTimestamp(actionMessage)}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 14, color: colors.textPrimary }}>
              Show timestamp
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={
              canSyncNow
                ? () => handleSyncNowForMessage(actionMessage)
                : undefined
            }
            disabled={!canSyncNow}
            style={{
              paddingVertical: 10,
              opacity: canSyncNow ? 1 : 0.45,
            }}
          >
            <Text style={{ fontSize: 14, color: colors.textPrimary }}>
              Back up now (try cloud)
            </Text>
            {!canSyncNow && (
              <Text
                style={{
                  marginTop: 2,
                  fontSize: 11,
                  color: colors.textSecondary,
                }}
              >
                {actionMessage.isPending
                  ? "Already syncing…"
                  : actionMessage.isSynced
                    ? "Already synced."
                    : isSyncing
                      ? "Saving…"
                      : "Not available right now."}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              appAlert(
                "Delete message",
                actionMessage.from === "user"
                  ? "Delete this message and its paired reply?"
                  : "Delete this message?",
                [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: () => handleDeleteMessage(actionMessage.id),
                  },
                ],
              );
            }}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 14, color: colors.dangerSofter }}>
              {deleteLabel}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => { setActionMessage(null); void handleExportChat(); }}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 14, color: colors.textPrimary }}>
              Export chat
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={closeActionSheet}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ fontSize: 14, color: colors.textSecondary }}>
              Cancel
            </Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const formattedTypingDots = ".".repeat(typingDots);

  const latestUserMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].from === "user") return messages[i];
    }
    return null;
  }, [messages]);

  const latestMoodHint = useMemo(() => {
    if (!latestUserMessage) return null;
    if (!emotionInsightsEnabled) return null;
    return getLocalMoodHint(latestUserMessage.text, effectiveCompanionName);
  }, [emotionInsightsEnabled, latestUserMessage, effectiveCompanionName]);

  // 🌐 #121b: the chips and the mood card follow the conversation's language —
  //    the chosen one, else the script of the last message (never concreteLang('auto') ⇒ 'en').
  const chatSurface = useMemo(
    () => chatSurfaceLang(toneContext?.user?.preferredLang, detectLangFromScript(latestUserMessage?.text ?? "")),
    [toneContext?.user?.preferredLang, latestUserMessage],
  );

  // 🔑 Owner 18 Dec 2026 (A · B · C): the ONE card the chat may show, folded away while writing.
  const drafting = input.trim().length > 0;
  const chatCard = useMemo(() => phoneChatCard({
    welcomeBack: Boolean(welcomeBack) && pastFirstDay,
    invite: messages.some((m) => m.isCheckInInvite),
    exitQuestion: messages.some((m) => m.isExitQuestion),
    drafting,
  }), [welcomeBack, pastFirstDay, messages, drafting]);
  const listMessages = useMemo(() => phoneVisibleMessages(displayMessages, chatCard), [displayMessages, chatCard]);
  // #344 (owner 28 Dec 2026, mock-up A; Washington ESHB 2225 from 1 Jan 2027): a quiet grey line —
  // "ⓘ You're talking with software, not a person." — above the first message of each visit and again
  // after 3 hours of continued chat (1 hour if the person said 13–17). Phone, tablet and TV alike.
  const softwareNoticeMinor = isMinorAgeRange(toneContext?.user?.ageTone ?? toneContext?.user?.ageRange);
  // #344 ⑤ (WA ESHB 2225): keep the reminders' under-18 flag in step with the age setting (cancels any scheduled
  // reminder the moment someone says they are under 18).
  useEffect(() => { void setReminderAgeRange(toneContext?.user?.ageTone ?? toneContext?.user?.ageRange); }, [toneContext?.user?.ageTone, toneContext?.user?.ageRange]);
  const softwareNoticeAt = useMemo(
    () => softwareNoticeBefore(listMessages.map((m) => m.timestamp), softwareNoticeMinor),
    [listMessages, softwareNoticeMinor],
  );
  const softwareNoticeLang = useMemo(() => {
    const pref = toneContext?.user?.preferredLang;
    if (pref && pref !== "auto") return String(pref);
    const lastUser = [...listMessages].reverse().find((m) => m.from === "user")?.text ?? "";
    return lastUser ? detectLangFromScript(lastUser) : "en";
  }, [listMessages, toneContext?.user?.preferredLang]);
  const renderSoftwareNotice = (): React.ReactNode => {
    const rtl = softwareNoticeIsRtl(softwareNoticeLang);
    return (
      <Text testID="software-notice" accessibilityRole="text" style={{ fontSize: Platform.isTV ? 18 : 12, lineHeight: Platform.isTV ? 26 : 17, color: colors.textSecondary, textAlign: "center", marginHorizontal: 24, marginTop: 6, marginBottom: 6, writingDirection: rtl ? "rtl" : "ltr" }}>
        {"ⓘ "}{softwareNoticeText(softwareNoticeLang, effectiveCompanionName)}
      </Text>
    );
  };

  // #335: the step under the newest reply appears seconds AFTER the reply (its own request, and only once the
  // reply's voice is done) — past the reply's scroll. TV test (27 Dec): drawn below the visible list, unseen.
  // Scroll to it when it actually shows — never while someone is reading back up the list.
  const lastListMessage = listMessages[listMessages.length - 1];
  const shownNextStep = !isTyping && !differentTipCrisis && lastListMessage?.from === "bot" ? lastListMessage.nextStep : undefined;
  useEffect(() => {
    if (!shownNextStep || userScrolledUpRef.current) return;
    pinToBottomUntilRef.current = Date.now() + PIN_TO_BOTTOM_MS;
    const t = setTimeout(() => { if (!userScrolledUpRef.current) scrollViewRef.current?.scrollToEnd({ animated: true }); }, 350);
    return () => clearTimeout(t);
  }, [shownNextStep]);

  // #335 (owner 26 Dec 2026 mock-ups on the web; 27 Dec: "exactly as on the web" on phones and TV):
  // the offer + "✓ Yes", 2 next questions, and (rarely) Your stars / Connect. A tap sends the words as the
  // person's own message, exactly like typing them. On TV every button takes the remote's focus.
  const renderNextStep = (step: ChatNextStep) => {
    const lang = resolveReplyLang(lastUserText(messages), toneContext?.user?.preferredLang);
    const ns = nextStepStrings(lang);
    const rtl = lang === "ar" || lang === "ur" || lang === "he";
    const chip = { borderRadius: 999, borderWidth: 1, borderColor: isDark ? "rgba(167,139,250,0.6)" : "#c4b5fd", backgroundColor: isDark ? "transparent" : "#ffffff", paddingHorizontal: 12, paddingVertical: 7 } as const;
    const chipText = { fontSize: 13, color: isDark ? "#c4b5fd" : "#5b21b6" } as const;
    const send = (text: string) => { haptic.tap(); handleSendRef.current(text); };
    return (
      <View testID="next-step" style={{ marginLeft: 48, marginRight: 12, marginTop: 4, marginBottom: 8, gap: 8, direction: rtl ? "rtl" : "ltr" }}>
        {step.offer ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <Text style={{ fontSize: 13.5, lineHeight: 20, color: isDark ? "#fcd34d" : "#b45309" }}>{step.offer}</Text>
            <TouchableOpacity testID="next-step-yes" accessibilityRole="button" onPress={() => send(ns.yes)}
              style={{ borderRadius: 999, backgroundColor: "#7c3aed", paddingHorizontal: 12, paddingVertical: 7 }}>
              <Text style={{ fontSize: 13.5, fontWeight: "600", color: "#ffffff" }}>✓ {ns.yes}</Text>
            </TouchableOpacity>
          </View>
        ) : null}
        {step.next.length > 0 || step.link ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {step.next.map((q) => (
              <TouchableOpacity key={q} testID="next-step-q" accessibilityRole="button" onPress={() => send(q)} style={chip}>
                <Text style={chipText}>{q}</Text>
              </TouchableOpacity>
            ))}
            {step.link === "stars" ? (
              <TouchableOpacity testID="next-step-stars" accessibilityRole="link" onPress={() => { haptic.tap(); setPendingStarsDraft(lastUserText(messages)); navigation.navigate("Stars" as never); }}
                style={{ ...chip, borderColor: isDark ? "rgba(251,191,36,0.5)" : "#fcd34d", backgroundColor: isDark ? "rgba(251,191,36,0.15)" : "#fef3c7" }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: isDark ? "#fde68a" : "#92400e" }}>✨ {ns.linkStars}</Text>
              </TouchableOpacity>
            ) : null}
            {step.link === "connect" ? (
              <TouchableOpacity testID="next-step-connect" accessibilityRole="link" onPress={() => { haptic.tap(); navigation.navigate("Connect" as never); }}
                style={{ ...chip, borderColor: isDark ? "rgba(45,212,191,0.5)" : "#5eead4", backgroundColor: isDark ? "rgba(45,212,191,0.15)" : "#ccfbf1" }}>
                <Text style={{ fontSize: 13, fontWeight: "600", color: isDark ? "#99f6e4" : "#115e59" }}>🤝 {ns.linkConnect}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };
  const capsuleUi = getCapsuleStrings(chatSurface);

  const typingStatusText = useMemo(() => {
    if (!isTyping) return "";
    if (typingStatus === "thinking") {
      return `${effectiveCompanionName} is thinking about your feelings${formattedTypingDots}`;
    }
    return `${effectiveCompanionName} is typing${formattedTypingDots}`;
  }, [isTyping, typingStatus, formattedTypingDots]);

  const typingBubbleBg = useMemo(() => {
    if (!isTyping) return colors.surface;
    if (latestMoodHint) return getMoodTintForHint(latestMoodHint, colors);
    return colors.surface;
  }, [isTyping, latestMoodHint]);

  // ✅ 80/20: disable Send while typing or in-flight
  const isSendDisabled =
    input.trim().length === 0 || isTyping || isSendingRef.current;

  // Was iPad-only (29 Nov 2026: an Android tablet / opened foldable stretched the chat across the whole width).
  const isPad = winWidth >= 768;

  // What the hands-free indicator says. Mirrors what the loop is actually
  // doing, so "why is nothing happening" always has an answer on screen.
  const handsfreeStatus =
    voiceInput.state === "recording" ? "listening"
    : voiceInput.state === "transcribing" ? "transcribing"
    : speakingMessageId ? "speaking"
    : isTyping ? "thinking"
    // "ready" would be a lie here: nothing is listening and nothing will
    // start until the person taps. Saying so is the whole point of not
    // opening the microphone behind their back.
    : handsfreeNeedsTap ? "paused"
    : "ready";

  // Turning hands-free off from the chat screen. Writes the same key Settings
  // writes, so the two never disagree, and stops anything already in flight —
  // someone tapping "stop" wants the microphone closed now, not at the end of
  // the current turn.
  const handleHandsfreeStop = useCallback(() => {
    handsfreeRef.current = false;
    setHandsfree(false);
    setHandsfreeNeedsTap(false);
    void AsyncStorage.setItem("imotara:handsfree.v1", "0").catch(() => {});
    stopSpeaking();
    setSpeakingMessageId(null);
    setPreparingSpeechId(null);
    if (voiceStateRef.current === "recording") {
      void voiceInputRef.current.cancelRecording();
    }
    toastRef.current?.show("Hands-free turned off", "info");
  }, []); // intentional [] — mutable values via refs

  const renderShareLine = (message: ChatMessage, inBell = false): React.ReactNode => {
    const sc = shareCopy(message.shareLang);
    const rtl = sc.dir === "rtl";
    return (
      <View style={{ marginStart: inBell ? 12 : 44, marginEnd: 16, marginTop: inBell ? 0 : -4, marginBottom: inBell ? 0 : 10, flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <Text style={{ fontSize: 12, lineHeight: 18, color: colors.textSecondary, writingDirection: sc.dir, textAlign: rtl ? "right" : "left" }}>{sc.line}</Text>
        <TouchableOpacity
          onPress={() => { void tallyFunnel("share_click"); setBellOpen(false); setTimeout(() => { void shareImotara(sc.lang); }, 450); }}
          accessibilityRole="button"
          accessibilityLabel={sc.button}
        >
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.primary }}>{sc.button}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setMessages((prev) => prev.filter((m) => m.id !== message.id))}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>×</Text>
        </TouchableOpacity>
      </View>
    );
  };
  const renderFeelingHint = (message: ChatMessage, inBell = false): React.ReactNode => {
    const t = getDifferentStrings(message.hintLang);
    return (
      <Text accessibilityRole="text" style={{ fontSize: 12, lineHeight: 18, color: colors.textSecondary, marginStart: inBell ? 12 : 44, marginEnd: 16, marginTop: inBell ? 0 : -4, marginBottom: inBell ? 0 : 10, writingDirection: isRtlLang(message.hintLang) ? "rtl" : "ltr", textAlign: isRtlLang(message.hintLang) ? "right" : "left" }}>
        {t.hint}
      </Text>
    );
  };

  // 🔑 Owner 18 Dec 2026 (A–G, same as the phone website): these never open in the chat — they wait behind the 🔔.
  // Each keeps its own condition and buttons; null = nothing to show.
  const bell_moodGlimpse: React.ReactNode = (
          emotionInsightsEnabled && latestMoodHint && moodGlimpseEnabled && !moodGlimpseDismissedSession && (
            <View {...holdToOpen(() => showCapsuleMenu("Mood glimpse", () => { setMoodGlimpseEnabled(false); AsyncStorage.setItem(MOOD_GLIMPSE_ENABLED_KEY, "0").catch(() => {}); }, () => setMoodGlimpseDismissedSession(true)))}
              style={{
                marginBottom: 12,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>{moodGlimpseDisplay(latestMoodHint, chatSurface, effectiveCompanionName).label}</Text>
                <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} accessibilityRole="button" accessibilityLabel="Options for mood glimpse" onPress={() => showCapsuleMenu("Mood glimpse", () => { setMoodGlimpseEnabled(false); AsyncStorage.setItem(MOOD_GLIMPSE_ENABLED_KEY, "0").catch(() => {}); }, () => setMoodGlimpseDismissedSession(true))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="ellipsis-vertical" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <Text
                style={{
                  fontSize: 13,
                  color: colors.textPrimary,
                  marginTop: 2,
                }}
              >
                {moodGlimpseDisplay(latestMoodHint, chatSurface, effectiveCompanionName).text}
              </Text>

              {DEBUG_UI_ENABLED && (
                <Text
                  style={{
                    fontSize: 10,
                    color: colors.textSecondary,
                    marginTop: 4,
                  }}
                >
                  (debug)
                </Text>
              )}
            </View>
          )
  ) || null;
  const bell_trialCountdown: React.ReactNode = (
      activeTier2Banner === "trialCountdown" && licenseExpiresAt && (() => {
        const daysLeft = Math.ceil((new Date(licenseExpiresAt).getTime() - Date.now()) / 86_400_000);
        if (daysLeft <= 0) return null;
        return (
          <View {...holdToOpen(() => showCapsuleMenu("Trial countdown", () => { setTrialBannerEnabled(false); AsyncStorage.setItem(TRIAL_BANNER_ENABLED_KEY, "0").catch(() => {}); }, dismissTrialBanner))} style={{
            marginHorizontal: 12, marginBottom: 6,
            borderRadius: 14,
            backgroundColor: isDark ? "rgba(245,158,11,0.12)" : "rgba(255,251,235,0.9)",
            borderWidth: 1, borderColor: isDark ? "rgba(245,158,11,0.25)" : "rgba(217,119,6,0.35)",
            paddingHorizontal: 14, paddingVertical: 10,
            flexDirection: "row", alignItems: "flex-start", gap: 10,
          }}>
            <Text style={{ fontSize: 16, marginTop: 1 }}>⏳</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: isDark ? "#fcd34d" : "#92400e", fontWeight: "600", fontSize: 13 , writingDirection: isRtlLang(chatSurface) ? "rtl" : "ltr", textAlign: isRtlLang(chatSurface) ? "right" : "left"}}>
                {daysLeft === 1 ? capsuleUi.trialLastDay : fillCapsule(capsuleUi.trialDaysLeft, { n: daysLeft })}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 , writingDirection: isRtlLang(chatSurface) ? "rtl" : "ltr", textAlign: isRtlLang(chatSurface) ? "right" : "left"}}>
                {fillCapsule(capsuleUi.trialAfter, { name: effectiveCompanionName })}
              </Text>
              <TouchableOpacity delayLongPress={400} onLongPress={swallowHold}
                onPress={() => { setBellOpen(false); setTimeout(() => openBuy(), Platform.OS === "ios" ? 700 : 350); }}
                style={{ marginTop: 8, alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: isDark ? "rgba(245,158,11,0.20)" : "rgba(217,119,6,0.12)", borderWidth: 1, borderColor: isDark ? "rgba(245,158,11,0.40)" : "rgba(217,119,6,0.35)" }}
              >
                <Text style={{ color: isDark ? "#fcd34d" : "#92400e", fontSize: 12, fontWeight: "600" }}>{capsuleUi.trialUpgrade}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} accessibilityRole="button" accessibilityLabel="Options for trial countdown" onPress={() => showCapsuleMenu("Trial countdown", () => { setTrialBannerEnabled(false); AsyncStorage.setItem(TRIAL_BANNER_ENABLED_KEY, "0").catch(() => {}); }, dismissTrialBanner)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="ellipsis-vertical" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        );
      })()
  ) || null;
  const bell_openLoop: React.ReactNode = (
      activeOpenLoop && (
        <View style={{
          marginHorizontal: 12, marginBottom: 6,
          flexDirection: "row", alignItems: "center", gap: 8,
          borderRadius: 20, borderWidth: 1,
          borderColor: isDark ? "rgba(148,163,184,0.2)" : "rgba(100,116,139,0.25)",
          backgroundColor: isDark ? "rgba(148,163,184,0.06)" : "rgba(241,245,249,0.9)",
          paddingHorizontal: 12, paddingVertical: 6,
        }}>
          <Ionicons name="refresh-outline" size={13} color={colors.textSecondary} />
          <Text style={{ flex: 1, fontSize: 11.5, color: colors.textSecondary , writingDirection: isRtlLang(chatSurface) ? "rtl" : "ltr", textAlign: isRtlLang(chatSurface) ? "right" : "left"}} numberOfLines={1}>
            {fillCapsule(capsuleUi.loopAppLine, { theme: capsuleThemeName(chatSurface, activeOpenLoop.themeKey, activeOpenLoop.themeName) })}
          </Text>
          <TouchableOpacity
            onPress={() => {
              // the person's own first line, in their language (was an English companion line)
              const seed = fillCapsule(capsuleUi.loopSeed, { theme: capsuleThemeName(chatSurface, activeOpenLoop.themeKey, activeOpenLoop.themeName) });
              const prompt = seed.charAt(0).toLocaleUpperCase() + seed.slice(1);
              setBellOpen(false);
              dismissLoop(activeOpenLoop.id).catch(() => {});
              setActiveOpenLoop(null);
              setInput(prompt);
              latestInputRef.current = prompt;
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "600" }}>{capsuleUi.loopContinue}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={capsuleUi.dismissReminder}
            onPress={() => dismissLoop(activeOpenLoop.id).then(() => setActiveOpenLoop(null)).catch(() => {})}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-outline" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      )
  ) || null;
  const bell_unsentHint: React.ReactNode = (
      showUnsentHint && unsentHintEnabled && (
        <View {...holdToOpen(() => showCapsuleMenu("Unsent Letter hint", () => { setUnsentHintEnabled(false); AsyncStorage.setItem(UNSENT_HINT_ENABLED_KEY, "0").catch(() => {}); }, () => setShowUnsentHint(false)))} style={{
          marginHorizontal: 12, marginBottom: 6, borderRadius: 12, borderWidth: 1,
          borderColor: isDark ? "rgba(167,139,250,0.3)" : "rgba(109,40,217,0.5)",
          backgroundColor: isDark ? "rgba(167,139,250,0.08)" : "#ede9fe",
          paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 8,
        }}>
          <Ionicons name="mail-open-outline" size={16} color={isDark ? "#a78bfa" : "#5b21b6"} />
          <Text style={{ flex: 1, fontSize: 11.5, color: isDark ? "rgba(196,181,253,0.9)" : "#3b0764", lineHeight: 16 , writingDirection: isRtlLang(chatSurface) ? "rtl" : "ltr", textAlign: isRtlLang(chatSurface) ? "right" : "left"}}>
            {capsuleUi.unsentHint}
          </Text>
          <TouchableOpacity delayLongPress={400} onLongPress={swallowHold}
            onPress={() => { setShowUnsentHint(false); setBellOpen(false); setTimeout(() => setUnsentLetterVisible(true), 350); AsyncStorage.setItem(UNSENT_TRIED_KEY, "1").catch(() => {}); }}
            accessibilityRole="button"
            style={isDark ? undefined : { backgroundColor: "#7c3aed", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 11, color: isDark ? "#a78bfa" : "#ffffff", fontWeight: "700" }}>{capsuleUi.linkTryIt}</Text>
          </TouchableOpacity>
          <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} onPress={() => showCapsuleMenu("Unsent Letter hint", () => { setUnsentHintEnabled(false); AsyncStorage.setItem(UNSENT_HINT_ENABLED_KEY, "0").catch(() => {}); }, () => setShowUnsentHint(false))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="More options" accessibilityRole="button">
            <Ionicons name="ellipsis-vertical" size={18} color={isDark ? "rgba(148,163,184,0.6)" : "rgba(91,33,182,0.5)"} />
          </TouchableOpacity>
        </View>
      )
  ) || null;
  const bell_differentTip: React.ReactNode = (
      differentTipVisible && differentTip !== null && (() => {
        const pref = toneContext?.user?.preferredLang;
        const tl = pref && pref !== "auto" ? pref : "en";
        const t = getDifferentStrings(tl);
        const rtl = isRtlLang(tl);
        return (
          <View accessibilityRole="summary" style={{ marginHorizontal: 12, marginBottom: 8, borderRadius: 16, borderWidth: 1, borderColor: "rgba(99,102,241,0.30)", backgroundColor: isDark ? "rgba(99,102,241,0.12)" : "rgba(99,102,241,0.08)", paddingHorizontal: 14, paddingVertical: 10, flexDirection: rtl ? "row-reverse" : "row", alignItems: "flex-start" }}>
            <Text style={{ fontSize: 15, marginEnd: rtl ? 0 : 10, marginStart: rtl ? 10 : 0 }}>✨</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.textPrimary, writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }}>{t.tipTitle}</Text>
              <Text style={{ fontSize: 13, lineHeight: 19, color: colors.textPrimary, opacity: 0.85, marginTop: 2, writingDirection: rtl ? "rtl" : "ltr", textAlign: rtl ? "right" : "left" }}>{t.tips[differentTip]}</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t.close} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={() => { setDifferentTipClosed(true); void tallyFunnel("different_tip_close"); }} style={{ marginStart: rtl ? 0 : 8, marginEnd: rtl ? 8 : 0 }}>
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        );
      })()
  ) || null;
  const bell_discovery: React.ReactNode = (
      discoveryCard && (
        <DiscoveryCard
          cardId={discoveryCard}
          colors={colors}
          lang={chatSurface}
          onDismiss={dismissDiscoveryCard}
          onAction={() => { setBellOpen(false); setTimeout(handleDiscoveryAction, 350); }}
        />
      )
  ) || null;

  const shareLineMsg = messages.find((m) => m.isShareLine);
  const feelingHintMsg = messages.find((m) => m.isFeelingHint);
  // [name, element, needs our ⋮] — capsules with a ⋮ of their own keep theirs (never two)
  const bellItems = ([
    ["moodGlimpse", bell_moodGlimpse, false],
    ["trialCountdown", bell_trialCountdown, false],
    ["openLoop", bell_openLoop, true],
    ["unsentHint", bell_unsentHint, false],
    ["differentTip", bell_differentTip, true],
    ["discovery", bell_discovery, true],
    ["shareLine", shareLineMsg ? renderShareLine(shareLineMsg, true) : null, true],
    ["feelingHint", feelingHintMsg ? renderFeelingHint(feelingHintMsg, true) : null, true],
  ] as [string, React.ReactNode, boolean][]).filter(([n, el]) => Boolean(el) && !capsuleGone.has(n));
  // #354: green dot on the top bar's ⋯ when a tip is waiting (mock-up).
  useEffect(() => { setChatTipsWaiting(phoneTopBar ? bellItems.length : 0); }, [phoneTopBar, bellItems.length]);
  useEffect(() => () => setChatTipsWaiting(0), []);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      // Android deliberately gets NO behavior — the window itself now shrinks.
      // See plugins/withAndroidImeInsets.js: the Activity's content view is
      // padded by the real ime() inset on every inset dispatch. If this
      // component also applied "height" the keyboard would be subtracted
      // twice, which is exactly the 771px bug described below.
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      // #354: on phones the chat starts BELOW the top bar; KAV measures from its parent, so it must be told
      // how far down the window it sits (0 on TV / before #354, when the chat started at the top).
      keyboardVerticalOffset={Platform.OS === "ios" && phoneTopBar ? topBarBottom(insets.top) : 0}
      // History, measured on a Galaxy A27 2026-09-12. Three configurations
      // were tried on the device:
      //
      //  pan + this enabled  (what shipped) — BOTH broken. adjustPan slides the
      //      whole window up AND this shrinks the content by the keyboard
      //      height: the same space subtracted twice. Composer bottom y=617,
      //      tab bar top y=1388, so 771px of dead space — 32.9% of the screen
      //      — and the conversation slid up under the status bar, taking the
      //      header with it.
      //  pan + this disabled — gap fixed, header still under the status bar,
      //      because the pan is what pushes it there.
      //  resize + this enabled — fixed the common case, and shipped. But it
      //      still relied on RN's keyboard events, which on Android fire ONLY
      //      when ime() visibility toggles and report a DERIVED height
      //      (imeInsets.bottom - barInsets.bottom) against a position taken
      //      from a different frame. An IME that resizes while visible left
      //      the composer stranded — measured 237px of it behind the keyboard
      //      with no input visible — and the derived height is why the dead
      //      gap differed per handset.
      //
      // Now the OS inset drives the layout directly, so there is nothing
      // per-device left to get wrong.
      //
      // The catch worth knowing: under Expo's edge-to-edge builds
      // adjustResize does NOT resize the window by itself — that is what the
      // config plugin restores.
      //
      // The old comment claimed the tab bar "fully hides while the keyboard is
      // open". It did not; tabBarHideOnKeyboard had simply never been set
      // (see RootNavigator).
      enabled={!(Platform.OS === "ios" && Platform.isPad)}
    >
    {/* #290 Mode C: the chat column is not drawn (and so not reachable by the remote) while the voice-first
        screen is up; popups (Modal) still open over it. TV only — on phones tvVoiceOn is always false. */}
    {/* #354: the top bar already covers the status bar on phones (screenTopInset = 0 there); with no bottom bar,
        keep the message box above the home indicator / nav bar while the keyboard is closed. */}
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: screenTopInset, paddingBottom: iPadKeyboardLift || (keyboardVisible || Platform.isTV ? 0 : insets.bottom), display: tvVoiceOn ? "none" : "flex" }} {...edgeSwipeResponder.panHandlers}>
      {/* TV (#290, layout "B" chosen by the owner 20 Dec): the right third is a
          calm picture with one big Talk button that holds the remote's focus.
          It is absolutely placed, so the chat column below is untouched. */}
      {Platform.isTV && !tvVoiceOn ? (
        <View style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: "36%" }}>
          <TvSidePanel
            lang={voiceUiLang}
            phase={tvTalkPhase(voiceInput.state, isTyping, speakingMessageId !== null, voiceInput.starting === true)}
            onTalk={() => { void handleMicPress(); }}
            onVoiceFirst={tvScreenMode === "voice" ? () => setTvWholeChat(false) : undefined}
          />
        </View>
      ) : null}
      {/* iPad: constrain content to a centered column so the UI doesn't span the full iPad width.
          TV: the left 64%, full height — the TV is wider than an iPad, and the
          centred 700-wide column is what made it a thin strip on the owner's TV. */}
      <View style={Platform.isTV ? { flex: 1, width: "64%" } : isPad ? { flex: 1, maxWidth: 700, width: "100%", alignSelf: "center" } : { flex: 1 }}>
      {/* Hands-free indicator.
          Hands-free could open the microphone, listen, send, speak and reopen
          the microphone without anything on screen ever saying so — the state
          existed only in a switch buried in Settings. That is not acceptable
          for a feature that records audio on its own, and it is also why
          people did not know the mode existed at all.

          Doubles as the off switch: one tap ends the session, which is the
          fastest possible exit for someone who wants the mic shut now. */}
      {handsfree ? (
        <TouchableOpacity
          onPress={handleHandsfreeStop}
          accessibilityRole="button"
          accessibilityLabel={
            handsfreeNeedsTap
              ? "Hands-free conversation is on but paused. Tap the microphone button to speak, or tap here to turn hands-free off."
              : `Hands-free conversation is on. ${handsfreeStatus}. Tap to turn off.`
          }
          style={{
            flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
            paddingVertical: 7, paddingHorizontal: 16,
            backgroundColor: colors.primaryTint,
            borderBottomWidth: 1, borderBottomColor: colors.primaryBorder,
          }}
        >
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />
          <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary }}>
            {`Hands-free · ${handsfreeStatus}`}
          </Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary }}>Tap to stop</Text>
        </TouchableOpacity>
      ) : null}

      {/* Offline / unsynced indicator */}
      {!isOnline ? (
        <View style={{ backgroundColor: "rgba(202,138,4,0.92)", paddingVertical: 6, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Text style={{ fontSize: 12, color: "#fff", fontWeight: "600" }}>
            {hasUnsynced
              ? `📡 Offline — ${history.filter((h: any) => !h.isSynced).length} message${history.filter((h: any) => !h.isSynced).length !== 1 ? "s" : ""} queued`
              : `You're offline — ${effectiveCompanionName} will reply using on-device mode`}
          </Text>
        </View>
      ) : null}
      {/* Header — #354 (owner 28 Dec 2026, "one bar, name in switch"): on phones the name, new chat, all
          conversations, tips, ⓘ and ⋯ live in the ONE top bar (TopSwitchBar) and its ⋯, so this row is
          drawn only on TV. Phones keep just the "Device only" badge here when it applies. */}
      {(!phoneTopBar || (!keyboardVisible && (analysisMode === "local" || !cloudSyncAllowed))) ? (
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 2,
          paddingBottom: 2,
          borderBottomWidth: 0.5,
          borderBottomColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        {!phoneTopBar ? (<>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          {/* Title section — tappable to open companion panel; flex:1 yields space to buttons */}
          <TouchableOpacity
            style={{ flexDirection: "row", alignItems: "center", flex: 1, minWidth: 0 }}
            onPress={() => setCompanionPanelVisible(true)}
            activeOpacity={0.6}
            accessibilityRole="button"
            accessibilityLabel="Open companion settings"
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                marginRight: 6,
                backgroundColor: syncDot === "behind"
                  ? "#fbbf24"
                  : syncDot === "failed"
                    ? "#f87171"
                    : colors.primary,
              }}
            />

            <Text
              style={{
                fontSize: 18,
                fontWeight: "700",
                color: colors.textPrimary,
              }}
              numberOfLines={1}
            >
              {effectiveCompanionName}
            </Text>

{/* AI mode badge moved to ⋯ overflow menu — technical label not needed in default header */}
          </TouchableOpacity>

          {/* #214b ③: ⓘ → "Why Imotara is different" card (approved wording, chat language). Not on TV —
              the TV keeps the same points in its 🔔 tips (owner 20 Dec). */}
          {!Platform.isTV && (
            <TouchableOpacity
              onPress={() => { haptic.tap(); setWhyOpen(true); }}
              accessibilityRole="button"
              accessibilityLabel={getDifferentStrings(chatSurface).tipTitle}
              hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
              style={{ flexShrink: 0, width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", marginLeft: 4, marginRight: 8 }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: colors.textSecondary, lineHeight: 13 }}>i</Text>
            </TouchableOpacity>
          )}

          {/* Current plan — a compact TEXT badge, deliberately NOT a fourth
              button: the buttons row below is capped at 3 to stop the header
              overflowing on narrow phones, and a bordered pill would push it
              over. Tapping opens Settings, where the plan and sign-in live.

              🔑 Mirrors the web header (imotaraapp c35f0c9 / 8581d29): shown in
              BOTH states, because a control that vanishes when signed out reads
              as broken — and "Free" is accurate for an anonymous user, the
              20/day cloud quota applies to them too. */}
          <TouchableOpacity
            onPress={() => { haptic.tap(); navigation.navigate("Settings"); }}
            accessibilityRole="button"
            accessibilityLabel={`Your plan: ${prettyTier(displayLicenseTier)}. Opens settings.`}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            style={{ flexShrink: 0, marginRight: 8 }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: "700",
                letterSpacing: 0.3,
                color: displayLicenseTier === "FREE" ? colors.textSecondary : colors.indigo,
              }}
              numberOfLines={1}
            >
              {/* 🔴 D2 — displayLicenseTier, NOT licenseTier. After signing out the
                  cached paid tier kept being rendered, so a session-less device
                  claimed Plus. Display only; every gate() below still reads
                  licenseTier. */}
              {prettyTier(displayLicenseTier)}
            </Text>
          </TouchableOpacity>

          {/* Buttons section — 3 items max to prevent header overflow (+ the 🔔 only while something waits) */}
          <View style={{ flexDirection: "row", alignItems: "center", flexShrink: 0, gap: 6 }}>

            {/* 🔔 Owner 18 Dec 2026 (E): tips and updates wait here, not in the chat — shown only when there is one */}
            {bellItems.length > 0 && (
              <TouchableOpacity
                onPress={() => { haptic.tap(); setBellOpen(true); }}
                style={{
                  width: 34, height: 34, borderRadius: 999,
                  borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft,
                  alignItems: "center", justifyContent: "center",
                }}
                accessibilityRole="button"
                accessibilityLabel={capsuleUi.bellLabel}
                testID="capsule-bell"
              >
                <Ionicons name="notifications-outline" size={16} color={colors.textSecondary} />
                <View style={{ position: "absolute", top: 3, right: 3, width: 8, height: 8, borderRadius: 4, backgroundColor: "#34d399" }} />
              </TouchableOpacity>
            )}

            {/* Thread list */}
            <TouchableOpacity
              onPress={() => setShowThreadPanel(true)}
              style={{
                width: 34, height: 34, borderRadius: 999,
                borderWidth: 1,
                borderColor: threads.length > 1 ? "rgba(99,102,241,0.5)" : colors.border,
                backgroundColor: threads.length > 1 ? "rgba(99,102,241,0.12)" : colors.surfaceSoft,
                alignItems: "center", justifyContent: "center",
              }}
              accessibilityRole="button"
              accessibilityLabel="View all conversations"
            >
              <Ionicons name="chatbubbles-outline" size={15} color={threads.length > 1 ? "#818cf8" : colors.textSecondary} />
            </TouchableOpacity>

            {/* New chat */}
            <TouchableOpacity
              onPress={() => { setUnsentLetterSetup(null); startNewThread(); }}
              style={{
                width: 34, height: 34, borderRadius: 999,
                alignItems: "center", justifyContent: "center",
              }}
              accessibilityRole="button"
              accessibilityLabel="Start new conversation"
            >
              <Ionicons name="add-outline" size={16} color={colors.indigo} />
            </TouchableOpacity>

            {/* More (⋯) — breathing, unsent letter, search, bookmarks, clear */}
            <TouchableOpacity
              onPress={() => setShowHeaderMenu(true)}
              style={{
                width: 34, height: 34, borderRadius: 999,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surfaceSoft,
                alignItems: "center", justifyContent: "center",
              }}
              accessibilityRole="button"
              accessibilityLabel="More options"
            >
              <Ionicons name="ellipsis-horizontal" size={22} color={colors.textSecondary} />
            </TouchableOpacity>

          </View>
        </View>

        {!keyboardVisible && (
          <Text
            style={{
              fontSize: 12,
              color: colors.textSecondary,
              marginTop: 2,
              marginBottom: 4,
              // Owner 19 Dec 2026: in the person's language. Clear of the ⚙️ button at the top right
              // (a long line — Malayalam, Urdu — ran under it in the simulator).
              marginEnd: 64,
              // ar/ur/he read right-to-left but stay aligned under the name, like every other language
              // ("left" is the leading side: in a right-to-left app layout RN swaps it to the right, under the name there too).
              ...(COMPOSER_RTL.has(composerLangOf(chatSurface)) ? { writingDirection: "rtl" as const, textAlign: "left" as const } : {}),
              ...(tvUrduStyle(getComposerStrings(chatSurface).tagline, 12) ?? {}),
            }}
          >
            {getComposerStrings(chatSurface).tagline}
          </Text>
        )}


        </>) : null}
        {/* Privacy mode badge */}
        {!keyboardVisible && (analysisMode === "local" || !cloudSyncAllowed) && (
          <View
            style={{
              alignSelf: "flex-start",
              marginTop: 4,
              marginBottom: 2,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 10,
              paddingVertical: 3,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: "rgba(34, 197, 94, 0.35)",
              backgroundColor: "rgba(34, 197, 94, 0.10)",
            }}
          >
            <Text style={{ fontSize: 10, marginRight: 4 }}>{"\uD83D\uDD12"}</Text>
            <Text style={{ fontSize: 10, color: colors.successSoft, fontWeight: "600" }}>
              Device only — no data leaves your phone
            </Text>
          </View>
        )}
      </View>
      ) : null}

      {/* Search bar */}
      {showSearch && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surfaceSoft,
            gap: 8,
          }}
        >
          <Text style={{ fontSize: 14, color: colors.textSecondary }}>🔍</Text>
          <TextInput
            ref={searchInputRef}
            value={searchQuery}
            onChangeText={(t) => { setSearchQuery(t); setSearchMatchIndex(0); }}
            placeholder="Search messages…"
            placeholderTextColor={colors.textSecondary}
            style={{ flex: 1, fontSize: 13, color: colors.textPrimary }}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchQuery.trim().length > 0 && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                {searchMatchIds.size === 0 ? "No results" : `${Math.min(searchMatchIndex + 1, searchMatchIds.size)} / ${searchMatchIds.size}`}
              </Text>
              {searchMatchIds.size > 1 && (
                <>
                  <TouchableOpacity
                    onPress={() => setSearchMatchIndex((i) => Math.max(0, i - 1))}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: 14, color: colors.primary }}>↑</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSearchMatchIndex((i) => Math.min(searchMatchIds.size - 1, i + 1))}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontSize: 14, color: colors.primary }}>↓</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => { setSearchQuery(""); setSearchMatchIndex(0); }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Chat area. The backdrop is the relationship wash when it is turned
          on, and colors.background — byte-for-byte — when it is not. Only the
          message list is tinted: the header and composer keep the app's own
          background, which frames the conversation rather than flooding the
          whole screen. See src/theme/chatBackdrop.ts for why it is built the
          way it is. */}
      <View style={{ flex: 1, backgroundColor: chatBackdrop(toneContext?.companion?.relationship, isDark ? "dark" : "light", relationshipBackdrop) }}>
        {DEBUG_UI_ENABLED && refreshing && (
          <Animated.View
            style={{
              position: "absolute",
              top: 10,
              left: 0,
              right: 0,
              alignItems: "center",
              zIndex: 20,
              opacity: pullAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0.2, 1],
              }),
              transform: [
                {
                  scale: pullAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.9, 1.05],
                  }),
                },
              ],
            }}
          >
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 999,
                backgroundColor: "rgba(56, 189, 248, 0.8)",
              }}
            />
          </Animated.View>
        )}

        {/* Long-press the empty space around the messages to open the ⋯ menu.
            Requested by the owner 2026-09-16.

            This deliberately does NOT change what a long press on a message
            does. A bubble already handles its own long press (it opens the
            message action sheet), and in React Native a child that claims a
            touch stops it reaching the parent — so this fires only where
            nothing else wanted the gesture: the margins beside the bubbles and
            the empty area below them.

            Scrolling is unaffected for the same reason: once a finger moves,
            the ScrollView takes the responder and the press is cancelled
            before the long-press delay elapses. */}
        {/* #361 step 32 (owner 01 Jan 2027, card design A): "What's changing" — top of the chat, phone/tablet/TV */}
        {changesCardOn && changesNotice && (() => {
          const c = changesNotice.card;
          const tv = Platform.isTV;
          const rtl = RTL_LANGS.includes(changesNotice.lang);
          const dir = { writingDirection: rtl ? ("rtl" as const) : ("ltr" as const), textAlign: rtl ? ("right" as const) : ("left" as const) };
          return (
            <View testID="changes-notice-card" accessibilityRole="summary"
              style={{ marginHorizontal: tv ? 32 : 12, marginTop: 8, marginBottom: 4, borderRadius: 18, borderWidth: 1, borderColor: "rgba(139,92,246,0.40)", backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12 }}>
              <Text style={[{ fontSize: tv ? 18 : 15, fontWeight: "700", color: colors.textPrimary, marginBottom: 4 }, dir]}>{c.title}</Text>
              <Text style={[{ fontSize: tv ? 15 : 13, lineHeight: tv ? 21 : 19, color: colors.textPrimary }, dir]}>{c.lead}</Text>
              {/* TV: the chat column is short — "now free for everyone" stays in the full notice */}
              {!tv ? <Text style={[{ fontSize: 13, lineHeight: 19, color: colors.textPrimary, marginTop: 4 }, dir]}>{c.free}</Text> : null}
              {c.mine ? (
                <View style={{ marginTop: 8, borderRadius: 12, backgroundColor: "rgba(139,92,246,0.14)", paddingHorizontal: 12, paddingVertical: 8 }}>
                  <Text style={[{ fontSize: tv ? 15 : 13, lineHeight: tv ? 21 : 19, color: colors.textPrimary }, dir]}>{c.mine}</Text>
                </View>
              ) : null}
              <View style={{ flexDirection: rtl ? "row-reverse" : "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                <TouchableOpacity testID="changes-notice-see" accessibilityRole="button" hasTVPreferredFocus={tv}
                  onPress={() => { dismissChanges(); openChangesNotice(); }}
                  style={{ borderRadius: 12, paddingHorizontal: 14, paddingVertical: tv ? 6 : 8, backgroundColor: "#7c3aed" }}>
                  <Text style={{ fontSize: tv ? 15 : 13, fontWeight: "600", color: "#ffffff" }}>{c.see}</Text>
                </TouchableOpacity>
                <TouchableOpacity testID="changes-notice-got" accessibilityRole="button" onPress={dismissChanges}
                  style={{ borderRadius: 12, paddingHorizontal: 14, paddingVertical: tv ? 6 : 8, borderWidth: 1, borderColor: "rgba(139,92,246,0.40)" }}>
                  <Text style={{ fontSize: tv ? 15 : 13, fontWeight: "600", color: colors.textPrimary }}>{c.got}</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })()}
        <Pressable
          onLongPress={() => { haptic.tap(); setShowHeaderMenu(true); }}
          delayLongPress={400}
          android_disableSound
          style={{ flex: 1 }}
          // The ⋯ button in the header is the discoverable path; this is a
          // shortcut, so it must not be announced as a control of its own or
          // it would sit in the accessibility tree ahead of every message.
          accessible={false}
          importantForAccessibility="no"
        >
        <FlatList
          ref={scrollViewRef}
          data={listMessages}
          keyExtractor={(item) => item.id}
          renderItem={({ item: message, index }) => {
            const row = ((): React.ReactNode => {
            const prevMsg = index > 0 ? listMessages[index - 1] ?? null : null;
            const prevPrevMsg = index > 1 ? listMessages[index - 2] ?? null : null;
            if (message.isExitQuestion) {
              const retire = () => setMessages((prev) => prev.filter((m) => m.id !== message.id));
              return (
                <ExitQuestionCard
                  lang={message.exitLang}
                  colors={colors}
                  onDone={(thanks) => { retire(); if (thanks) toastRef.current?.show(thanks, "info"); }}
                />
              );
            }
            // Owner 18 Dec 2026: these two lines now wait behind the 🔔 (phoneVisibleMessages keeps them out of the list)
            if (message.isShareLine) return renderShareLine(message);
            if (message.isFeelingHint) return renderFeelingHint(message);
            if (message.isCheckInInvite) {
              // Answering removes the card; its outcome is a toast, never a chat message.
              const retire = () => setMessages((prev) => prev.filter((m) => m.id !== message.id));
              return (
                <CheckInInviteCard
                  lang={message.inviteLang}
                  threadId={message.inviteThreadId}
                  colors={colors}
                  onDone={({ text, kind }) => { retire(); if (text) toastRef.current?.show(text, kind); }}
                  onChooseTime={() => { retire(); navigation.navigate("Settings", { focus: "checkin_reminder" }); }}
                />
              );
            }
            if (message.isQuotaNotice && tokensOnNow) {
              // #361 step 28 (mock-ups C phone / H TV): out of today's free replies, tokens on.
              if (tokCardDismissed[message.id]) return null;
              const guestNow = !accessToken || tokStatus?.guest === true || tokStatus?.signedIn === false;
              const freeN = tokStatus?.dailyFreeReplies ?? tokStatus?.prices?.freeRepliesPerDay ?? 6;
              const crisisParts = tokT.crisisHelp.split("{link}");
              return (
                <View testID="chat-tokens-out-card" style={{ marginHorizontal: 16, marginVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "rgba(139,92,246,0.30)", backgroundColor: colors.surface, padding: 16 }}>
                  <Text style={{ fontSize: Platform.isTV ? 20 : 15, fontWeight: "700", color: colors.textPrimary, marginBottom: 6 }}>{tokenFmt(tokT.outTitle, { n: freeN })}</Text>
                  <Text style={{ fontSize: Platform.isTV ? 17 : 13, color: colors.textSecondary, lineHeight: Platform.isTV ? 24 : 19, marginBottom: 12 }}>{Platform.isTV ? tokT.tvOutBody : tokT.outBody}</Text>
                  {!orgId && (
                    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                      <TouchableOpacity testID="chat-tokens-add" onPress={openBuy} accessibilityRole="button" hasTVPreferredFocus={Platform.isTV}
                        style={{ borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: "#7c3aed" }}>
                        <Text style={{ fontSize: Platform.isTV ? 17 : 13, fontWeight: "700", color: "#ffffff" }}>{guestNow ? tokenFmt(tokT.signInGetWelcome, { w: tokStatus?.prices?.welcomeTokens ?? 60 }) : tokT.addTokens}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity testID="chat-tokens-tomorrow" onPress={() => setTokCardDismissed((d) => ({ ...d, [message.id]: true }))} accessibilityRole="button"
                        style={{ borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9, borderWidth: 1, borderColor: "rgba(139,92,246,0.55)" }}>
                        <Text style={{ fontSize: Platform.isTV ? 17 : 13, fontWeight: "600", color: colors.textPrimary }}>{tokT.tomorrowFine}</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {/* Crisis help is always free and always shown. */}
                  <Text style={{ fontSize: Platform.isTV ? 16 : 12, color: colors.textSecondary, lineHeight: 18, marginTop: 12 }}>
                    {crisisParts[0]}
                    <Text testID="chat-tokens-crisis" accessibilityRole="link" onPress={() => openPage(CRISIS_PROTOCOL_URL)} style={{ color: colors.primary, textDecorationLine: "underline" }}>{tokT.seeCrisisLines}</Text>
                    {crisisParts[1] ?? ""}
                  </Text>
                </View>
              );
            }
            return message.isQuotaNotice ? (
            <View style={{ marginHorizontal: 16, marginVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: "rgba(139,92,246,0.30)", backgroundColor: colors.surface, padding: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Text style={{ fontSize: 16 }}>✨</Text>
                <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textPrimary }}>You've used today's 20 free replies</Text>
              </View>
              <Text style={{ fontSize: 12, color: colors.textSecondary, lineHeight: 18, marginBottom: 12 }}>
                I'm still here, but until your free replies reset, my replies come from your phone and will be simpler. For full replies now, top up or try Plus.
              </Text>
              {!orgId && (
                <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                  {/* Both open the upgrade sheet: it holds the credit packs AND Plus. */}
                  <TouchableOpacity
                    onPress={() => setShowUpgradeSheet(true)}
                    accessibilityRole="button"
                    style={{ borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderColor: "rgba(139,92,246,0.55)" }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary }}>Top up credits</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setShowUpgradeSheet(true)}
                    accessibilityRole="button"
                    style={{ borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: "#7c3aed" }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "600", color: "#ffffff" }}>Get Plus</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : (
            <MemoMessageBubble
              message={message}
              prevMessage={prevMsg}
              prevPrevMessage={prevPrevMsg}
              colors={colors}
              searchMatchIds={searchMatchIds}
              searchActiveMatchId={searchActiveMatchId}
              bookmarks={bookmarks}
              lastSyncStatus={lastSyncStatus}
              dismissedCrisisCards={dismissedCrisisCards}
              reactions={reactions}
              speakingMessageId={speakingMessageId}
              preparingSpeechId={preparingSpeechId}
              companionAvatarSource={companionAvatarSource}
              companionName={toneContext?.companion?.name?.trim() || undefined}
              onLongPress={setActionMessage}
              onDismissCrisisCard={dismissCrisisCard}
              onRetry={(messageId, prevUserText) => {
                setMessages((prev) => prev.filter((m) => m.id !== messageId));
                deleteFromHistory(messageId);
                setInput(prevUserText);
              }}
              onCopy={handleCopyMessage}
              onSpeak={async (id, text) => {
                const gender = toneContext?.companion?.enabled
                  ? toneContext?.companion?.gender
                  : toneContext?.user?.gender as string | undefined;
                const lang = concreteLang(toneContext?.user?.preferredLang);
                setPreparingSpeechId(id);
                speakMessage(
                  id, text, gender, lang,
                  () => { /* 🔴 clear BOTH: a terminal path that never fired onStart (no device voice for this language, a failed fetch) would otherwise leave the speaker spinning forever. */ setPreparingSpeechId(null); setSpeakingMessageId(null); },
                  ttsRate, ttsPitch, await guestTokenNow(),
                  () => { setPreparingSpeechId(null); setSpeakingMessageId(id); },
                  VOICE_QUALITY_IS_TIER_BLIND,
                  () => { setPreparingSpeechId(null); toastRef.current?.show("Voice not available for this language on your device. Either install this language in your mobile or login into Imotara account from Settings", "info"); },
                  undefined,   // emotion — not tracked on the history re-read path
                  () => { toastRef.current?.show(VOICE_QUOTA_NUDGE, "info"); },
                ).catch((e: unknown) => {
                  /* 🔴 LAST RESORT. Every speakMessage call is fire-and-forget, so a throw anywhere inside it used to leave the speaker spinning with nothing to stop it. The spinner must not outlive the attempt, whatever went wrong. */
                  setPreparingSpeechId(null);
                  setSpeakingMessageId(null);
                  console.warn("[chat] speakMessage threw", e);
                });
              }}
              onStopSpeak={() => { stopSpeaking(); setSpeakingMessageId(null); setPreparingSpeechId(null); }}
              onOpenActions={setActionMessage}
              showTimestamps={showMsgTimestamps}
              showSyncBadge={showSyncBadge}
              reactionsSet={chatReactionsSet}
              crisisThreshold={crisisThresholdSetting}
              // 🔴 NOT concreteLang(preferredLang) — that turned "auto" into
              // "en", so anyone who never picked a language got the crisis
              // card in ENGLISH. All 22 translations existed and were
              // unreachable. See crisisCardLangFor.
              lang={crisisCardLangFor(
                toneContext?.user?.preferredLang,
                messages.filter((m) => m.from === "user").slice(-4).map((m) => m.text),
              )}
              isDarkTheme={isDark}
            />
          );})();
            // #344: the software line sits above the first row of a visit and again after 3 h (1 h if 13–17).
            return softwareNoticeAt.has(index) && row ? <View>{renderSoftwareNotice()}{row}</View> : <>{row}</>;
          }}
          initialNumToRender={15}
          maxToRenderPerBatch={8}
          windowSize={10}
          removeClippedSubviews={false}
          contentContainerStyle={{
            paddingHorizontal: 14,
            paddingTop: messages.length <= 2 ? 20 : 4,
            paddingBottom: 8,
            flexGrow: 1,
            justifyContent: messages.length <= 2 ? "flex-end" : "flex-end",
          }}
          onScroll={handleScroll}
          onContentSizeChange={handleListContentSizeChange}
          scrollEventThrottle={50}
          onScrollBeginDrag={() => {
            userScrolledUpRef.current = true;
            // A drag is the person taking the list back. The pin must never
            // fight a finger that is already on the screen.
            pinToBottomUntilRef.current = 0;
          }}
          onScrollEndDrag={() => {
            if (!DEBUG_UI_ENABLED) return;
            if (pullOffset < -60) handleRefresh();
          }}
          ListHeaderComponent={<View>
          {messages.length === 0 && !initialLoadDone && (
            <View style={{ paddingVertical: 40, alignItems: "center" }}>
              {/* #371: "Opening Imotara…" then "Loading your chats…" instead of a bare spinner */}
              <StatusLine text={openStep} testID="chat-open-status" />
            </View>
          )}
          {messages.length === 0 && initialLoadDone && (
            <View style={{ paddingTop: 24, paddingBottom: 16 }}>
              {/* #344: an empty chat is the start of a conversation ⇒ the software line shows here too. */}
              {renderSoftwareNotice()}
              {/* 👋 The companion speaks first — one warm question in the person's own
                  language, instead of grey English text ⇒ lib/welcome/warmWelcome.
                  ⛔ Display only: never saved to History, never sent to the model. */}
              <View
                accessibilityRole="text"
                style={{ alignSelf: "flex-start", maxWidth: "88%", marginBottom: 20, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: "rgba(148, 163, 184, 0.25)", borderWidth: 1, borderColor: "rgba(148, 163, 184, 0.4)" }}
              >
                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary, opacity: 0.75, marginBottom: 2 }}>
                  {effectiveCompanionName}
                </Text>
                {/* #205 (29 Nov 2026): an Arabic / Hebrew / Urdu greeting wrapped onto a LEFT-aligned second line
                    (seen in the simulator) — same right-to-left rule as the message bubbles. */}
                {(() => {
                  const greet = warmWelcomeText(welcomeLang(toneContext?.user?.preferredLang), toneContext?.user?.name);
                  return (
                    <Text style={[{ fontSize: 15, color: colors.textPrimary }, textIsRtl(greet) ? { textAlign: "right", writingDirection: "rtl" } : null, tvUrduStyle(greet, 15, toneContext?.user?.preferredLang)]}>
                      {greet}
                    </Text>
                  );
                })()}
              </View>

              {/* Conversation starters */}
              <Text
                style={[{ fontSize: 11, color: colors.textSecondary, marginBottom: 10, opacity: 0.7 }, isRtlLang(startersFor(welcomeLang(toneContext?.user?.preferredLang)).lang) ? { textAlign: "right", writingDirection: "rtl" } : null, tvUrduStyle(startersFor(welcomeLang(toneContext?.user?.preferredLang)).heading, 11)]}
              >
                {/* #205 (30 Nov 2026): heading + starters in the greeting's language ⇒ lib/welcome/starters.ts */}
                {startersFor(welcomeLang(toneContext?.user?.preferredLang)).heading}
              </Text>
              {/* Arabic / Hebrew / Urdu: the buttons line up from the right, like the greeting above them. */}
              <View style={{ flexDirection: isRtlLang(startersFor(welcomeLang(toneContext?.user?.preferredLang)).lang) ? "row-reverse" : "row", flexWrap: "wrap", gap: 8 }}>
                {startersFor(welcomeLang(toneContext?.user?.preferredLang)).items.map((label, i) => ({ emoji: STARTER_EMOJI[i], label })).map(({ emoji, label }) => (
                  <TouchableOpacity
                    key={label}
                    onPress={() => handleSend(label)}
                    style={{
                      // #205: right-to-left starters put the emoji first, on the right
                      flexDirection: isRtlLang(startersFor(welcomeLang(toneContext?.user?.preferredLang)).lang) ? "row-reverse" : "row",
                      alignItems: "center",
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surfaceSoft,
                      marginBottom: 4,
                    }}
                  >
                    <Text style={[{ fontSize: 14 }, isRtlLang(startersFor(welcomeLang(toneContext?.user?.preferredLang)).lang) ? { marginLeft: 6 } : { marginRight: 6 }]}>{emoji}</Text>
                    <Text style={[{ fontSize: 12, color: colors.textPrimary }, tvUrduStyle(label, 12)]}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Multilingual starters — shows Imotara understands Indian languages.
                  #205: only beside the ENGLISH starters — someone whose greeting and starters are already in
                  their own language does not need a row of other languages. */}
              {startersFor(welcomeLang(toneContext?.user?.preferredLang)).lang === "en" && (<>
              <Text
                style={{ fontSize: 11, color: colors.textSecondary, marginTop: 16, marginBottom: 8, opacity: 0.7 }}
              >
                Or try in your language:
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {[
                  { flag: "🇮🇳", lang: "हिंदी",   text: "मन ठीक नहीं है" },
                  { flag: "🇮🇳", lang: "বাংলা",   text: "মন খারাপ লাগছে" },
                  { flag: "🇮🇳", lang: "தமிழ்",  text: "romba kashtama irukku" },
                  { flag: "🇮🇳", lang: "తెలుగు", text: "chala stress ga undi" },
                  { flag: "🇮🇳", lang: "ಕನ್ನಡ",  text: "tumba bejar agide" },
                  { flag: "🇮🇳", lang: "മലയാളം", text: "valiya vishamamundu" },
                  { flag: "🇮🇳", lang: "ગુજરાતી", text: "man kharap che" },
                  { flag: "🇮🇳", lang: "ਪੰਜਾਬੀ", text: "man kharab aa" },
                  { flag: "🇮🇳", lang: "ଓଡ଼ିଆ",  text: "mana kharap laguchhi" },
                  { flag: "🇮🇳", lang: "मराठी",  text: "man kharab aahe" },
                ].map(({ lang, text }) => (
                  <TouchableOpacity
                    key={lang}
                    onPress={() => handleSend(text)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Text style={{ fontSize: 10, color: colors.primary, fontWeight: "700" }}>{lang}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              </>)}
            </View>
          )}

          {/* Return greeting — shown after >24h absence */}
          {activeTier2Banner === "returnGreeting" && (
            <View {...holdToOpen(() => showCapsuleMenu("Return greeting", () => { setReturnGreetingEnabled(false); AsyncStorage.setItem(RETURN_GREETING_ENABLED_KEY, "0").catch(() => {}); }, () => setShowReturnGreeting(false)))} style={{ marginBottom: 10, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: "rgba(99,102,241,0.35)", backgroundColor: "rgba(99,102,241,0.08)" }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ fontSize: 13, color: colors.textPrimary }}>Welcome back 👋</Text>
                <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} accessibilityRole="button" accessibilityLabel="Options for return greeting" onPress={() => showCapsuleMenu("Return greeting", () => { setReturnGreetingEnabled(false); AsyncStorage.setItem(RETURN_GREETING_ENABLED_KEY, "0").catch(() => {}); }, () => setShowReturnGreeting(false))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="ellipsis-vertical" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
                Good to see you again. How are you feeling today?
              </Text>
            </View>
          )}

          {/* UX-4/EN-2 — emotion continuation / topic-specific session greeting */}
          {activeTier2Banner === "sessionGreeting" && sessionGreeting && (
            <View {...holdToOpen(() => showCapsuleMenu(
                    "Session greeting",
                    () => { AsyncStorage.setItem(SESSION_GREETING_KEY, "0").catch(() => {}); setSessionGreetingEnabled(false); setSessionGreeting(null); },
                    () => setSessionGreeting(null),
                  ))} style={{ marginBottom: 10, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: "rgba(100,116,139,0.3)", backgroundColor: "rgba(51,65,85,0.45)" }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                <Text style={{ fontSize: 13, color: colors.textPrimary, flex: 1, lineHeight: 19 }}>{sessionGreeting}</Text>
                <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} accessibilityRole="button" accessibilityLabel="Options for session greeting"
                  onPress={() => showCapsuleMenu(
                    "Session greeting",
                    () => { AsyncStorage.setItem(SESSION_GREETING_KEY, "0").catch(() => {}); setSessionGreetingEnabled(false); setSessionGreeting(null); },
                    () => setSessionGreeting(null),
                  )}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={{ marginLeft: 8 }}
                >
                  <Ionicons name="ellipsis-vertical" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* moodGlimpse: behind the 🔔 (owner 18 Dec 2026, A–G) — see bellItems */}

          {DEBUG_UI_ENABLED && devQaRunning && (
            <View
              style={{
                marginBottom: 12,
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 12,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ fontSize: 12, color: colors.textPrimary }}>
                QA running…
              </Text>
              <Text
                style={{
                  fontSize: 11,
                  color: colors.textSecondary,
                  marginTop: 2,
                }}
              >
                (DEV only) New runs are blocked until this finishes.
              </Text>
            </View>
          )}

          {DEBUG_UI_ENABLED && (
            <View style={{ marginBottom: 12 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <TouchableOpacity
                  onPress={() =>
                    void runDevQaSuite({ cloudProbe: devQaCloudProbe })
                  }
                  style={{
                    alignSelf: "flex-start",
                    marginRight: 10,
                    marginBottom: 8,
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Text style={{ color: colors.textPrimary, fontSize: 12 }}>
                    Run QA 1–10 (DEV)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    void runDevQaCloudOnly({ cloudProbe: devQaCloudProbe })
                  }
                  style={{
                    alignSelf: "flex-start",
                    marginRight: 10,
                    marginBottom: 8,
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Text style={{ color: colors.textPrimary, fontSize: 12 }}>
                    Run QA 1–10 (Cloud) (DEV)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={async () => {
                    const textToCopy =
                      (DEV_QA_LAST_REPORT || "").trim() ||
                      "No QA report generated yet.";
                    await Clipboard.setStringAsync(textToCopy);
                    debugLog("— IMOTARA DEV QA: copied report to clipboard —");
                  }}
                  style={{
                    alignSelf: "flex-start",
                    marginBottom: 8,
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Text style={{ color: colors.textPrimary, fontSize: 12 }}>
                    Copy QA Report (DEV)
                  </Text>
                </TouchableOpacity>
              </View>

              {/* ✅ Local quick prompts (DEV) */}
              <View
                style={{
                  marginTop: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      color: colors.textSecondary,
                      flex: 1,
                    }}
                  >
                    Local quick prompts (DEV) — tap to fill (auto-sends only in
                    Local mode)
                  </Text>

                  {/* ✅ DEV badge: current analysis mode (no behavior change) */}
                  <View
                    style={{
                      alignSelf: "flex-start",
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                    }}
                  >
                    <Text style={{ fontSize: 11, color: colors.textPrimary }}>
                      {analysisMode === "local" || !cloudSyncAllowed
                        ? "Local"
                        : "Cloud"}
                    </Text>
                  </View>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    marginTop: 8,
                  }}
                >
                  {LOCAL_DEV_TEST_PROMPTS.map((p, idx) => (
                    <TouchableOpacity
                      key={`local-dev-${idx}`}
                      onPress={() => runLocalDevPrompt(p)}
                      style={{
                        alignSelf: "flex-start",
                        marginRight: 8,
                        marginBottom: 8,
                        borderRadius: 999,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.surface,
                        maxWidth: "100%",
                      }}
                    >
                      <Text style={{ color: colors.textPrimary, fontSize: 12 }}>
                        {p}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          )}

          {/* Compatibility Gate (report-only) */}
          {DEBUG_UI_ENABLED &&
            (() => {
              // Find the most recent message (typically bot) that carries compatibility meta
              let compat: any = null;

              for (let i = messages.length - 1; i >= 0; i--) {
                const c = messages[i]?.meta?.compatibility;
                if (c) {
                  compat = c;
                  break;
                }
              }

              if (!compat) return null;

              const summary =
                typeof compat.summary === "string"
                  ? compat.summary
                  : compat.ok === true
                    ? "OK"
                    : "NOT OK";

              return (
                <View
                  style={{
                    marginBottom: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 12,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: "600",
                        color: colors.textSecondary,
                      }}
                    >
                      Compatibility Gate
                    </Text>

                    <Text
                      style={{
                        fontSize: 11,
                        color: colors.textPrimary,
                      }}
                    >
                      {summary}
                    </Text>
                  </View>

                  <Text
                    style={{
                      marginTop: 8,
                      fontSize: 11,
                      color: colors.textSecondary,
                    }}
                  >
                    {JSON.stringify(compat, null, 2)}
                  </Text>
                </View>
              );
            })()}

          </View>}
          ListFooterComponent={(() => {
            const showIntake = intakeStep > 0 && intakeStep <= 3 && messages.filter((m) => m.from === "user").length === 0;
            // #335 (web parity, owner 27 Dec 2026): the next step under the NEWEST reply only — gone once the
            // person answers, while a reply is being written, or in a conversation with a crisis line.
            const step = shownNextStep;
            if (!isTyping && !showIntake && !step) return undefined; // RN 0.88 types: list slots take undefined, not null (same: nothing shown)
            return (
              <View>
                {step && renderNextStep(step)}
                {isTyping && (
                  <Animated.View
                    style={{
                      opacity: typingGlow.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.5, 1],
                      }),
                      transform: [
                        {
                          scale: typingGlow.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.98, 1.03],
                          }),
                        },
                      ],
                    }}
                  >
                    <ImotaraTypingIndicator speed={chatTypingSpeed} />
                  </Animated.View>
                )}
                {isTyping && (
                  <StatusLine text={replyStep} testID="chat-reply-status" style={{ alignSelf: "flex-start", marginLeft: 12, marginTop: 2, marginBottom: 6 }} />
                )}
                {showIntake && (
                  <View style={{ marginHorizontal: 12, marginTop: 8, marginBottom: 6, borderRadius: 14, borderWidth: 1, borderColor: "rgba(99,102,241,0.3)", backgroundColor: colors.surface, padding: 14 }}>
                    <Text style={{ fontSize: 10, fontWeight: "700", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 6 }}>
                      {intakeStep === 1 ? "Step 1 of 3" : intakeStep === 2 ? "Step 2 of 3" : "Step 3 of 3"}
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: "600", color: colors.textPrimary, marginBottom: 10 }}>
                      {intakeStep === 1 ? "How are you feeling right now?" : intakeStep === 2 ? "What brings you here today?" : "What would feel most helpful?"}
                    </Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {(intakeStep === 1
                        ? ["Overwhelmed", "Anxious", "Low", "Okay", "Good", "Just exploring"]
                        : intakeStep === 2
                        ? ["Something happened", "Processing something hard", "Wanting support", "Just checking in", "Curiosity"]
                        : ["Someone to listen", "Gentle guidance", "Space to reflect", "Just being heard"]
                      ).map((chip) => (
                        <TouchableOpacity
                          key={chip}
                          onPress={() => {
                            const updated = [...intakeAnswers] as [string, string, string];
                            updated[intakeStep - 1] = chip;
                            setIntakeAnswers(updated);
                            if (intakeStep < 3) {
                              setIntakeStep((intakeStep + 1) as 1 | 2 | 3);
                            } else {
                              const combined = `I'm feeling ${updated[0].toLowerCase()}. I'm here because: ${updated[1].toLowerCase()}. What I need most: ${updated[2].toLowerCase()}.`;
                              setIntakeStep(0);
                              AsyncStorage.setItem(INTAKE_KEY, "1").catch(() => {});
                              latestInputRef.current = combined;
                              setInput(combined);
                              setTimeout(() => handleSend(combined), 100);
                            }
                          }}
                          style={{ borderRadius: 999, borderWidth: 1, borderColor: "rgba(99,102,241,0.4)", backgroundColor: "rgba(99,102,241,0.12)", paddingHorizontal: 12, paddingVertical: 5 }}
                        >
                          <Text style={{ fontSize: 11, color: colors.primary, fontWeight: "500" }}>{chip}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            );
          })()}
        />
        </Pressable>

      </View>

      {/* New messages button — rendered outside scroll container to avoid overlapping messages */}
      {showScrollButton && !isTyping && (
        <Animated.View
          style={{
            alignItems: "flex-end",
            paddingHorizontal: 16,
            paddingVertical: 4,
            transform: [{ translateY: slideAnim }],
            opacity: fadeAnim,
          }}
        >
          <TouchableOpacity
            onPress={scrollToBottom}
            style={{
              backgroundColor: colors.primary,
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              shadowColor: "#000",
              shadowOpacity: 0.12,
              shadowOffset: { width: 0, height: 1 },
              shadowRadius: 2,
              elevation: 2,
            }}
          >
            <Text style={{ color: colors.onPrimary, fontWeight: "700", fontSize: 12 }}>
              New messages ↓
            </Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Tone reflection moved to Trends tab — check your mood chart there after a session */}

      {/* P4 — Unsent Letter mode banner */}
      {unsentLetterSetup && (
        <View {...holdToOpen(() => showCapsuleMenu("Unsent Letter mode", () => setUnsentLetterSetup(null), () => setUnsentLetterSetup(null)))} style={{
          marginHorizontal: 12, marginBottom: 6, borderRadius: 12, borderWidth: 1,
          borderColor: isDark ? "rgba(167,139,250,0.3)" : "rgba(139,92,246,0.35)",
          backgroundColor: isDark ? "rgba(167,139,250,0.08)" : "rgba(237,233,254,0.85)",
          paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 8,
        }}>
          <Ionicons name="pencil-outline" size={13} color={isDark ? "#a78bfa" : "#6d28d9"} />
          <Text style={{ flex: 1, fontSize: 12, color: isDark ? "#a78bfa" : "#4c1d95" }}>
            Writing to <Text style={{ fontWeight: "700" }}>{unsentLetterSetup.recipientName}</Text> — {effectiveCompanionName} will respond in their voice.
          </Text>
          <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} accessibilityRole="button" accessibilityLabel="Options for Unsent Letter mode" onPress={() => showCapsuleMenu("Unsent Letter mode", () => setUnsentLetterSetup(null), () => setUnsentLetterSetup(null))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="ellipsis-vertical" size={18} color={isDark ? "rgba(167,139,250,0.6)" : "rgba(109,40,217,0.5)"} />
          </TouchableOpacity>
        </View>
      )}

      {/* NF-2 — Grief & Loss space banner */}
      {griefMode && (
        <View {...holdToOpen(() => showCapsuleMenu("Grief & Loss mode", () => setGriefMode(false), () => setGriefMode(false)))} style={{
          marginHorizontal: 12, marginBottom: 6, borderRadius: 12, borderWidth: 1,
          borderColor: isDark ? "rgba(251,113,133,0.3)" : "rgba(244,63,94,0.3)",
          backgroundColor: isDark ? "rgba(251,113,133,0.08)" : "rgba(255,228,230,0.85)",
          paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 8,
        }}>
          <Ionicons name="heart-outline" size={13} color={isDark ? "#fda4af" : "#be123c"} />
          <Text style={{ flex: 1, fontSize: 12, color: isDark ? "#fda4af" : "#9f1239" }}>
            Grief &amp; Loss space — {effectiveCompanionName} will hold this with you, without rushing.
          </Text>
          <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} accessibilityRole="button" accessibilityLabel="Options for Grief and Loss mode" onPress={() => showCapsuleMenu("Grief & Loss mode", () => setGriefMode(false), () => setGriefMode(false))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="ellipsis-vertical" size={18} color={isDark ? "rgba(253,164,175,0.6)" : "rgba(159,18,57,0.5)"} />
          </TouchableOpacity>
        </View>
      )}

      {/* #163 (owner, 21 Nov 2026): while today's free replies are used up, say so
          plainly where the person is typing — not "Offline mode" on every bubble. */}
      {/* #361 step 28 (mock-up C): tokens on ⇒ the quiet token line under the box replaces the strip below. */}
      {tokLine && (tokLine.text || tokLine.action) ? (
        <View testID="chat-token-line" style={{ marginHorizontal: 12, marginBottom: 6, flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", paddingHorizontal: 4 }}>
          {tokLine.text ? <Text style={{ flexShrink: 1, fontSize: Platform.isTV ? 15 : 12, color: tokLine.amber ? colors.warningStrong : colors.textSecondary }}>{tokLine.text}</Text> : null}
          {tokLine.action ? (
            <TouchableOpacity testID="chat-token-line-action" onPress={openBuy} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}>
              <Text style={{ fontSize: Platform.isTV ? 15 : 12, fontWeight: "700", color: "#8b5cf6" }}>{tokLine.actionLabel}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
      {quotaLimited && !orgId && !tokensOnNow && (
        <View style={{
          marginHorizontal: 12, marginBottom: 6,
          flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap",
          borderRadius: 14, borderWidth: 1,
          borderColor: "rgba(139,92,246,0.30)",
          backgroundColor: isDark ? "rgba(139,92,246,0.10)" : "rgba(245,243,255,0.95)",
          paddingHorizontal: 12, paddingVertical: 8,
        }}>
          <Text style={{ flexShrink: 1, fontSize: 12, color: colors.textSecondary }}>
            Simpler replies until your free replies reset
          </Text>
          <TouchableOpacity onPress={() => setShowUpgradeSheet(true)} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#8b5cf6" }}>Top up</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>·</Text>
          <TouchableOpacity onPress={() => setShowUpgradeSheet(true)} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#8b5cf6" }}>Get Plus</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Trial countdown banner */}
      {/* trialCountdown: behind the 🔔 (owner 18 Dec 2026, A–G) — see bellItems */}

      {/* Companion insight, weekly recap, collective pulse, grow nudge, and milestone
          cards are now shown in the Trends tab to keep the chat screen clean. */}

      {/* P1 — Open Loop — minimal one-line chip */}
      {/* openLoop: behind the 🔔 (owner 18 Dec 2026, A–G) — see bellItems */}

      {/* UX-3 — contextual unsent-letter hint */}
      {/* unsentHint: behind the 🔔 (owner 18 Dec 2026, A–G) — see bellItems */}

      {/* Daily check-in removed from Chat — use the Trends tab FeelSection instead */}

      {/* Message undo toast — 5-second window before API fires. ⛔ No hold-to-open here (29 Nov): a slow
          press on Undo must ALWAYS undo — the ⋮ still opens the menu. */}
      {pendingUndo && (
        <View style={{
          marginHorizontal: 12, marginBottom: 6, borderRadius: 14, overflow: "hidden", borderWidth: 1,
          borderColor: isDark ? "rgba(251,191,36,0.3)" : "rgba(217,119,6,0.35)",
          backgroundColor: isDark ? "rgba(120,53,15,0.35)" : "rgba(254,243,199,0.85)",
        }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 8 }}>
            <Text style={{ fontSize: 12, color: isDark ? "rgba(253,230,138,0.9)" : "#92400e" }}>Sending in a moment…</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <TouchableOpacity onPress={handleUndo} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: isDark ? "#fbbf24" : "#b45309", textDecorationLine: "underline" }}>Undo</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Options for message undo" onPress={() => showCapsuleMenu("Message undo", () => { setUndoSettingEnabled(false); AsyncStorage.setItem("imotara.undo.enabled.v1", "0").catch(() => {}); }, () => setPendingUndo(null))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="ellipsis-vertical" size={18} color={isDark ? "rgba(253,230,138,0.5)" : "rgba(146,64,14,0.5)"} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Sentiment seed chips — shown when chat has messages and input is empty */}
      {sentimentChipsEnabled && !sentimentChipsDismissedSession && messages.length > 0 && input.trim() === "" && (
        <View {...holdToOpen(() => showCapsuleMenu("Sentiment chips", () => { setSentimentChipsEnabled(false); AsyncStorage.setItem("imotara.sentiment.chips.enabled.v1", "0").catch(() => {}); }, () => setSentimentChipsDismissedSession(true)))} style={{ flexDirection: "row", paddingHorizontal: 12, paddingBottom: 6, alignItems: "flex-start" }}>
          <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(SENTIMENT_SEEDS_BY_LANG[chatSurface] ?? SENTIMENT_SEEDS_BY_LANG.en).map((seed) => (
              <TouchableOpacity delayLongPress={400} onLongPress={swallowHold}
                key={seed}
                onPress={() => handleInputChange(seed)}
                style={{
                  borderRadius: 20, borderWidth: 1,
                  borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.12)",
                  backgroundColor: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                  paddingHorizontal: 10, paddingVertical: 4,
                }}
              >
                <Text style={{ fontSize: 11, color: isDark ? "rgba(161,161,170,0.9)" : "rgba(71,85,105,0.9)" }}>{seed}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity delayLongPress={400} onLongPress={swallowHold} accessibilityRole="button" accessibilityLabel="Options for sentiment chips" onPress={() => showCapsuleMenu("Sentiment chips", () => { setSentimentChipsEnabled(false); AsyncStorage.setItem("imotara.sentiment.chips.enabled.v1", "0").catch(() => {}); }, () => setSentimentChipsDismissedSession(true))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ paddingLeft: 6 }}>
            <Ionicons name="ellipsis-vertical" size={18} color={isDark ? "rgba(161,161,170,0.5)" : "rgba(71,85,105,0.5)"} />
          </TouchableOpacity>
        </View>
      )}

      {/* 🌿 #16 C: "Welcome back" — a card above the message box, never part of a reply */}
      {/* #361 step 32: one card at a time (owner 18 Dec, A–G) — "welcome back" waits while the notice card shows */}
      {chatCard === "welcomeBack" && welcomeBack && !changesCardOn && (() => {
        const pref = toneContext?.user?.preferredLang;
        const w = welcomeBackText(pref && pref !== "auto" ? pref : (welcomeBack.lang ?? "en"), welcomeBack.topic);
        const wb = welcomeBack;
        const close = () => { void markDismissed(wb); setWelcomeBack(null); };
        return (
          <View accessibilityRole="summary" style={{ marginHorizontal: 12, marginBottom: 8, borderRadius: 16, borderWidth: 1, borderColor: "rgba(139,92,246,0.35)", backgroundColor: colors.surface, paddingHorizontal: 14, paddingVertical: 12 }}>
            {w.lines.map((l, i) => (
              <Text key={i} style={{ fontSize: 13, fontWeight: i === 0 ? "700" : "400", color: colors.textPrimary, marginTop: i === 0 ? 0 : 2 }}>{l}</Text>
            ))}
            <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 8 }}>
              <TouchableOpacity accessibilityRole="button" onPress={() => { void tallyFunnel("welcome_pick"); if (threads?.some?.((t: { id: string }) => t.id === wb.threadId)) setActiveThreadId(wb.threadId); close(); }}
                style={{ borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, marginEnd: 8, backgroundColor: "#7c3aed" }}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: "#ffffff" }}>{w.pick}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={() => { void tallyFunnel("welcome_fresh"); startNewThread(); close(); }}
                style={{ borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: "rgba(139,92,246,0.35)" }}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textPrimary }}>{w.fresh}</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })()}

      {/* ✨ #214 ②: "Why Imotara is different" — one tip, closable */}
      {/* differentTip: behind the 🔔 (owner 18 Dec 2026, A–G) — see bellItems */}

      {/* Input */}
      {/* discovery: behind the 🔔 (owner 18 Dec 2026, A–G) — see bellItems */}

      {/* 🔑 Owner, 29 Nov 2026: asked once — which language will be spoken (the first sentence was mis-heard). */}
      {askVoiceLang && !Platform.isTV && (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
            <Text style={{ flex: 1, fontSize: 13, fontWeight: "600", color: colors.textPrimary, writingDirection: isRtlLang(voiceUiLang) ? "rtl" : "ltr" }}>{voiceUi.whichLang}</Text>
            <TouchableOpacity onPress={() => setAskVoiceLang(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {LANG_NATIVE_NAMES.map((l) => (
              <TouchableOpacity
                key={l.code}
                onPress={() => pickVoiceLang(l.code)}
                accessibilityRole="button"
                style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft }}
              >
                <Text style={{ fontSize: 13, color: colors.textPrimary }}>{l.name}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              onPress={() => pickVoiceLang(null)}
              accessibilityRole="button"
              style={{ paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}
            >
              <Text style={{ fontSize: 13, color: colors.textSecondary }}>{voiceUi.mixedLang}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* TV (#290, owner 20 Dec 2026): the remote could not reach the in-page chips, so on a TV the
          question is its own window — focus stays inside, starts on the screen's language, Back closes.
          Same choices as phones, "Mixed / not sure" included. */}
      {Platform.isTV && (
        <Modal supportedOrientations={["portrait", "landscape"]} visible={askVoiceLang} transparent animationType="fade" onRequestClose={() => setAskVoiceLang(false)}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: "80%", borderRadius: 24, backgroundColor: colors.surface, paddingHorizontal: 32, paddingVertical: 28 }}>
              <Text style={{ fontSize: 26, fontWeight: "700", color: colors.textPrimary, marginBottom: 20, textAlign: "center", writingDirection: isRtlLang(voiceUiLang) ? "rtl" : "ltr" }}>{voiceUi.whichLang}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
                {LANG_NATIVE_NAMES.map((l) => {
                  const focused = tvLangFocus === l.code;
                  return (
                    <Pressable
                      key={l.code}
                      onPress={() => pickVoiceLang(l.code)}
                      onFocus={() => setTvLangFocus(l.code)}
                      onBlur={() => setTvLangFocus((c) => (c === l.code ? null : c))}
                      hasTVPreferredFocus={l.code === (LANG_NATIVE_NAMES.some((x) => x.code === voiceUiLang) ? voiceUiLang : "en")}
                      focusable
                      accessibilityRole="button"
                      style={{ minWidth: 150, alignItems: "center", paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999, borderWidth: focused ? 4 : 1, borderColor: focused ? colors.textPrimary : colors.border, backgroundColor: focused ? colors.surfaceSoft : "transparent", transform: [{ scale: focused ? 1.1 : 1 }] }}
                    >
                      <Text style={{ fontSize: 22, fontWeight: focused ? "700" : "500", color: colors.textPrimary }}>{l.name}</Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => pickVoiceLang(null)}
                  onFocus={() => setTvLangFocus("mixed")}
                  onBlur={() => setTvLangFocus((c) => (c === "mixed" ? null : c))}
                  focusable
                  accessibilityRole="button"
                  style={{ minWidth: 150, alignItems: "center", paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999, borderWidth: tvLangFocus === "mixed" ? 4 : 1, borderColor: tvLangFocus === "mixed" ? colors.textPrimary : colors.border, transform: [{ scale: tvLangFocus === "mixed" ? 1.1 : 1 }] }}
                >
                  <Text style={{ fontSize: 22, color: colors.textSecondary }}>{voiceUi.mixedLang}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}

      <ChatInputBar
        input={input}
        inputHeight={inputHeight}
        isSendDisabled={isSendDisabled}
        voiceState={voiceInput.state as any}
        voiceDurationMs={voiceInput.durationMs}
        colors={colors}
        onChangeText={handleInputChange}
        onContentSizeChange={handleContentSizeChange}
        onSend={() => handleSend()}
        onMicPress={handleMicPress}
        voiceFirst={voiceCloudTranscription ? {
          mode: inputMode,
          strings: voiceUi,
          rtl: isRtlLang(voiceUiLang),
          readAloud: voiceReadAloud,
          onChooseMode: chooseInputMode,
          onToggleReadAloud: toggleVoiceReadAloud,
        } : null}
        firstTime={showFirstTimeTip}
        composerLang={chatSurface}
        billingIssue={billingIssue}
        billingLang={toneContext?.user?.preferredLang && toneContext.user.preferredLang !== "auto" ? toneContext.user.preferredLang : null}
      />
      {renderActionSheet()}

      {/* ── Thread Panel Modal ───────────────────────────────────────── */}
      <Modal supportedOrientations={["portrait", "landscape"]}
        visible={showThreadPanel}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowThreadPanel(false)}
      >
        <View style={{ flex: 1, backgroundColor: colors.background }}>
          {/* Panel header */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 20, paddingBottom: 14, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: colors.textPrimary }}>Conversations</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <TouchableOpacity
                onPress={() => {
                  setShowThreadPanel(false);
                  setUnsentLetterSetup(null);
                  startNewThread();
                }}
                style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: `${colors.primary}22`, borderWidth: 1, borderColor: `${colors.primary}55` }}
                accessibilityRole="button"
                accessibilityLabel="New conversation"
              >
                <Ionicons name="add-outline" size={15} color={colors.primary} />
                <Text style={{ fontSize: 13, color: colors.primary, fontWeight: "600" }}>New</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowThreadPanel(false)} accessibilityRole="button" accessibilityLabel="Close">
                <Ionicons name="close-outline" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Thread list */}
          <FlatList
            data={[...threads].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))}
            keyExtractor={(t) => t.id}
            contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, paddingBottom: 40 }}
            ListEmptyComponent={
              <View style={{ alignItems: "center", paddingTop: 40 }}>
                <Ionicons name="chatbubble-ellipses-outline" size={28} color={colors.textSecondary} style={{ marginBottom: 12 }} />
                <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: "center" }}>No conversations yet.</Text>
              </View>
            }
            renderItem={({ item: t }) => {
              const isActive = t.id === activeThreadId;
              const msgCount = history.filter((h: any) => (h.threadId ?? "default") === t.id).length;
              const lastMsg = history
                .filter((h: any) => (h.threadId ?? "default") === t.id)
                .sort((a: any, b: any) => (b.timestamp ?? 0) - (a.timestamp ?? 0))[0];
              const age = lastMsg
                ? (() => {
                    const diff = Date.now() - lastMsg.timestamp;
                    if (diff < 60_000) return "just now";
                    if (diff < 3_600_000) return `${Math.round(diff / 60_000)}m ago`;
                    if (diff < 86_400_000) return `${Math.round(diff / 3_600_000)}h ago`;
                    return `${Math.round(diff / 86_400_000)}d ago`;
                  })()
                : new Date(t.createdAt).toLocaleDateString();

              return (
                <TouchableOpacity
                  onPress={() => {
                    setActiveThreadId(t.id);
                    setShowThreadPanel(false);
                  }}
                  onLongPress={() => {
                    appAlert(
                      t.title || "Conversation",
                      "What would you like to do?",
                      [
                        {
                          text: "Rename",
                          onPress: () => {
                            if (Platform.OS === "ios") {
                              Alert.prompt(
                                "Rename conversation",
                                "Enter a new name",
                                (newTitle) => {
                                  if (newTitle?.trim()) renameThread(t.id, newTitle.trim());
                                },
                                "plain-text",
                                t.title,
                              );
                            } else {
                              // Android: Alert.prompt not available — use a quick fallback name
                              const ts = new Date().toLocaleDateString();
                              renameThread(t.id, `Conversation ${ts}`);
                            }
                          },
                        },
                        {
                          text: "Delete",
                          style: "destructive",
                          onPress: () => {
                            appAlert("Delete conversation?", "This removes all messages in this conversation from your device.", [
                              { text: "Cancel", style: "cancel" },
                              { text: "Delete", style: "destructive", onPress: () => deleteThread(t.id) },
                            ]);
                          },
                        },
                        { text: "Cancel", style: "cancel" },
                      ],
                    );
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingVertical: 13,
                    paddingHorizontal: 14,
                    marginBottom: 8,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: isActive ? `${colors.primary}55` : colors.border,
                    backgroundColor: isActive ? `${colors.primary}14` : "rgba(255,255,255,0.04)",
                  }}
                  accessibilityRole="button"
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: isActive ? "700" : "500", color: isActive ? colors.primary : colors.textPrimary }}>
                      {t.title || "Conversation"}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                      {msgCount} message{msgCount !== 1 ? "s" : ""} · {age}
                    </Text>
                  </View>
                  {isActive && (
                    <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: colors.primary, marginLeft: 10 }} />
                  )}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </Modal>
      {/* ─────────────────────────────────────────────────────────────── */}

      {/* #368 (owner 31 Dec 2026, "A · Same as website"): on the TV the ••• opens the website-style panel
          (🌐 language · Explore tiles · Your space · Help & safety). Phones keep the list below. */}
      {Platform.isTV ? (
        <TvMenuPanel
          visible={showHeaderMenu}
          onClose={() => setShowHeaderMenu(false)}
          current="Chat"
          onNavigate={(route) => { if (route !== "Chat") navigation.navigate(route); }}
          onBreathing={() => setTimeout(() => setBreathingVisible(true), 300)}
          onUnsent={() => {
            setTimeout(() => setUnsentLetterVisible(true), 300);
            AsyncStorage.setItem(UNSENT_TRIED_KEY, "1").catch(() => {});
            setShowUnsentHint(false);
          }}
          onShare={() => {
            void tallyFunnel("share_menu_click");
            const pref = toneContext?.user?.preferredLang;
            setTimeout(() => { void shareImotara(pref && pref !== "auto" ? pref : "en"); }, 450);
          }}
          griefMode={griefMode}
          onGrief={() => setGriefMode((v) => !v)}
          signedIn={!!user}
          onSignIn={() => navigation.navigate("Settings", { focus: TV_SIGNIN_FOCUS })}
          onSignOut={() => appAlert(
            "Sign out?",
            "Cloud backup switches off when you sign out.",
            [
              { text: "Cancel", style: "cancel" },
              { text: "Sign out", style: "destructive", onPress: () => { signOut().catch(() => {}); } },
            ],
          )}
          planName={prettyTier(displayLicenseTier ?? "FREE")}
          paid={String(displayLicenseTier ?? "FREE").toUpperCase() !== "FREE"}
          onUpgrade={() => setTimeout(() => openBuy(), 350)}
        />
      ) : null}
      {/* ── Header overflow menu ─────────────────────────────────────── */}
      <Modal
        visible={showHeaderMenu && !Platform.isTV}
        transparent
        supportedOrientations={["portrait", "landscape"]}
        animationType="fade"
        onRequestClose={() => setShowHeaderMenu(false)}
      >
        <TouchableOpacity
          {...tvNotFocusable}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-start", alignItems: "flex-end" }}
          activeOpacity={1}
          onPress={() => setShowHeaderMenu(false)}
        >
          <View
            style={{
              marginTop: insets.top + 52,
              // #354: side insets too (iPhone Duo keeps its clock in a strip on the right; landscape notches).
              marginRight: 12 + insets.right,
              backgroundColor: colors.surface,
              borderRadius: 14,
              borderWidth: 0.5,
              borderColor: colors.border,
              minWidth: 220,
              overflow: "hidden",
              // #354: more rows now — never taller than the screen below the bar (small phones scroll).
              maxHeight: Math.max(240, winHeight - insets.top - 52 - insets.bottom - 16),
            }}
          >
          <ScrollView bounces={false} style={{ flexGrow: 0 }}>
            {/* #354 (owner 28 Dec 2026): the old chat header row's items, phones only */}
            {phoneTopBar ? (<>
              <TouchableOpacity
                testID="chatmenu-new"
                onPress={() => { setShowHeaderMenu(false); haptic.tap(); setUnsentLetterSetup(null); startNewThread(); }}
                accessibilityRole="button"
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
              >
                <Ionicons name="add-circle-outline" size={17} color={colors.primary} />
                <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{cmT.newConversation}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="chatmenu-threads"
                onPress={() => { setShowHeaderMenu(false); setShowThreadPanel(true); }}
                accessibilityRole="button"
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
              >
                <Ionicons name="albums-outline" size={17} color={colors.textSecondary} />
                <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{cmT.allConversations}</Text>
              </TouchableOpacity>
              {bellItems.length > 0 ? (
                <TouchableOpacity
                  testID="chatmenu-tips"
                  onPress={() => { setShowHeaderMenu(false); haptic.tap(); setBellOpen(true); }}
                  accessibilityRole="button"
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
                >
                  <Ionicons name="notifications-outline" size={17} color={colors.textSecondary} />
                  <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{cmT.tipsUpdates.replace("{n}", String(bellItems.length))}</Text>
                </TouchableOpacity>
              ) : null}
            </>) : null}
            {!phoneTopBar ? (<>
            {/* AI mode status (read-only, moved from header) */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
              <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: analysisMode === "local" ? "#a78bfa" : "#60a5fa" }} />
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                {analysisMode === "local" ? cmT.onDevice : cmT.cloudActive}
              </Text>
            </View>

            </>) : null}
            {/* #354: phones sign in / out from the account button in the top bar (no second copy here). */}
            {!phoneTopBar ? (<>
            {/* Sign in / Sign out.
                🔑 NEITHER PATH IS INVENTED HERE. "Sign in" NAVIGATES to
                Settings, where the existing sign-in affordance lives — it does
                NOT call signInWithGoogle() directly. On iOS, offering a
                third-party sign-in obliges you to offer Sign in with Apple too
                (`appleSignInAvailable` in auth/SignInPrompt.tsx), so a
                Google-only button bolted on here would be an App Store problem.
                One auth surface, not three. */}
            <TouchableOpacity
              onPress={() => {
                setShowHeaderMenu(false);
                haptic.tap();
                if (user) {
                  appAlert(
                    "Sign out?",
                    "Cloud backup switches off when you sign out.",
                    [
                      { text: "Cancel", style: "cancel" },
                      { text: "Sign out", style: "destructive", onPress: () => { signOut().catch(() => {}); } },
                    ],
                  );
                } else {
                  // #290 TV: land ON "Sign in with your phone" (phones: unchanged, top of Settings).
                  if (Platform.isTV) navigation.navigate("Settings", { focus: TV_SIGNIN_FOCUS });
                  else navigation.navigate("Settings");
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={user ? "Sign out" : "Sign in"}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
            >
              <Ionicons
                name={user ? "log-out-outline" : "log-in-outline"}
                size={17}
                color={user ? colors.textSecondary : colors.primary}
              />
              <Text style={{ color: user ? colors.textPrimary : colors.primary, fontSize: 14 }} numberOfLines={1}>
                {user ? `Sign out${user.email ? ` (${user.email})` : ""}` : "Sign in"}
              </Text>
            </TouchableOpacity>
            </>) : null}

            {/* Search */}
            {messages.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setShowHeaderMenu(false);
                  setShowSearch((v) => {
                    if (v) { setSearchQuery(""); setSearchMatchIndex(0); }
                    return !v;
                  });
                  setTimeout(() => searchInputRef.current?.focus(), 120);
                }}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
              >
                <Ionicons name={showSearch ? "search" : "search-outline"} size={17} color={showSearch ? colors.primary : colors.textSecondary} />
                <Text style={{ color: showSearch ? colors.primary : colors.textPrimary, fontSize: 14 }}>
                  {showSearch ? cmT.closeSearch : cmT.searchMessages}
                </Text>
              </TouchableOpacity>
            )}

            {/* Bookmarks filter */}
            {bookmarks.size > 0 && (
              <TouchableOpacity
                onPress={() => { setShowHeaderMenu(false); setShowBookmarksOnly((v) => !v); }}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
              >
                <Ionicons name={showBookmarksOnly ? "star" : "star-outline"} size={17} color={showBookmarksOnly ? "#fde68a" : colors.textSecondary} />
                <Text style={{ color: showBookmarksOnly ? "#fde68a" : colors.textPrimary, fontSize: 14 }}>
                  {showBookmarksOnly ? cmT.showAll : cmT.showBookmarks}
                </Text>
              </TouchableOpacity>
            )}

            {/* Breathing exercise */}
            <TouchableOpacity
              onPress={() => { setShowHeaderMenu(false); setBreathingVisible(true); }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
            >
              <Ionicons name="pulse-outline" size={17} color={colors.textSecondary} />
              <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{cmT.breathingExercise}</Text>
            </TouchableOpacity>

            {/* Unsent Letter */}
            <TouchableOpacity
              onPress={() => {
                setShowHeaderMenu(false);
                setUnsentLetterVisible(true);
                AsyncStorage.setItem(UNSENT_TRIED_KEY, "1").catch(() => {});
                setShowUnsentHint(false);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
            >
              <Ionicons name="pencil-outline" size={17} color={unsentLetterSetup ? "#a78bfa" : colors.textSecondary} />
              <Text style={{ color: unsentLetterSetup ? "#a78bfa" : colors.textPrimary, fontSize: 14 }}>{cmTv.unsent}</Text>
            </TouchableOpacity>

            {/* #196 (owner, 1 Dec 2026): Share Imotara — always here, share without being asked */}
            <TouchableOpacity
              onPress={() => {
                setShowHeaderMenu(false);
                haptic.tap();
                void tallyFunnel("share_menu_click");
                const pref = toneContext?.user?.preferredLang;
                // ⚠️ iOS drops a share sheet asked for while this menu (a Modal) is still fading out —
                // simulator 3 Dec: the menu closed and nothing opened, twice. Ask after the fade.
                setTimeout(() => { void shareImotara(pref && pref !== "auto" ? pref : "en"); }, 450);
              }}
              accessibilityRole="button"
              accessibilityLabel={shareCopy(cmLang).menu}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
            >
              <Ionicons name="share-social-outline" size={17} color={colors.textSecondary} />
              <Text style={{ color: colors.textPrimary, fontSize: 14 }} numberOfLines={1}>{shareCopy(cmLang).menu}</Text>
            </TouchableOpacity>

            {/* NF-2 — Grief & Loss space */}
            <TouchableOpacity
              onPress={() => {
                setShowHeaderMenu(false);
                setGriefMode((v) => !v);
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
            >
              <Ionicons name="heart-outline" size={17} color={griefMode ? "#fda4af" : colors.textSecondary} />
              <Text style={{ color: griefMode ? "#fda4af" : colors.textPrimary, fontSize: 14 }}>{griefMode ? cmTv.griefExit : cmTv.grief}</Text>
            </TouchableOpacity>

            {/* Dark / Light mode toggle */}
            <TouchableOpacity
              onPress={() => { setShowHeaderMenu(false); toggleTheme(); }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
            >
              <Ionicons name={isDark ? "sunny-outline" : "moon-outline"} size={17} color={colors.textSecondary} />
              <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{isDark ? cmT.switchLight : cmT.switchDark}</Text>
            </TouchableOpacity>

            {/* Clear chat */}
            {messages.length > 0 && (
              <TouchableOpacity
                onPress={() => { setShowHeaderMenu(false); handleClearLocalChat(); }}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13 }}
              >
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
                <Text style={{ color: colors.danger, fontSize: 14 }}>{cmT.clearChat}</Text>
              </TouchableOpacity>
            )}
            {/* #354 mock-up: cloud/on-device line, then "Why Imotara is different" last */}
            {phoneTopBar ? (<>
            {/* AI mode status (read-only, moved from header) */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 0.5, borderTopColor: colors.border, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
              <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: analysisMode === "local" ? "#a78bfa" : "#60a5fa" }} />
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                {analysisMode === "local" ? cmT.onDevice : cmT.cloudActive}
              </Text>
            </View>

              <TouchableOpacity
                testID="chatmenu-why"
                onPress={() => { setShowHeaderMenu(false); haptic.tap(); setWhyOpen(true); }}
                accessibilityRole="button"
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
              >
                <Ionicons name="information-circle-outline" size={17} color={colors.textSecondary} />
                <Text style={{ color: colors.textPrimary, fontSize: 14 }}>{getDifferentStrings(cmLang).tipTitle}</Text>
              </TouchableOpacity>
            </>) : null}
          </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
      {/* ─────────────────────────────────────────────────────────────── */}

      <BreathingModal
        visible={breathingVisible}
        onClose={() => setBreathingVisible(false)}
      />

      <UnsentLetterModal
        visible={unsentLetterVisible}
        colors={colors}
        onStart={(setup) => {
          setUnsentLetterSetup(setup);
          setUnsentLetterVisible(false);
          startNewThread(`Unsent letter to ${setup.recipientName}`);
          const prefill = `Dear ${setup.recipientName},\n\n`;
          setInput(prefill);
          latestInputRef.current = prefill;
        }}
        onCancel={() => setUnsentLetterVisible(false)}
      />

      {/* Sign-in prompt — after the first real conversation, never over a crisis (#100) */}
      <SignInPrompt
        ready={shouldOfferSignIn({
          userMessageCount: messages.filter((m) => m.from === "user").length,
          lastMessageFrom: messages.length ? [...messages].sort((a, b) => a.timestamp - b.timestamp)[messages.length - 1].from : undefined,
          crisisInThread: messages.some((m) => m.from === "user" && detectMobileCrisisTier(m.text ?? "") > 0),
        })}
      />

      {showUpgradeSheet && (
        <UpgradeSheet
          visible={true}
          onClose={() => setShowUpgradeSheet(false)}
          currentTier={licenseTier ?? null}
          onPurchaseComplete={async () => {
            setShowUpgradeSheet(false);
            await refreshLicense().catch(() => {});
            try {
              const raw = await AsyncStorage.getItem("imotara_license_tier_v1");
              if (raw && setLicenseTier) setLicenseTier(normaliseTier(raw));
            } catch { /* fail-open */ }
          }}
        />
      )}

      {/* Error / info toast — non-intrusive, auto-dismisses */}
      <Toast ref={toastRef} />
      </View>{/* end iPad centering wrapper */}

      {/* Companion quick panel — swipe right to open, swipe left or tap backdrop to close */}
      <CompanionQuickPanel
        visible={companionPanelVisible}
        onClose={() => setCompanionPanelVisible(false)}
        toneContext={toneContext}
        setToneContext={setToneContext}
        accessToken={accessToken ?? undefined}
      />

      {/* Plan & Support quick panel — swipe left to open, swipe right or tap backdrop to close */}
      <PlanSupportQuickPanel
        visible={planPanelVisible}
        onClose={() => setPlanPanelVisible(false)}
        licenseTier={licenseTier}
        licenseExpiresAt={licenseExpiresAt}
        emotionInsightsEnabled={emotionInsightsEnabled}
        setEmotionInsightsEnabled={setEmotionInsightsEnabled}
        refreshLicense={refreshLicense}
        setLicenseTier={setLicenseTier}
        orgId={orgId}
        orgName={orgName}
        orgRole={orgRole}
        orgBillingType={orgBillingType}
      />
    </View>
      {tvVoiceOn && tvVoiceView ? (
        <TvVoiceFirst
          lang={voiceUiLang}
          phase={tvTalkPhase(voiceInput.state, isTyping, speakingMessageId !== null, voiceInput.starting === true)}
          youSaid={tvVoiceView.youSaid}
          reply={tvVoiceView.reply}
          crisis={tvVoiceView.crisis}
          resources={getCrisisResourcesForCountry(resolveCrisisCountry())}
          onTalk={() => { void handleMicPress(); }}
          onWholeChat={() => setTvWholeChat(true)}
          onHistory={() => navigation.navigate("History")}
          onSettings={() => navigation.navigate("Settings")}
          bell={bellItems.length > 0 ? { label: capsuleUi.bellLabel, onPress: () => setBellOpen(true) } : null}
        />
      ) : null}
      {/* 🔔 the sheet (owner 18 Dec 2026, E) — the tucked-away capsules, each with its own buttons */}
      {/* #214b ③ card */}
      <Modal supportedOrientations={["portrait", "landscape"]} visible={whyOpen} transparent animationType="fade" onRequestClose={() => setWhyOpen(false)}>
        {(() => {
          const t = getDifferentStrings(chatSurface);
          const rtl = isRtlLang(chatSurface);
          const align = { writingDirection: rtl ? "rtl" as const : "ltr" as const, textAlign: rtl ? "right" as const : "left" as const };
          return (
            <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)" }} onPress={() => setWhyOpen(false)} accessibilityRole="button" accessibilityLabel={t.close}>
              <Pressable
                onPress={() => {}}
                testID="why-different-card"
                style={{ marginTop: insets.top + 56, marginHorizontal: 10, ...(winWidth >= 768 ? { width: 440, maxWidth: winWidth - 20, alignSelf: rtl ? "flex-end" as const : "flex-start" as const } : {}), maxHeight: "75%", borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: isDark ? "#16131f" : "#ffffff", padding: 14 }}
              >
                <View style={{ flexDirection: rtl ? "row-reverse" : "row", alignItems: "center", marginBottom: 6 }}>
                  <Text style={[{ flex: 1, fontSize: 14, fontWeight: "700", color: colors.textPrimary }, align]}>{t.tipTitle}</Text>
                  <TouchableOpacity onPress={() => setWhyOpen(false)} accessibilityRole="button" accessibilityLabel={t.close} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Text style={{ fontSize: 16, color: colors.textSecondary }}>✕</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView>
                  <Text style={[{ fontSize: 12, color: colors.textSecondary, marginBottom: 10, lineHeight: 18 }, align]}>{t.welcome}</Text>
                  {t.tips.map((tip, i) => (
                    <View key={i} style={{ flexDirection: rtl ? "row-reverse" : "row", gap: 8, marginBottom: 6 }}>
                      <Text style={{ fontSize: 12, color: colors.indigo }}>•</Text>
                      <Text style={[{ flex: 1, fontSize: 12, color: colors.textPrimary, lineHeight: 18 }, align]}>{tip}</Text>
                    </View>
                  ))}
                </ScrollView>
              </Pressable>
            </Pressable>
          );
        })()}
      </Modal>

      <Modal supportedOrientations={["portrait", "landscape"]} visible={bellOpen && bellItems.length > 0} transparent animationType="fade" onRequestClose={() => setBellOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)" }} onPress={() => setBellOpen(false)} accessibilityRole="button" accessibilityLabel={capsuleUi.close} {...tvNotFocusable}>
          <Pressable
            {...tvNotFocusable}
            onPress={() => {}}
            testID="capsule-bell-sheet"
            // #267 H: on iPad / wide screens the sheet stretched across the whole screen — keep it a phone-sized
            // panel under the 🔔 (right; left in right-to-left languages). Phones unchanged.
            style={{ marginTop: insets.top + 56, marginHorizontal: 10, ...(winWidth >= 768 ? { width: 440, maxWidth: winWidth - 20, alignSelf: isRtlLang(chatSurface) ? "flex-start" as const : "flex-end" as const } : {}), maxHeight: "70%", borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: isDark ? "#16131f" : "#ffffff", paddingTop: 10, paddingBottom: 6 }} // solid — never see-through
          >
            <View style={{ flexDirection: isRtlLang(chatSurface) ? "row-reverse" : "row", alignItems: "center", paddingHorizontal: 14, marginBottom: 8 }}>
              <Text style={{ flex: 1, fontSize: 13, fontWeight: "700", color: colors.textPrimary, writingDirection: isRtlLang(chatSurface) ? "rtl" : "ltr", textAlign: isRtlLang(chatSurface) ? "right" : "left" }}>{capsuleUi.bellLabel}</Text>
              <TouchableOpacity onPress={() => setBellOpen(false)} accessibilityRole="button" accessibilityLabel={capsuleUi.close} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {bellItems.map(([name, el, menu]) => (
                <View key={name} style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
                  <View style={{ flex: 1 }}>{el}</View>
                  {menu && (
                    <TouchableOpacity
                      onPress={() => showCapsuleMenu(name, () => hideCapsuleForever(name), () => hideCapsuleNow(name))}
                      accessibilityRole="button"
                      accessibilityLabel={capsuleUi.moreOptions}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={{ paddingEnd: 10 }}
                    >
                      <Ionicons name="ellipsis-vertical" size={16} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}
