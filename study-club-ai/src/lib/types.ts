export type CharacterId = "alya" | "miku" | "teto";
export type ReasoningEffort = "none" | "low" | "medium" | "high";
export type ModelId =
  | "openai/gpt-oss-120b"
  | "openai/gpt-oss-20b"
  | "qwen/qwen3.8-27b";

export type ModePresetId = "fast" | "normal" | "think" | "vision";
export type StorageMode = "redis" | "file" | "client";
export type ThemeMode = "light" | "dark";

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  shortName: string;
  tagline: string;
  greeting: string;
  placeholder: string;
  accentText: string;
  accentSoftBg: string;
  accentBorder: string;
  accentDot: string;
  quickPrompts: string[];
  personaPrompt: string;
  preferredLangHint: "en" | "sv";
}

export interface AttachmentMeta {
  name: string;
  kind: "image" | "text";
  size: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  user?: string;
  content: string;
  createdAt: number;
  characterId?: CharacterId;
  modelUsed?: string;
  attachments?: AttachmentMeta[];
}

export interface ChatThread {
  id: string;
  title: string;
  characterId: CharacterId;
  messages: ChatMessage[];
  summary: string;
  keywords: string[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AdminFact {
  key: string;
  value: string;
  time: number;
}

export interface PersonalFact {
  key: string;
  value: string;
  time: number;
}

export type PersonalMemory = Record<string, PersonalFact[]>;

export interface SharedClubSettings {
  users: string[];
  groupChatMode: boolean;
  autoMemory: boolean;
  autoSummary: boolean;
  defaultModel: ModelId;
  defaultReasoning: ReasoningEffort;
  copyWithAiPrefix: boolean;
}

export interface ClubStatePayload {
  storageMode: StorageMode;
  threads: ChatThread[];
  adminMemory: AdminFact[];
  personalMemory: PersonalMemory;
  settings: SharedClubSettings;
  syncedAt: number;
}

export interface PendingAttachment {
  id: string;
  name: string;
  kind: "image" | "text";
  mimeType: string;
  size: number;
  dataUrl?: string;
  textContent?: string;
}

export interface AuthStatus {
  required: boolean;
  authenticated: boolean;
}

export interface FullBackupExport {
  version: 2;
  exportedAt: number;
  threads: ChatThread[];
  adminMemory: AdminFact[];
  personalMemory: PersonalMemory;
  settings: SharedClubSettings;
}
