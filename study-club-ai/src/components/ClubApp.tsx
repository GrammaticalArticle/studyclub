"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Brain,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Mic,
  MicOff,
  Moon,
  PanelLeft,
  Paperclip,
  RefreshCw,
  Send,
  Settings,
  Square,
  Sun,
  Volume2,
  X,
} from "lucide-react";
import {
  CHARACTERS,
  CHARACTER_LIST,
  DEFAULT_SHARED_SETTINGS,
  MODE_PRESETS,
  MODEL_INFO,
  detectPreset,
} from "@/lib/characters";
import { makeId } from "@/lib/id";
import {
  createNewThread,
  detectSpeechLang,
  extractKeywords,
  extractPersonalFactRule,
  fallbackThreadTitle,
  mergePersonalFact,
  selectRelevantThreadSummaries,
} from "@/lib/memory";
import { SEED_ADMIN_MEMORY, SEED_PERSONAL_MEMORY } from "@/lib/seedData";
import type {
  AdminFact,
  AuthStatus,
  CharacterId,
  ChatMessage,
  ChatThread,
  ClubStatePayload,
  ModePresetId,
  ModelId,
  PendingAttachment,
  PersonalMemory,
  ReasoningEffort,
  SharedClubSettings,
  StorageMode,
  ThemeMode,
} from "@/lib/types";
import CharacterAvatar from "./CharacterAvatar";
import LockScreen from "./LockScreen";
import MemoryModal, { type MemoryTab } from "./MemoryModal";
import SafeMarkdown from "./SafeMarkdown";
import SettingsModal from "./SettingsModal";
import Sidebar from "./Sidebar";

const LOCAL_KEYS = {
  state: "studyclub:v2:state",
  theme: "studyclub:v2:theme",
  user: "studyclub:v2:user",
  portraits: "studyclub:v2:portraits",
  pwaDismissed: "studyclub:v2:pwaDismissed",
} as const;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      if (typeof reader.result !== "string") return reject(new Error("Invalid image."));
      const img = new Image();
      img.onerror = () => reject(new Error("Could not decode image."));
      img.onload = () => {
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable."));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ClubApp() {
  const [booting, setBooting] = useState(true);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    required: false,
    authenticated: true,
  });
  const [storageMode, setStorageMode] = useState<StorageMode>("client");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState("");
  const [adminMemory, setAdminMemory] = useState<AdminFact[]>([...SEED_ADMIN_MEMORY]);
  const [personalMemory, setPersonalMemory] = useState<PersonalMemory>(SEED_PERSONAL_MEMORY);
  const [settings, setSettings] = useState<SharedClubSettings>(DEFAULT_SHARED_SETTINGS);
  const [activeUser, setActiveUser] = useState("Hugo");

  const [model, setModel] = useState<ModelId>(DEFAULT_SHARED_SETTINGS.defaultModel);
  const [reasoning, setReasoning] = useState<ReasoningEffort>(
    DEFAULT_SHARED_SETTINGS.defaultReasoning
  );
  const [customPortraits, setCustomPortraits] = useState<Partial<Record<CharacterId, string>>>({});

  const [input, setInput] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const [charMenuOpen, setCharMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryTab, setMemoryTab] = useState<MemoryTab>("admin");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPwaBanner, setShowPwaBanner] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const defaultsAppliedRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2800);
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
    try {
      localStorage.setItem(LOCAL_KEYS.theme, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Persist local preferences
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_KEYS.user, activeUser);
    } catch {
      // ignore
    }
  }, [activeUser]);

  // Persist fallback localStorage state in client mode (and cache copy always)
  const saveLocalCache = useCallback(
    (next: {
      threads: ChatThread[];
      adminMemory: AdminFact[];
      personalMemory: PersonalMemory;
      settings: SharedClubSettings;
    }) => {
      try {
        localStorage.setItem(LOCAL_KEYS.state, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
    },
    []
  );

  const loadLocalCache = useCallback((): {
    threads: ChatThread[];
    adminMemory: AdminFact[];
    personalMemory: PersonalMemory;
    settings: SharedClubSettings;
  } => {
    try {
      const raw = localStorage.getItem(LOCAL_KEYS.state);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ClubStatePayload>;
        return {
          threads: Array.isArray(parsed.threads) ? parsed.threads : [],
          adminMemory: Array.isArray(parsed.adminMemory)
            ? parsed.adminMemory
            : [...SEED_ADMIN_MEMORY],
          personalMemory:
            parsed.personalMemory && typeof parsed.personalMemory === "object"
              ? parsed.personalMemory
              : SEED_PERSONAL_MEMORY,
          settings: {
            ...DEFAULT_SHARED_SETTINGS,
            ...(parsed.settings || {}),
          },
        };
      }
    } catch {
      // ignore parse errors
    }
    return {
      threads: [],
      adminMemory: [...SEED_ADMIN_MEMORY],
      personalMemory: SEED_PERSONAL_MEMORY,
      settings: DEFAULT_SHARED_SETTINGS,
    };
  }, []);

  const syncFromServer = useCallback(
    async (silent = false) => {
      if (!silent) setSyncing(true);
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        if (res.status === 401) {
          setAuthStatus({ required: true, authenticated: false });
          return false;
        }
        if (!res.ok) return false;
        const data = (await res.json()) as ClubStatePayload;
        setStorageMode(data.storageMode);

        if (data.storageMode === "client") {
          const cached = loadLocalCache();
          const initialThreads =
            cached.threads.length > 0 ? cached.threads : [createNewThread("alya")];
          setThreads(initialThreads);
          setActiveThreadId((prev) =>
            initialThreads.some((t) => t.id === prev) ? prev : initialThreads[0].id
          );
          setAdminMemory(cached.adminMemory);
          setPersonalMemory(cached.personalMemory);
          setSettings(cached.settings);
          setModel(cached.settings.defaultModel);
          setReasoning(cached.settings.defaultReasoning);
        } else {
          const loadedThreads =
            data.threads.length > 0 ? data.threads : [createNewThread("alya")];
          setThreads(loadedThreads);
          setActiveThreadId((prev) =>
            loadedThreads.some((t) => t.id === prev) ? prev : loadedThreads[0].id
          );
          setAdminMemory(data.adminMemory);
          setPersonalMemory(data.personalMemory);
          setSettings(data.settings);
          if (!defaultsAppliedRef.current) {
            setModel(data.settings.defaultModel);
            setReasoning(data.settings.defaultReasoning);
            defaultsAppliedRef.current = true;
          }
          saveLocalCache({
            threads: loadedThreads,
            adminMemory: data.adminMemory,
            personalMemory: data.personalMemory,
            settings: data.settings,
          });
        }
        return true;
      } catch {
        const cached = loadLocalCache();
        const fallbackThreads =
          cached.threads.length > 0 ? cached.threads : [createNewThread("alya")];
        setThreads(fallbackThreads);
        setActiveThreadId((prev) =>
          fallbackThreads.some((t) => t.id === prev) ? prev : fallbackThreads[0].id
        );
        setAdminMemory(cached.adminMemory);
        setPersonalMemory(cached.personalMemory);
        setSettings(cached.settings);
        return false;
      } finally {
        if (!silent) setSyncing(false);
      }
    },
    [loadLocalCache, saveLocalCache]
  );

  // Initial boot
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(LOCAL_KEYS.theme);
      if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
      const savedUser = localStorage.getItem(LOCAL_KEYS.user);
      if (savedUser) setActiveUser(savedUser);
      const savedPortraits = localStorage.getItem(LOCAL_KEYS.portraits);
      if (savedPortraits) {
        setCustomPortraits(JSON.parse(savedPortraits) as Partial<Record<CharacterId, string>>);
      }
      const dismissed = localStorage.getItem(LOCAL_KEYS.pwaDismissed);
      const isStandalone =
        window.matchMedia?.("(display-mode: standalone)")?.matches === true;
      if (!dismissed && !isStandalone) setShowPwaBanner(true);
    } catch {
      // ignore
    }

    (async () => {
      try {
        const authRes = await fetch("/api/auth", { cache: "no-store" });
        const status = (await authRes.json()) as AuthStatus;
        setAuthStatus(status);
        if (!status.required || status.authenticated) {
          await syncFromServer(true);
        }
      } catch {
        await syncFromServer(true);
      } finally {
        setBooting(false);
      }
    })();
  }, [syncFromServer]);

  // Keep shared Redis mode synced when returning to tab or periodically
  useEffect(() => {
    if (storageMode !== "redis" || !authStatus.authenticated) return;
    const onFocus = () => {
      if (!sending) void syncFromServer(true);
    };
    window.addEventListener("focus", onFocus);
    const interval = setInterval(() => {
      if (!sending && document.visibilityState === "visible") {
        void syncFromServer(true);
      }
    }, 20000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(interval);
    };
  }, [storageMode, authStatus.authenticated, sending, syncFromServer]);

  // Capture PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Backend mutation helper
  const pushMutation = useCallback(
    async (payload: Record<string, unknown>) => {
      if (storageMode === "client") return;
      try {
        await fetch("/api/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } catch {
        showToast("Offline change saved locally.");
      }
    },
    [storageMode, showToast]
  );

  const activeThread =
    threads.find((t) => t.id === activeThreadId) || threads[0] || null;
  const activeChar = activeThread
    ? CHARACTERS[activeThread.characterId] ?? CHARACTERS.alya
    : CHARACTERS.alya;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread?.messages.length, sending]);

  // Thread CRUD
  const handleNewThread = (characterId?: CharacterId) => {
    const nextChar = characterId || activeThread?.characterId || "alya";
    const fresh = createNewThread(nextChar);
    const nextThreads = [fresh, ...threads];
    setThreads(nextThreads);
    setActiveThreadId(fresh.id);
    setErrorMsg("");
    saveLocalCache({ threads: nextThreads, adminMemory, personalMemory, settings });
    void pushMutation({ action: "upsert_thread", thread: fresh });
  };

  const handleSelectCharacter = (charId: CharacterId) => {
    setCharMenuOpen(false);
    if (!activeThread) {
      handleNewThread(charId);
      return;
    }
    const updated: ChatThread = {
      ...activeThread,
      characterId: charId,
      updatedAt: Date.now(),
    };
    const nextThreads = threads.map((t) => (t.id === updated.id ? updated : t));
    setThreads(nextThreads);
    saveLocalCache({ threads: nextThreads, adminMemory, personalMemory, settings });
    void pushMutation({ action: "upsert_thread", thread: updated });
    showToast(`Switched to ${CHARACTERS[charId].name}`);
  };

  const handleRenameThread = (id: string, title: string) => {
    let target: ChatThread | null = null;
    const nextThreads = threads.map((t) => {
      if (t.id !== id) return t;
      target = { ...t, title, updatedAt: Date.now() };
      return target;
    });
    setThreads(nextThreads);
    saveLocalCache({ threads: nextThreads, adminMemory, personalMemory, settings });
    if (target) void pushMutation({ action: "upsert_thread", thread: target });
  };

  const handleTogglePin = (id: string) => {
    let target: ChatThread | null = null;
    const nextThreads = threads.map((t) => {
      if (t.id !== id) return t;
      target = { ...t, pinned: !t.pinned };
      return target;
    });
    setThreads(nextThreads);
    saveLocalCache({ threads: nextThreads, adminMemory, personalMemory, settings });
    if (target) void pushMutation({ action: "upsert_thread", thread: target });
  };

  const handleDeleteThread = (id: string) => {
    let nextThreads = threads.filter((t) => t.id !== id);
    if (nextThreads.length === 0) {
      const fresh = createNewThread(activeChar.id);
      nextThreads = [fresh];
      setActiveThreadId(fresh.id);
      void pushMutation({ action: "upsert_thread", thread: fresh });
    } else if (activeThreadId === id) {
      setActiveThreadId(nextThreads[0].id);
    }
    setThreads(nextThreads);
    saveLocalCache({ threads: nextThreads, adminMemory, personalMemory, settings });
    void pushMutation({ action: "delete_thread", threadId: id });
  };

  const handleUpdateAdmin = (next: AdminFact[]) => {
    setAdminMemory(next);
    saveLocalCache({ threads, adminMemory: next, personalMemory, settings });
    void pushMutation({ action: "set_admin", adminMemory: next });
  };

  const handleUpdatePersonal = (next: PersonalMemory) => {
    setPersonalMemory(next);
    saveLocalCache({ threads, adminMemory, personalMemory: next, settings });
    void pushMutation({ action: "set_personal", personalMemory: next });
  };

  const handleUpdateSettings = (next: SharedClubSettings) => {
    setSettings(next);
    setModel(next.defaultModel);
    setReasoning(next.defaultReasoning);
    saveLocalCache({ threads, adminMemory, personalMemory, settings: next });
    void pushMutation({ action: "set_settings", settings: next });
  };

  const handleImportAll = (payload: {
    threads: ChatThread[];
    adminMemory: AdminFact[];
    personalMemory: PersonalMemory;
    settings: SharedClubSettings;
  }) => {
    const nextThreads =
      payload.threads.length > 0 ? payload.threads : [createNewThread("alya")];
    setThreads(nextThreads);
    setActiveThreadId(nextThreads[0].id);
    setAdminMemory(payload.adminMemory);
    setPersonalMemory(payload.personalMemory);
    setSettings(payload.settings);
    saveLocalCache({ ...payload, threads: nextThreads });
    void pushMutation({ action: "import_all", ...payload, threads: nextThreads });
  };

  const handleSetPortrait = (characterId: CharacterId, dataUrl: string | null) => {
    const next = { ...customPortraits };
    if (dataUrl) next[characterId] = dataUrl;
    else delete next[characterId];
    setCustomPortraits(next);
    try {
      localStorage.setItem(LOCAL_KEYS.portraits, JSON.stringify(next));
    } catch {
      showToast("Portrait too large for browser storage.");
    }
  };

  // Cross-chat summarizer & AI fact extractor
  const runSummarizeAndExtract = useCallback(
    async (
      threadSnapshot: ChatThread,
      personalSnapshot: PersonalMemory,
      force = false
    ) => {
      if (!force && !settings.autoSummary && !settings.autoMemory) return;
      if (threadSnapshot.messages.length < 2) return;

      const updateTitle =
        threadSnapshot.title === "New Chat" || threadSnapshot.title.trim().length === 0;
      const charName = CHARACTERS[threadSnapshot.characterId]?.name || "AI";

      try {
        const res = await fetch("/api/memory/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            threadTitle: threadSnapshot.title,
            characterName: charName,
            messages: threadSnapshot.messages,
            activeUser,
            extractFacts: settings.autoMemory,
            updateTitle,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          skipped?: boolean;
          title?: string;
          summary?: string;
          keywords?: string[];
          facts?: Array<{ user: string; key: string; value: string }>;
        };
        if (data.skipped) return;

        let updatedPersonal = personalSnapshot;
        let personalChanged = false;
        if (Array.isArray(data.facts) && data.facts.length > 0) {
          for (const f of data.facts) {
            const merged = mergePersonalFact(
              updatedPersonal,
              f.user || activeUser,
              f.key || "statement",
              f.value
            );
            if (merged.changed) {
              updatedPersonal = merged.memory;
              personalChanged = true;
            }
          }
        }

        if (personalChanged) {
          setPersonalMemory(updatedPersonal);
          void pushMutation({ action: "set_personal", personalMemory: updatedPersonal });
        }

        const nextTitle = data.title || threadSnapshot.title;
        const nextSummary = data.summary || threadSnapshot.summary;
        const nextKeywords =
          Array.isArray(data.keywords) && data.keywords.length > 0
            ? data.keywords
            : threadSnapshot.keywords;

        setThreads((prev) => {
          let patched: ChatThread | null = null;
          const next = prev.map((t) => {
            if (t.id !== threadSnapshot.id) return t;
            patched = {
              ...t,
              title: t.title === "New Chat" ? nextTitle : t.title,
              summary: nextSummary || t.summary,
              keywords: nextKeywords,
            };
            return patched;
          });
          saveLocalCache({
            threads: next,
            adminMemory,
            personalMemory: updatedPersonal,
            settings,
          });
          if (patched) void pushMutation({ action: "upsert_thread", thread: patched });
          return next;
        });

        if (force) showToast("Updated cross-chat summary.");
      } catch {
        if (force) showToast("Could not update summary right now.");
      }
    },
    [activeUser, adminMemory, pushMutation, saveLocalCache, settings, showToast]
  );

  // Send message
  const handleSend = async (overrideText?: string) => {
    const raw = (overrideText !== undefined ? overrideText : input).trim();
    if ((!raw && pendingAttachments.length === 0) || sending || !activeThread) return;

    setErrorMsg("");
    const currentAttachments = [...pendingAttachments];

    // Check explicit !remember command (instant local + server save, no LLM needed!)
    const ruleHit = extractPersonalFactRule(raw, activeUser, settings.autoMemory);
    let nextPersonal = personalMemory;
    let personalChanged = false;
    if (ruleHit) {
      const merged = mergePersonalFact(
        personalMemory,
        ruleHit.user,
        ruleHit.key,
        ruleHit.value
      );
      if (merged.changed) {
        nextPersonal = merged.memory;
        personalChanged = true;
        setPersonalMemory(nextPersonal);
        void pushMutation({ action: "set_personal", personalMemory: nextPersonal });
      }
      if (ruleHit.explicit) {
        setInput("");
        showToast(
          merged.changed
            ? `Remembered for ${ruleHit.user}: ${ruleHit.value}`
            : `Already remembered for ${ruleHit.user}.`
        );
        saveLocalCache({ threads, adminMemory, personalMemory: nextPersonal, settings });
        return;
      }
    }

    const userMsg: ChatMessage = {
      id: makeId("msg"),
      role: "user",
      user: activeUser,
      content: raw || "Please check the attached file(s).",
      createdAt: Date.now(),
      attachments:
        currentAttachments.length > 0
          ? currentAttachments.map((a) => ({
              name: a.name,
              kind: a.kind,
              size: a.size,
            }))
          : undefined,
    };

    const provisionalTitle =
      activeThread.title === "New Chat" && activeThread.messages.length === 0
        ? fallbackThreadTitle(raw || currentAttachments[0]?.name || "New Chat")
        : activeThread.title;

    const updatedWithUser: ChatThread = {
      ...activeThread,
      title: provisionalTitle,
      messages: [...activeThread.messages, userMsg],
      keywords: Array.from(
        new Set([...activeThread.keywords, ...extractKeywords(raw)])
      ).slice(0, 14),
      updatedAt: Date.now(),
    };

    const threadsWithUser = threads.map((t) =>
      t.id === updatedWithUser.id ? updatedWithUser : t
    );
    setThreads(threadsWithUser);
    setInput("");
    setPendingAttachments([]);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
    setSending(true);
    saveLocalCache({
      threads: threadsWithUser,
      adminMemory,
      personalMemory: nextPersonal,
      settings,
    });
    void pushMutation({ action: "upsert_thread", thread: updatedWithUser });

    const otherChatSummaries = selectRelevantThreadSummaries(
      threadsWithUser,
      updatedWithUser.id,
      raw,
      10
    );

    const images = currentAttachments
      .filter((a) => a.kind === "image" && a.dataUrl)
      .map((a) => ({ name: a.name, dataUrl: a.dataUrl! }));
    const textFiles = currentAttachments
      .filter((a) => a.kind === "text" && a.textContent)
      .map((a) => ({ name: a.name, content: a.textContent! }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: updatedWithUser.characterId,
          activeUser,
          model,
          reasoningEffort: reasoning,
          groupChatMode: settings.groupChatMode,
          messages: updatedWithUser.messages,
          images,
          textFiles,
          adminMemory,
          personalMemory: nextPersonal,
          otherChatSummaries,
        }),
      });

      if (res.status === 401) {
        setAuthStatus({ required: true, authenticated: false });
        return;
      }

      const data = (await res.json()) as {
        reply?: string;
        modelUsed?: string;
        switchedToVision?: boolean;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setErrorMsg(data.error || "Could not get a reply.");
        return;
      }

      if (data.switchedToVision) {
        showToast("Switched to Qwen 3.8 27B to analyze your image.");
      } else if (personalChanged) {
        showToast(`Auto-saved memory for ${activeUser}.`);
      }

      const assistantMsg: ChatMessage = {
        id: makeId("msg"),
        role: "assistant",
        content: data.reply,
        createdAt: Date.now(),
        characterId: updatedWithUser.characterId,
        modelUsed: data.modelUsed,
      };

      const completedThread: ChatThread = {
        ...updatedWithUser,
        messages: [...updatedWithUser.messages, assistantMsg],
        updatedAt: Date.now(),
      };

      const finalThreads = threadsWithUser.map((t) =>
        t.id === completedThread.id ? completedThread : t
      );
      setThreads(finalThreads);
      saveLocalCache({
        threads: finalThreads,
        adminMemory,
        personalMemory: nextPersonal,
        settings,
      });
      void pushMutation({ action: "upsert_thread", thread: completedThread });

      // Update cross-chat summary + extract durable facts quietly in background
      void runSummarizeAndExtract(completedThread, nextPersonal, false);
    } catch {
      setErrorMsg("Network error while calling /api/chat.");
    } finally {
      setSending(false);
    }
  };

  // Attachments
  const handleFilesSelected = async (files: FileList | null) => {
    if (!files) return;
    const added: PendingAttachment[] = [];
    for (const file of Array.from(files).slice(0, 3)) {
      if (file.type.startsWith("image/")) {
        try {
          const dataUrl = await compressImageToDataUrl(file);
          added.push({
            id: makeId("att"),
            name: file.name,
            kind: "image",
            mimeType: "image/jpeg",
            size: file.size,
            dataUrl,
          });
        } catch {
          showToast(`Could not load image "${file.name}".`);
        }
      } else if (file.size <= 200_000) {
        try {
          const textContent = await file.text();
          added.push({
            id: makeId("att"),
            name: file.name,
            kind: "text",
            mimeType: file.type || "text/plain",
            size: file.size,
            textContent,
          });
        } catch {
          showToast(`Could not read "${file.name}".`);
        }
      } else {
        showToast(`"${file.name}" is too large (text limit 200 KB).`);
      }
    }
    if (added.length > 0) {
      setPendingAttachments((prev) => [...prev, ...added].slice(0, 3));
    }
  };

  // Voice Input via Groq Whisper Large v3 Turbo
  const toggleRecording = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      showToast("Microphone is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "";
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const mime = recorder.mimeType || "audio/webm";
        const ext = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(audioChunksRef.current, { type: mime });
        if (blob.size < 200) return;

        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append("file", new File([blob], `voice.${ext}`, { type: mime }));
          const res = await fetch("/api/transcribe", { method: "POST", body: fd });
          if (res.ok) {
            const data = (await res.json()) as { text?: string };
            if (data.text) {
              setInput((prev) => (prev ? `${prev} ${data.text}` : data.text!));
            }
          } else {
            showToast("Voice transcription failed.");
          }
        } catch {
          showToast("Network error during transcription.");
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      showToast("Microphone permission denied.");
    }
  };

  // Text-to-Speech via browser Web Speech API
  const toggleSpeak = (id: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Speech playback is not supported in this browser.");
      return;
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = detectSpeechLang(text);
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  };

  const handleCopyReply = async (id: string, content: string) => {
    const text = settings.copyWithAiPrefix ? `[AI] ${content}` : content;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      showToast("Could not copy text.");
    }
  };

  const handleInstallPwa = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
      setShowPwaBanner(false);
    } else {
      showToast("On iPhone: tap Share, then Add to Home Screen.");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setSettingsOpen(false);
    setAuthStatus({ required: true, authenticated: false });
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafafa] text-sm text-zinc-500 dark:bg-[#0d1017] dark:text-zinc-400">
        Loading Study Club...
      </div>
    );
  }

  if (authStatus.required && !authStatus.authenticated) {
    return (
      <LockScreen
        defaultUser={activeUser}
        onUnlocked={async (chosenUser) => {
          setActiveUser(chosenUser);
          setAuthStatus({ required: true, authenticated: true });
          await syncFromServer(false);
        }}
      />
    );
  }

  const presetId = detectPreset(model, reasoning);
  const modeLabel =
    presetId === "custom" ? MODEL_INFO[model].shortLabel : MODE_PRESETS[presetId].label;
  const personalFactCount = Object.values(personalMemory).reduce(
    (sum, list) => sum + list.length,
    0
  );
  const isEmptyThread = !activeThread || activeThread.messages.length === 0;

  return (
    <div className="flex h-dvh overflow-hidden bg-[#fafafa] text-zinc-900 dark:bg-[#0d1017] dark:text-zinc-100">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        threads={threads}
        activeThreadId={activeThread?.id || ""}
        onSelectThread={(id) => {
          setActiveThreadId(id);
          setErrorMsg("");
        }}
        onNewThread={handleNewThread}
        onRenameThread={handleRenameThread}
        onTogglePin={handleTogglePin}
        onDeleteThread={handleDeleteThread}
        onOpenMemory={(tab = "admin") => {
          setMemoryTab(tab);
          setMemoryOpen(true);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        storageMode={storageMode}
        customPortraits={customPortraits}
        adminCount={adminMemory.length}
        personalCount={personalFactCount}
      />

      {/* Main Column */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Top Bar (clean Study Club header) */}
        <header className="flex shrink-0 items-center justify-between border-b border-zinc-200/70 bg-white/80 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#11151f]/80 sm:px-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle chats sidebar"
              className="rounded-xl p-2 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <PanelLeft className="h-5 w-5" />
            </button>

            {/* Character Switcher Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setCharMenuOpen((v) => !v);
                  setModeMenuOpen(false);
                }}
                className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pr-3 pl-1 text-sm font-medium shadow-xs transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
              >
                <CharacterAvatar
                  characterId={activeChar.id}
                  size="xs"
                  customPortrait={customPortraits[activeChar.id]}
                />
                <span>{activeChar.shortName}</span>
                <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
              </button>

              {charMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setCharMenuOpen(false)}
                  />
                  <div className="absolute left-0 z-30 mt-2 w-60 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
                    {CHARACTER_LIST.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectCharacter(c.id)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                          c.id === activeChar.id
                            ? "bg-zinc-100 dark:bg-zinc-800"
                            : "hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                        }`}
                      >
                        <CharacterAvatar
                          characterId={c.id}
                          size="sm"
                          customPortrait={customPortraits[c.id]}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold">{c.name}</p>
                          <p className="truncate text-[11px] text-zinc-400">
                            {c.tagline}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {storageMode === "redis" && (
              <button
                type="button"
                onClick={() => void syncFromServer(false)}
                title="Refresh shared chats"
                className="hidden items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300 sm:inline-flex"
              >
                <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} />
                Synced
              </button>
            )}

            <select
              value={activeUser}
              onChange={(e) => setActiveUser(e.target.value)}
              aria-label="Active member"
              className="rounded-full border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium outline-none dark:border-zinc-700 dark:bg-zinc-900"
            >
              {settings.users.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setMemoryTab("admin");
                setMemoryOpen(true);
              }}
              aria-label="Open Memory Bank"
              className="rounded-full p-2 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Brain className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              aria-label="Toggle theme"
              className="rounded-full p-2 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open Settings"
              className="rounded-full p-2 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Chat Stage */}
        <main className="club-scrollbar flex-1 overflow-y-auto">
          {isEmptyThread ? (
            <div className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center px-4 py-8 text-center">
              <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white sm:text-4xl">
                Welcome to the Study Club
              </h1>

              {/* Speech Bubble */}
              <div className="relative mt-6 max-w-md rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-left shadow-sm dark:border-zinc-700/80 dark:bg-[#161c28]">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-100">
                    {activeChar.greeting}
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleSpeak("greeting", activeChar.greeting)}
                    aria-label="Speak greeting"
                    className={`mt-0.5 shrink-0 rounded-full p-1.5 transition ${
                      speakingId === "greeting"
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {speakingId === "greeting" ? (
                      <Square className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <span className="mt-1 inline-block text-[11px] font-medium text-zinc-400">
                  {activeChar.name}
                </span>
              </div>

              {/* Center Portrait */}
              <div className="mt-5">
                <CharacterAvatar
                  characterId={activeChar.id}
                  size="hero"
                  customPortrait={customPortraits[activeChar.id]}
                  className="shadow-md"
                />
              </div>

              {/* Quick Prompt Chips */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {activeChar.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 shadow-xs transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#161c28] dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
              {activeThread.messages.map((msg) => {
                const isUser = msg.role === "user";
                const msgChar =
                  CHARACTERS[msg.characterId || activeChar.id] ?? activeChar;
                return (
                  <div
                    key={msg.id}
                    className={`animate-club-fade-up flex items-start gap-3 ${
                      isUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isUser && (
                      <CharacterAvatar
                        characterId={msgChar.id}
                        size="sm"
                        customPortrait={customPortraits[msgChar.id]}
                        className="mt-0.5"
                      />
                    )}
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[76%] ${
                        isUser
                          ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                          : "border border-zinc-200/90 bg-white text-zinc-900 shadow-xs dark:border-zinc-800 dark:bg-[#161c28] dark:text-zinc-100"
                      }`}
                    >
                      <div
                        className={`mb-1 flex items-center justify-between gap-3 text-[11px] ${
                          isUser ? "text-zinc-300 dark:text-zinc-500" : "text-zinc-400"
                        }`}
                      >
                        <span className="font-medium">
                          {isUser ? msg.user || activeUser : msgChar.name}
                        </span>
                        {!isUser && msg.modelUsed && (
                          <span className="text-[10px] opacity-75">
                            {MODEL_INFO[msg.modelUsed as ModelId]?.shortLabel || msg.modelUsed}
                          </span>
                        )}
                      </div>

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {msg.attachments.map((att, idx) => (
                            <span
                              key={idx}
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] ${
                                isUser
                                  ? "bg-white/15 text-white dark:bg-black/10 dark:text-zinc-900"
                                  : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                              }`}
                            >
                              <FileText className="h-3 w-3" />
                              {att.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {isUser ? (
                        <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed">
                          {msg.content}
                        </p>
                      ) : (
                        <>
                          <SafeMarkdown content={msg.content} />
                          <div className="mt-2 flex items-center gap-1 border-t border-zinc-100 pt-1.5 dark:border-zinc-800/80">
                            <button
                              type="button"
                              onClick={() => toggleSpeak(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                              {speakingId === msg.id ? (
                                <>
                                  <Square className="h-3 w-3" /> Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" /> Speak
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyReply(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" /> Copy
                                </>
                              )}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-start gap-3">
                  <CharacterAvatar
                    characterId={activeChar.id}
                    size="sm"
                    customPortrait={customPortraits[activeChar.id]}
                  />
                  <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-500 shadow-xs dark:border-zinc-800 dark:bg-[#161c28] dark:text-zinc-400">
                    {activeChar.shortName} is thinking...
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Bottom Composer */}
        <footer className="shrink-0 px-3 pt-1 pb-3 sm:px-6 sm:pb-4">
          <div className="mx-auto max-w-3xl">
            {errorMsg && (
              <div className="mb-2 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
                <span>{errorMsg}</span>
                <button type="button" onClick={() => setErrorMsg("")}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {pendingAttachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {pendingAttachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs shadow-xs dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    {att.kind === "image" && att.dataUrl ? (
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="h-6 w-6 rounded object-cover"
                      />
                    ) : (
                      <FileText className="h-4 w-4 text-zinc-400" />
                    )}
                    <span className="max-w-[140px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAttachments((prev) => prev.filter((x) => x.id !== att.id))
                      }
                      className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Rounded pill composer matching screenshot */}
            <div className="relative rounded-[28px] border border-zinc-200 bg-white p-2 shadow-sm transition focus-within:border-zinc-400 dark:border-zinc-700/80 dark:bg-[#161c28] dark:focus-within:border-zinc-500">
              <div className="flex items-end gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.txt,.md,.py,.js,.ts,.tsx,.json,.csv"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleFilesSelected(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach homework image or text file"
                  className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void toggleRecording()}
                  disabled={transcribing}
                  title={recording ? "Stop recording" : "Voice input (Whisper)"}
                  className={`mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                    recording
                      ? "bg-red-500 text-white"
                      : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  }`}
                >
                  {recording ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className={`h-4 w-4 ${transcribing ? "animate-pulse" : ""}`} />
                  )}
                </button>

                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={
                    transcribing
                      ? "Transcribing voice..."
                      : recording
                      ? "Listening... tap mic to stop"
                      : activeChar.placeholder
                  }
                  className="max-h-36 min-h-[38px] flex-1 resize-none bg-transparent py-2 text-sm outline-none placeholder:text-zinc-400"
                />

                {/* Mode Preset Dropdown */}
                <div className="relative mb-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setModeMenuOpen((v) => !v);
                      setCharMenuOpen(false);
                    }}
                    className="flex h-9 items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <span>{modeLabel}</span>
                    <ChevronDown className="h-3 w-3 text-zinc-400" />
                  </button>

                  {modeMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setModeMenuOpen(false)}
                      />
                      <div className="absolute right-0 bottom-11 z-30 w-60 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
                        {(Object.keys(MODE_PRESETS) as ModePresetId[]).map((id) => {
                          const p = MODE_PRESETS[id];
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setModel(p.model);
                                setReasoning(p.reasoning);
                                setModeMenuOpen(false);
                              }}
                              className={`flex w-full flex-col rounded-xl px-3 py-2 text-left transition ${
                                presetId === id
                                  ? "bg-zinc-100 dark:bg-zinc-800"
                                  : "hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                              }`}
                            >
                              <span className="text-xs font-semibold">{p.label}</span>
                              <span className="text-[11px] text-zinc-400">
                                {p.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={sending || (!input.trim() && pendingAttachments.length === 0)}
                  onClick={() => void handleSend()}
                  aria-label="Send message"
                  className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white transition hover:bg-zinc-800 disabled:opacity-35 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>

            {showPwaBanner && (
              <div className="mt-2.5 flex items-center justify-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                <button
                  type="button"
                  onClick={() => void handleInstallPwa()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  <Download className="h-3 w-3" />
                  Add the club to your home screen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPwaBanner(false);
                    try {
                      localStorage.setItem(LOCAL_KEYS.pwaDismissed, "1");
                    } catch {
                      // ignore
                    }
                  }}
                  aria-label="Dismiss install hint"
                  className="rounded-full p-1 text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </footer>

        {/* Toast */}
        {toast && (
          <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900">
            {toast}
          </div>
        )}
      </div>

      {/* Modals */}
      <MemoryModal
        open={memoryOpen}
        initialTab={memoryTab}
        onClose={() => setMemoryOpen(false)}
        threads={threads}
        users={settings.users}
        activeUser={activeUser}
        adminMemory={adminMemory}
        personalMemory={personalMemory}
        settings={settings}
        onUpdateAdmin={handleUpdateAdmin}
        onUpdatePersonal={handleUpdatePersonal}
        onUpdateThreadSummary={(threadId, summary) => {
          let patched: ChatThread | null = null;
          const next = threads.map((t) => {
            if (t.id !== threadId) return t;
            patched = { ...t, summary };
            return patched;
          });
          setThreads(next);
          saveLocalCache({ threads: next, adminMemory, personalMemory, settings });
          if (patched) void pushMutation({ action: "upsert_thread", thread: patched });
        }}
        onRefreshThreadSummary={async (threadId) => {
          const target = threads.find((t) => t.id === threadId);
          if (target) await runSummarizeAndExtract(target, personalMemory, true);
        }}
        onJumpToThread={(threadId) => setActiveThreadId(threadId)}
        onImportAll={handleImportAll}
        onToast={showToast}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        activeUser={activeUser}
        onChangeActiveUser={setActiveUser}
        customPortraits={customPortraits}
        onSetPortrait={handleSetPortrait}
        authRequired={authStatus.required}
        onLogout={() => void handleLogout()}
      />
    </div>
  );
}
