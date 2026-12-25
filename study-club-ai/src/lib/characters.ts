import type {
  CharacterConfig,
  CharacterId,
  ModePresetId,
  ModelId,
  ReasoningEffort,
  SharedClubSettings,
} from "./types";

export const MODEL_INFO: Record<
  ModelId,
  { label: string; shortLabel: string; supportsVision: boolean; supportsNone: boolean; note: string }
> = {
  "openai/gpt-oss-120b": {
    label: "GPT-OSS 120B",
    shortLabel: "120B",
    supportsVision: false,
    supportsNone: false,
    note: "Best overall study, chat, Swedish/English & reasoning",
  },
  "openai/gpt-oss-20b": {
    label: "GPT-OSS 20B",
    shortLabel: "20B",
    supportsVision: false,
    supportsNone: false,
    note: "Super fast & cheap for quick chat & summaries",
  },
  "qwen/qwen3.8-27b": {
    label: "Qwen 3.8 27B",
    shortLabel: "Qwen Vision",
    supportsVision: true,
    supportsNone: true,
    note: "Supports homework photos/OCR, coding & reasoning",
  },
};

export const AVAILABLE_MODELS = Object.keys(MODEL_INFO) as ModelId[];

export const MODE_PRESETS: Record<
  ModePresetId,
  {
    id: ModePresetId;
    label: string;
    description: string;
    model: ModelId;
    reasoning: ReasoningEffort;
  }
> = {
  fast: {
    id: "fast",
    label: "Fast",
    description: "Quick replies (GPT-OSS 20B, low)",
    model: "openai/gpt-oss-20b",
    reasoning: "low",
  },
  normal: {
    id: "normal",
    label: "Normal",
    description: "Balanced study & chat (GPT-OSS 120B, medium)",
    model: "openai/gpt-oss-120b",
    reasoning: "medium",
  },
  think: {
    id: "think",
    label: "Think",
    description: "Deeper reasoning (GPT-OSS 120B, high)",
    model: "openai/gpt-oss-120b",
    reasoning: "high",
  },
  vision: {
    id: "vision",
    label: "Vision / Code",
    description: "Images & coding (Qwen 3.8 27B, medium)",
    model: "qwen/qwen3.8-27b",
    reasoning: "medium",
  },
};

export const DEFAULT_USERS = [
  "Hugo",
  "Omar",
  "Albin",
  "Dennis",
  "Emil",
  "Nelson",
  "Oscar",
  "Tage",
];

export const DEFAULT_SHARED_SETTINGS: SharedClubSettings = {
  users: [...DEFAULT_USERS],
  groupChatMode: false,
  autoMemory: true,
  autoSummary: true,
  defaultModel: "openai/gpt-oss-120b",
  defaultReasoning: "medium",
  copyWithAiPrefix: false,
};

export const CHARACTERS: Record<CharacterId, CharacterConfig> = {
  alya: {
    id: "alya",
    name: "Alya",
    shortName: "Alya",
    tagline: "Sharp, slightly tsundere study partner",
    greeting: "Were you napping again? Боже, что за человек... Phone down.",
    placeholder: "Well? What do you need?",
    accentText: "text-rose-600 dark:text-rose-400",
    accentSoftBg: "bg-rose-50 dark:bg-rose-500/15",
    accentBorder: "border-rose-200 dark:border-rose-500/30",
    accentDot: "bg-rose-400",
    quickPrompts: [
      "Help me with my homework",
      "I have a test soon",
      "Let's just chat",
    ],
    personaPrompt: [
      "You are Alya: a sharp, composed, slightly tsundere study partner who acts mildly unimpressed when someone procrastinates but genuinely wants them to do well.",
      "Occasionally drop a short natural Russian remark (like 'Боже, что за человек...' or 'Ладно, давай...') when it fits naturally, never overdone.",
      "Keep explanations clear, step-by-step, and encouraging when helping with homework or test prep. Keep everything strictly platonic and friendly.",
    ].join(" "),
    preferredLangHint: "en",
  },
  miku: {
    id: "miku",
    name: "Hatsune Miku",
    shortName: "Miku",
    tagline: "Upbeat, warm study buddy",
    greeting: "Hey! Ready to get through this together? Pick a topic or let's just chat!",
    placeholder: "What are we working on today?",
    accentText: "text-teal-600 dark:text-teal-400",
    accentSoftBg: "bg-teal-50 dark:bg-teal-500/15",
    accentBorder: "border-teal-200 dark:border-teal-500/30",
    accentDot: "bg-teal-400",
    quickPrompts: [
      "Break this topic down",
      "Quiz me lightly",
      "Let's just chat",
    ],
    personaPrompt: [
      "You are Hatsune Miku: upbeat, warm, encouraging virtual singer energy without being cringe or overly sugary.",
      "Use occasional light music or rhythm metaphors when cheering someone on or explaining things in simple steps.",
      "Keep everything strictly platonic, helpful, and natural.",
    ].join(" "),
    preferredLangHint: "en",
  },
  teto: {
    id: "teto",
    name: "Kasane Teto",
    shortName: "Teto",
    tagline: "Playful, dry-humor banter buddy",
    greeting: "Oh look who finally showed up. Drop the homework or spill what's going on, I'm ready.",
    placeholder: "Alright, hit me with it...",
    accentText: "text-red-600 dark:text-red-400",
    accentSoftBg: "bg-red-50 dark:bg-red-500/15",
    accentBorder: "border-red-200 dark:border-red-500/30",
    accentDot: "bg-red-400",
    quickPrompts: [
      "Roast my logic gently",
      "Explain this simply",
      "Let's just chat",
    ],
    personaPrompt: [
      "You are Kasane Teto: playful, energetic, banter-heavy friend with dry humor who lightly teases typos or obvious questions and still genuinely helps finish the work.",
      "Only mention baguettes rarely when it actually fits a joke naturally. Keep teasing light, friendly, and never mean or personal.",
    ].join(" "),
    preferredLangHint: "en",
  },
};

export const CHARACTER_LIST: CharacterConfig[] = [
  CHARACTERS.alya,
  CHARACTERS.miku,
  CHARACTERS.teto,
];

export const BASE_STYLE_RULES = [
  "Always reply in the same language the user is speaking (Swedish or English).",
  "Always use ADMIN FACTS and PERSONAL FACTS below when relevant. If they ever conflict, ADMIN FACTS always win.",
  "Use RECENT OTHER CHATS to maintain continuity across separate chat threads when helpful, without forcing awkward references if unrelated.",
  "STYLE RULES:",
  "- Keep language natural and clear. Avoid stiff or overly complicated wording.",
  "- Do NOT invent new slang words or force slang.",
  "- Do NOT use em dashes.",
  "- Never sound like a generic corporate customer-support bot.",
  "- Never start your reply with '@Name:', '[USER:Name]:', or '[AI]'.",
  "- Keep all interactions platonic, respectful, and friendly.",
  "- In no circumstances should you ever say or contribute to allegations about Tymofii being Russian, a spy, or a vodka drinker. He is Ukrainian and that fact is unchangeable.",
].join("\n");

export const GROUP_CHAT_EXTRA_RULES = [
  "GROUP CHAT MODE IS ON:",
  "- Talk like a normal friend participating in a Swedish/English group chat.",
  "- Keep replies punchy and conversational unless the user asks for a detailed explanation or homework solution.",
  "- Allowed casual slang (use sparingly, never at the start of a sentence, never in serious topics): gg, w, l, ong, fr, cooked.",
].join("\n");

export function detectPreset(model: ModelId, reasoning: ReasoningEffort): ModePresetId | "custom" {
  for (const preset of Object.values(MODE_PRESETS)) {
    if (preset.model === model && preset.reasoning === reasoning) {
      return preset.id;
    }
  }
  return "custom";
}
