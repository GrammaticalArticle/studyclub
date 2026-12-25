"use client";

import { useState } from "react";
import {
  Brain,
  Check,
  Pencil,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { CHARACTERS } from "@/lib/characters";
import type { CharacterId, ChatThread, StorageMode } from "@/lib/types";
import CharacterAvatar from "./CharacterAvatar";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  threads: ChatThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onNewThread: (characterId?: CharacterId) => void;
  onRenameThread: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteThread: (id: string) => void;
  onOpenMemory: (tab?: "admin" | "personal" | "cross" | "data") => void;
  onOpenSettings: () => void;
  storageMode: StorageMode;
  customPortraits: Partial<Record<CharacterId, string>>;
  adminCount: number;
  personalCount: number;
}

export default function Sidebar({
  open,
  onClose,
  threads,
  activeThreadId,
  onSelectThread,
  onNewThread,
  onRenameThread,
  onTogglePin,
  onDeleteThread,
  onOpenMemory,
  onOpenSettings,
  storageMode,
  customPortraits,
  adminCount,
  personalCount,
}: SidebarProps) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  const filtered = threads.filter((t) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      t.summary.toLowerCase().includes(q) ||
      CHARACTERS[t.characterId]?.name.toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });

  const startEdit = (thread: ChatThread) => {
    setEditingId(thread.id);
    setDraftTitle(thread.title);
  };

  const commitEdit = () => {
    if (editingId && draftTitle.trim()) {
      onRenameThread(editingId, draftTitle.trim());
    }
    setEditingId(null);
    setDraftTitle("");
  };

  const syncLabel =
    storageMode === "redis"
      ? "Cloud Sync (Shared)"
      : storageMode === "file"
      ? "Local Server File"
      : "Browser Storage";

  const syncDot =
    storageMode === "redis"
      ? "bg-emerald-500"
      : storageMode === "file"
      ? "bg-amber-500"
      : "bg-zinc-400";

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/30 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-zinc-200 bg-white transition-transform duration-200 ease-out dark:border-zinc-800 dark:bg-[#11151f] lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full lg:hidden"
        }`}
      >
        <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold tracking-tight">Study Club</span>
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              {threads.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 p-3">
          <button
            type="button"
            onClick={() => {
              onNewThread();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/70 dark:focus:border-zinc-600"
            />
          </div>
        </div>

        <div className="club-scrollbar flex-1 space-y-1 overflow-y-auto px-2 pb-3">
          {sorted.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-zinc-400">
              No chats match your search.
            </p>
          ) : (
            sorted.map((thread) => {
              const isActive = thread.id === activeThreadId;
              const char = CHARACTERS[thread.characterId] ?? CHARACTERS.alya;
              return (
                <div
                  key={thread.id}
                  onClick={() => {
                    if (editingId !== thread.id) {
                      onSelectThread(thread.id);
                      onClose();
                    }
                  }}
                  className={`group relative flex cursor-pointer items-start gap-2.5 rounded-2xl px-2.5 py-2 transition ${
                    isActive
                      ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800/90 dark:text-white"
                      : "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800/40"
                  }`}
                >
                  <CharacterAvatar
                    characterId={thread.characterId}
                    size="sm"
                    customPortrait={customPortraits[thread.characterId]}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    {editingId === thread.id ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={draftTitle}
                          autoFocus
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitEdit();
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          className="w-full rounded-md border border-zinc-300 bg-white px-1.5 py-0.5 text-xs outline-none dark:border-zinc-600 dark:bg-zinc-900"
                        />
                        <button
                          type="button"
                          onClick={commitEdit}
                          className="rounded p-0.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        {thread.pinned && (
                          <Pin className="h-3 w-3 shrink-0 text-amber-500" />
                        )}
                        <p className="truncate text-[13px] font-medium">
                          {thread.title}
                        </p>
                      </div>
                    )}
                    <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                      {char.shortName} · {thread.messages.length} msg
                      {thread.summary ? " · mem" : ""}
                    </p>
                  </div>

                  {editingId !== thread.id && (
                    <div
                      className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onTogglePin(thread.id)}
                        title={thread.pinned ? "Unpin" : "Pin"}
                        className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(thread)}
                        title="Rename"
                        className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteThread(thread.id)}
                        title="Delete"
                        className="rounded-md p-1 text-zinc-400 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-1.5 border-t border-zinc-200/80 p-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => {
              onOpenMemory("admin");
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <span className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-zinc-500" />
              Memory Bank
            </span>
            <span className="text-[10px] text-zinc-400">
              {adminCount}A · {personalCount}P
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Settings className="h-4 w-4 text-zinc-500" />
            Settings & Portraits
          </button>

          <div className="flex items-center gap-2 px-3 pt-1 text-[11px] text-zinc-400">
            <span className={`h-2 w-2 rounded-full ${syncDot}`} />
            <span>{syncLabel}</span>
          </div>
        </div>
      </aside>
    </>
  );
}
