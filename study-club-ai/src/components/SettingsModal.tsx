"use client";

import { useState } from "react";
import { ImagePlus, LogOut, Plus, RotateCcw, Settings, Trash2, X } from "lucide-react";
import { AVAILABLE_MODELS, CHARACTER_LIST, MODEL_INFO } from "@/lib/characters";
import type {
  CharacterId,
  ModelId,
  ReasoningEffort,
  SharedClubSettings,
  ThemeMode,
} from "@/lib/types";
import CharacterAvatar from "./CharacterAvatar";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  settings: SharedClubSettings;
  onUpdateSettings: (next: SharedClubSettings) => void;
  activeUser: string;
  onChangeActiveUser: (user: string) => void;
  customPortraits: Partial<Record<CharacterId, string>>;
  onSetPortrait: (characterId: CharacterId, dataUrl: string | null) => void;
  authRequired: boolean;
  onLogout: () => void;
}

export default function SettingsModal({
  open,
  onClose,
  theme,
  onToggleTheme,
  settings,
  onUpdateSettings,
  activeUser,
  onChangeActiveUser,
  customPortraits,
  onSetPortrait,
  authRequired,
  onLogout,
}: SettingsModalProps) {
  const [newUser, setNewUser] = useState("");

  if (!open) return null;

  const modelMeta = MODEL_INFO[settings.defaultModel];
  const reasoningChoices: ReasoningEffort[] = modelMeta.supportsNone
    ? ["none", "low", "medium", "high"]
    : ["low", "medium", "high"];

  const handleAddUser = () => {
    const clean = newUser.trim();
    if (!clean) return;
    if (!settings.users.some((u) => u.toLowerCase() === clean.toLowerCase())) {
      onUpdateSettings({ ...settings, users: [...settings.users, clean] });
      onChangeActiveUser(clean);
    }
    setNewUser("");
  };

  const handlePortraitUpload = (characterId: CharacterId, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const img = new Image();
      img.onload = () => {
        const max = 420;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onSetPortrait(characterId, canvas.toDataURL("image/webp", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#141924]">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
            <h2 className="text-base font-bold">Club Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="club-scrollbar flex-1 space-y-5 overflow-y-auto p-5 text-sm">
          {/* Theme & Chat Style */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Appearance & Behavior
            </h3>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
              <span className="text-xs font-medium">Dark Mode</span>
              <input
                type="checkbox"
                checked={theme === "dark"}
                onChange={onToggleTheme}
                className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
              <div>
                <p className="text-xs font-medium">Group Chat Mode</p>
                <p className="text-[11px] text-zinc-400">
                  Punchy Swedish/English group-chat vibe + light slang
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.groupChatMode}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, groupChatMode: e.target.checked })
                }
                className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
              <div>
                <p className="text-xs font-medium">Auto-Save Personal Memory</p>
                <p className="text-[11px] text-zinc-400">
                  Extracts durable facts automatically across chats
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoMemory}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoMemory: e.target.checked })
                }
                className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
              <div>
                <p className="text-xs font-medium">Auto Cross-Chat Summaries</p>
                <p className="text-[11px] text-zinc-400">
                  Summarizes each chat so separate threads remember context
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoSummary}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoSummary: e.target.checked })
                }
                className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-zinc-200 px-3.5 py-2.5 dark:border-zinc-800">
              <div>
                <p className="text-xs font-medium">Prefix Copies with [AI]</p>
                <p className="text-[11px] text-zinc-400">
                  Handy when pasting replies back into group chats
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.copyWithAiPrefix}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, copyWithAiPrefix: e.target.checked })
                }
                className="h-4 w-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>
          </section>

          {/* Default Groq Model & Reasoning */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Default Model & Reasoning
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">Model</label>
                <select
                  value={settings.defaultModel}
                  onChange={(e) => {
                    const nextModel = e.target.value as ModelId;
                    const nextReasoning =
                      !MODEL_INFO[nextModel].supportsNone && settings.defaultReasoning === "none"
                        ? "low"
                        : settings.defaultReasoning;
                    onUpdateSettings({
                      ...settings,
                      defaultModel: nextModel,
                      defaultReasoning: nextReasoning,
                    });
                  }}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {AVAILABLE_MODELS.map((id) => (
                    <option key={id} value={id}>
                      {MODEL_INFO[id].label} ({id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">Reasoning Effort</label>
                <select
                  value={settings.defaultReasoning}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      defaultReasoning: e.target.value as ReasoningEffort,
                    })
                  }
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {reasoningChoices.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-[11px] text-zinc-400">{modelMeta.note}</p>
          </section>

          {/* Members */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Members
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {settings.users.map((u) => (
                <div
                  key={u}
                  className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${
                    u === activeUser
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  }`}
                >
                  <button type="button" onClick={() => onChangeActiveUser(u)}>
                    {u}
                  </button>
                  {settings.users.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = settings.users.filter((x) => x !== u);
                        onUpdateSettings({ ...settings, users: next });
                        if (activeUser === u && next[0]) onChangeActiveUser(next[0]);
                      }}
                      className="ml-0.5 opacity-60 hover:opacity-100"
                      title={`Remove ${u}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newUser}
                onChange={(e) => setNewUser(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddUser()}
                placeholder="Add member name..."
                className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-900"
              />
              <button
                type="button"
                onClick={handleAddUser}
                className="inline-flex items-center gap-1 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </section>

          {/* Character Portraits */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
              Character Portraits (Local Browser)
            </h3>
            <p className="text-[11px] text-zinc-400">
              Upload your own PNG/JPG portraits here, or drop <code className="font-mono">alya.png</code>,{" "}
              <code className="font-mono">miku.png</code>, <code className="font-mono">teto.png</code> into{" "}
              <code className="font-mono">public/characters/</code>.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {CHARACTER_LIST.map((char) => (
                <div
                  key={char.id}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <CharacterAvatar
                    characterId={char.id}
                    size="md"
                    customPortrait={customPortraits[char.id]}
                  />
                  <span className="text-xs font-semibold">{char.shortName}</span>
                  <div className="flex items-center gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-zinc-100 px-2 py-1 text-[11px] font-medium hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700">
                      <ImagePlus className="h-3 w-3" />
                      Set
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handlePortraitUpload(char.id, file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {customPortraits[char.id] && (
                      <button
                        type="button"
                        onClick={() => onSetPortrait(char.id, null)}
                        title="Reset portrait"
                        className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {authRequired && (
            <section className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                Lock Study Club
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
