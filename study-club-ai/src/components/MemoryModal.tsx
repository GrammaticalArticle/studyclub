"use client";

import { useEffect, useRef, useState } from "react";
import {
  Brain,
  Download,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CHARACTERS } from "@/lib/characters";
import { mergePersonalFact, parseImportedJson } from "@/lib/memory";
import type {
  AdminFact,
  ChatThread,
  FullBackupExport,
  PersonalMemory,
  SharedClubSettings,
} from "@/lib/types";

export type MemoryTab = "admin" | "personal" | "cross" | "data";

interface MemoryModalProps {
  open: boolean;
  initialTab: MemoryTab;
  onClose: () => void;
  threads: ChatThread[];
  users: string[];
  activeUser: string;
  adminMemory: AdminFact[];
  personalMemory: PersonalMemory;
  settings: SharedClubSettings;
  onUpdateAdmin: (next: AdminFact[]) => void;
  onUpdatePersonal: (next: PersonalMemory) => void;
  onUpdateThreadSummary: (threadId: string, summary: string) => void;
  onRefreshThreadSummary: (threadId: string) => Promise<void>;
  onJumpToThread: (threadId: string) => void;
  onImportAll: (payload: {
    threads: ChatThread[];
    adminMemory: AdminFact[];
    personalMemory: PersonalMemory;
    settings: SharedClubSettings;
  }) => void;
  onToast: (msg: string) => void;
}

export default function MemoryModal({
  open,
  initialTab,
  onClose,
  threads,
  users,
  activeUser,
  adminMemory,
  personalMemory,
  settings,
  onUpdateAdmin,
  onUpdatePersonal,
  onUpdateThreadSummary,
  onRefreshThreadSummary,
  onJumpToThread,
  onImportAll,
  onToast,
}: MemoryModalProps) {
  const [tab, setTab] = useState<MemoryTab>(initialTab);
  const [search, setSearch] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [adminVal, setAdminVal] = useState("");
  const [personName, setPersonName] = useState(activeUser || users[0] || "Hugo");
  const [personKey, setPersonKey] = useState("statement");
  const [personVal, setPersonVal] = useState("");
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (activeUser) setPersonName(activeUser);
    }
  }, [open, initialTab, activeUser]);

  if (!open) return null;

  const q = search.trim().toLowerCase();

  const handleAddAdmin = () => {
    const k = adminKey.trim();
    const v = adminVal.trim();
    if (!k || !v) return;
    const idx = adminMemory.findIndex((e) => e.key.toLowerCase() === k.toLowerCase());
    const next = [...adminMemory];
    if (idx >= 0) {
      next[idx] = { key: k, value: v, time: Date.now() };
      onToast(`Updated admin fact "${k}"`);
    } else {
      next.push({ key: k, value: v, time: Date.now() });
      onToast(`Added admin fact "${k}"`);
    }
    onUpdateAdmin(next);
    setAdminKey("");
    setAdminVal("");
  };

  const handleDeleteAdmin = (index: number) => {
    const next = adminMemory.filter((_, i) => i !== index);
    onUpdateAdmin(next);
  };

  const handleAddPersonal = () => {
    const v = personVal.trim();
    if (!v) return;
    const res = mergePersonalFact(personalMemory, personName, personKey || "statement", v);
    if (res.changed) {
      onUpdatePersonal(res.memory);
      onToast(`Saved fact for ${personName}`);
      setPersonVal("");
    } else {
      onToast("That fact is already stored.");
    }
  };

  const handleDeletePersonal = (person: string, idx: number) => {
    const list = (personalMemory[person] || []).filter((_, i) => i !== idx);
    const next: PersonalMemory = { ...personalMemory };
    if (list.length === 0) delete next[person];
    else next[person] = list;
    onUpdatePersonal(next);
  };

  const downloadJson = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportFull = () => {
    const payload: FullBackupExport = {
      version: 2,
      exportedAt: Date.now(),
      threads,
      adminMemory,
      personalMemory,
      settings,
    };
    downloadJson(`study-club-backup-${new Date().toISOString().slice(0, 10)}.json`, payload);
    onToast("Exported full backup JSON.");
  };

  const handleFileImport = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = parseImportedJson(parsed, {
        threads,
        adminMemory,
        personalMemory,
        settings,
      });
      if (!result) {
        onToast("Unrecognized JSON format.");
        return;
      }
      onImportAll({
        threads: result.threads,
        adminMemory: result.adminMemory,
        personalMemory: result.personalMemory,
        settings: result.settings,
      });
      onToast(`Imported ${result.label}`);
    } catch {
      onToast("Could not read JSON file.");
    }
  };

  const allPeople = Array.from(new Set([...users, ...Object.keys(personalMemory)]));

  const filteredAdmin = adminMemory
    .map((item, idx) => ({ item, idx }))
    .filter(
      ({ item }) =>
        !q ||
        item.key.toLowerCase().includes(q) ||
        item.value.toLowerCase().includes(q)
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#141924]">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <Brain className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
            <div>
              <h2 className="text-base font-bold leading-none">Memory Bank</h2>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Admin facts override personal facts. Cross-chat summaries link threads.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
          {(
            [
              ["admin", `Admin Facts (${adminMemory.length})`],
              [
                "personal",
                `Personal (${Object.values(personalMemory).reduce((a, b) => a + b.length, 0)})`,
              ],
              ["cross", `Cross-Chat (${threads.length})`],
              ["data", "Import / Export"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                tab === id
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab !== "data" && (
          <div className="border-b border-zinc-100 px-5 py-2.5 dark:border-zinc-800/70">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter memories..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900/70"
              />
            </div>
          </div>
        )}

        <div className="club-scrollbar flex-1 space-y-4 overflow-y-auto p-5">
          {tab === "admin" && (
            <>
              <div className="grid gap-2 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/50 sm:grid-cols-[150px_1fr_auto]">
                <input
                  type="text"
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  placeholder="Key (e.g. Tymofii)"
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-950"
                />
                <input
                  type="text"
                  value={adminVal}
                  onChange={(e) => setAdminVal(e.target.value)}
                  placeholder="Authoritative fact..."
                  onKeyDown={(e) => e.key === "Enter" && handleAddAdmin()}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={handleAddAdmin}
                  className="rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  Save
                </button>
              </div>

              <div className="space-y-2">
                {filteredAdmin.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-400">
                    No admin facts found.
                  </p>
                ) : (
                  filteredAdmin.map(({ item, idx }) => (
                    <div
                      key={`${item.key}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <div className="min-w-0 text-xs leading-relaxed">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.key}:
                        </span>{" "}
                        <span className="text-zinc-600 dark:text-zinc-300">
                          {item.value}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAdmin(idx)}
                        className="shrink-0 rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                        title="Delete fact"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {tab === "personal" && (
            <>
              <div className="space-y-2 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                <div className="grid gap-2 sm:grid-cols-2">
                  <select
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    {allPeople.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={personKey}
                    onChange={(e) => setPersonKey(e.target.value)}
                    placeholder="Key (default: statement)"
                    className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={personVal}
                    onChange={(e) => setPersonVal(e.target.value)}
                    placeholder="Fact (you can also type !remember key = value in chat)"
                    onKeyDown={(e) => e.key === "Enter" && handleAddPersonal()}
                    className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <button
                    type="button"
                    onClick={handleAddPersonal}
                    className="rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {Object.entries(personalMemory).map(([person, list]) => {
                  const visible = list
                    .map((entry, idx) => ({ entry, idx }))
                    .filter(
                      ({ entry }) =>
                        !q ||
                        person.toLowerCase().includes(q) ||
                        entry.key.toLowerCase().includes(q) ||
                        entry.value.toLowerCase().includes(q)
                    );
                  if (visible.length === 0) return null;
                  return (
                    <div
                      key={person}
                      className="rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">
                        {person}
                      </h3>
                      <div className="space-y-1.5">
                        {visible.map(({ entry, idx }) => (
                          <div
                            key={`${person}-${idx}`}
                            className="flex items-start justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2 text-xs dark:bg-zinc-950/60"
                          >
                            <span className="leading-relaxed text-zinc-700 dark:text-zinc-300">
                              {entry.key && entry.key.toLowerCase() !== "statement" ? (
                                <strong className="text-zinc-900 dark:text-zinc-100">
                                  {entry.key}:{" "}
                                </strong>
                              ) : null}
                              {entry.value}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeletePersonal(person, idx)}
                              className="shrink-0 rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === "cross" && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                These short summaries are carried over automatically so Alya, Miku, and Teto remember what happened in separate chats.
              </p>
              {threads
                .filter(
                  (t) =>
                    !q ||
                    t.title.toLowerCase().includes(q) ||
                    t.summary.toLowerCase().includes(q)
                )
                .map((thread) => (
                  <div
                    key={thread.id}
                    className="rounded-2xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToThread(thread.id);
                          onClose();
                        }}
                        className="truncate text-left text-xs font-semibold hover:underline"
                      >
                        {thread.title}
                        <span className="ml-1.5 font-normal text-zinc-400">
                          ({CHARACTERS[thread.characterId]?.shortName} · {thread.messages.length} msgs)
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={refreshingId === thread.id || thread.messages.length < 2}
                        onClick={async () => {
                          setRefreshingId(thread.id);
                          try {
                            await onRefreshThreadSummary(thread.id);
                          } finally {
                            setRefreshingId(null);
                          }
                        }}
                        className="flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${refreshingId === thread.id ? "animate-spin" : ""}`}
                        />
                        Update
                      </button>
                    </div>
                    <textarea
                      value={thread.summary}
                      onChange={(e) => onUpdateThreadSummary(thread.id, e.target.value)}
                      rows={2}
                      placeholder="No summary yet (auto-generated after chatting, or click Update)."
                      className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                  </div>
                ))}
            </div>
          )}

          {tab === "data" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                <h3 className="text-sm font-semibold">Import JSON (supports broclubai.py!)</h3>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Upload a full Study Club backup, OR drop in your original{" "}
                  <code className="font-mono">admin_memory.json</code>,{" "}
                  <code className="font-mono">personal_memory.json</code>, or{" "}
                  <code className="font-mono">chat_memory.json</code> directly.
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileImport(file);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Choose JSON File
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={handleExportFull}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  <Download className="h-4 w-4" />
                  Full Backup
                </button>
                <button
                  type="button"
                  onClick={() => downloadJson("admin_memory.json", adminMemory)}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  <Download className="h-4 w-4" />
                  admin_memory.json
                </button>
                <button
                  type="button"
                  onClick={() => downloadJson("personal_memory.json", personalMemory)}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  <Download className="h-4 w-4" />
                  personal_memory.json
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
