import { makeId } from "./id";
import { CHARACTERS, DEFAULT_SHARED_SETTINGS } from "./characters";
import type {
  AdminFact,
  CharacterId,
  ChatMessage,
  ChatThread,
  FullBackupExport,
  PersonalFact,
  PersonalMemory,
  SharedClubSettings,
} from "./types";

const USER_PREFIX_RE = /^\[USER:[^\]]+\]:\s*/i;
const LEADING_REPLY_PREFIX_RE =
  /^(?:\[AI\](?:\s*:\s*|\s+|$)|\[USER:[^\]]+\]:\s*|@[^\s:]+\s*:\s*)+/i;
const URL_RE =
  /(?:https?:\/\/\S+|www\.\S+|\b[a-z0-9-]+\.(?:com|se|org|net|io|gg|tv|me|co|edu|gov)(?:\/\S*|\?\S*)?)/gi;

const FACT_PHRASES = [
  "jag är från ",
  "jag gillar ",
  "jag älskar ",
  "jag heter ",
  "jag bor ",
  "jag spelar ",
  "jag pluggar ",
  "min favorit",
  "mitt favorit",
  "i am from ",
  "i'm from ",
  "i like ",
  "i love ",
  "my name is ",
  "i live in ",
  "i play ",
  "i study ",
  "my favorite ",
];

const IGNORE_MEMORY_WORDS = [
  "lol jk",
  "just kidding",
  "nvm",
  "skämtar",
  "skojade",
  "skojar",
];

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "have", "from",
  "what", "when", "where", "how", "why", "who", "are", "was", "were", "can",
  "about", "into", "just", "like", "know", "make", "need", "help", "chat",
  "och", "att", "det", "som", "för", "med", "till", "den", "har", "inte",
  "jag", "du", "vi", "är", "var", "hur", "vad", "när", "om", "på", "av",
  "en", "ett", "kan", "ska", "men", "så", "eller",
]);

export function cleanUserPrefix(text: string): string {
  return (text || "").replace(USER_PREFIX_RE, "").trim();
}

export function cleanAiReply(text: string): string {
  return (text || "").trim().replace(LEADING_REPLY_PREFIX_RE, "").trim();
}

export function createNewThread(characterId: CharacterId = "alya"): ChatThread {
  const now = Date.now();
  return {
    id: makeId("thread"),
    title: "New Chat",
    characterId,
    messages: [],
    summary: "",
    keywords: [],
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function fallbackThreadTitle(text: string): string {
  const cleaned = cleanUserPrefix(text).replace(/\s+/g, " ").trim();
  if (!cleaned) return "New Chat";
  const words = cleaned.split(" ").slice(0, 6).join(" ");
  return words.length > 44 ? `${words.slice(0, 41)}...` : words;
}

export function extractKeywords(text: string): string[] {
  const words = (text || "")
    .toLowerCase()
    .replace(/[^a-zåäöа-яё0-9\s]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 14);
}

export function extractPersonalFactRule(
  rawText: string,
  user: string,
  autoMemory: boolean
): { user: string; key: string; value: string; explicit: boolean } | null {
  const cleaned = cleanUserPrefix(rawText);
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // Explicit !remember works regardless of autoMemory
  if (lower.startsWith("!remember ")) {
    const body = cleaned.slice("!remember ".length).trim();
    if (!body) return null;
    if (body.includes("=")) {
      const idx = body.indexOf("=");
      const k = body.slice(0, idx).trim();
      const v = body.slice(idx + 1).trim();
      if (k && v) {
        return { user, key: k, value: v, explicit: true };
      }
    }
    return { user, key: "statement", value: body, explicit: true };
  }

  if (!autoMemory) return null;
  if (cleaned.endsWith("?")) return null;
  if (IGNORE_MEMORY_WORDS.some((w) => lower.includes(w))) return null;

  const noUrls = cleaned.replace(URL_RE, "");
  if (noUrls.includes("=")) {
    const idx = noUrls.indexOf("=");
    const k = noUrls.slice(0, idx).trim();
    const v = noUrls.slice(idx + 1).trim();
    if (k && v && k.length <= 40 && !k.includes("\n")) {
      return { user, key: k, value: v, explicit: false };
    }
  }

  if (FACT_PHRASES.some((phrase) => lower.includes(phrase))) {
    return { user, key: "statement", value: cleaned, explicit: false };
  }

  return null;
}

export function mergePersonalFact(
  memory: PersonalMemory,
  user: string,
  key: string,
  value: string
): { memory: PersonalMemory; changed: boolean } {
  const cleanUser = (user || "Anonymous").trim() || "Anonymous";
  const cleanKey = (key || "statement").trim() || "statement";
  const cleanVal = cleanUserPrefix(value);
  if (!cleanVal) return { memory, changed: false };

  const next: PersonalMemory = { ...memory };
  const list: PersonalFact[] = [...(next[cleanUser] || [])];
  const kLow = cleanKey.toLowerCase();
  const vLow = cleanVal.toLowerCase();

  const existingNamedIdx =
    kLow !== "statement"
      ? list.findIndex((e) => (e.key || "").trim().toLowerCase() === kLow)
      : -1;

  if (existingNamedIdx >= 0) {
    const existing = list[existingNamedIdx];
    if (cleanUserPrefix(existing.value).toLowerCase() === vLow) {
      return { memory, changed: false };
    }
    list[existingNamedIdx] = {
      key: cleanKey,
      value: cleanVal,
      time: Date.now(),
    };
    next[cleanUser] = list;
    return { memory: next, changed: true };
  }

  const isDup = list.some(
    (e) =>
      (e.key || "statement").trim().toLowerCase() === kLow &&
      cleanUserPrefix(e.value).toLowerCase() === vLow
  );
  if (isDup) return { memory, changed: false };

  list.push({ key: cleanKey, value: cleanVal, time: Date.now() });
  next[cleanUser] = list;
  return { memory: next, changed: true };
}

export function selectRelevantThreadSummaries(
  threads: ChatThread[],
  activeThreadId: string,
  queryText: string,
  limit = 10
): Array<{ title: string; character: string; summary: string; updatedAt: number }> {
  const queryWords = new Set(extractKeywords(queryText));
  const candidates = threads.filter((t) => {
    if (t.id === activeThreadId) return false;
    return Boolean(t.summary?.trim()) || t.messages.length > 0;
  });

  const scored = candidates.map((t) => {
    const summaryText =
      t.summary?.trim() ||
      t.messages
        .slice(-3)
        .map((m) => `${m.role === "user" ? m.user || "User" : CHARACTERS[t.characterId].shortName}: ${m.content.slice(0, 90)}`)
        .join(" | ");
    const haystackWords = new Set([
      ...(t.keywords || []),
      ...extractKeywords(`${t.title} ${summaryText}`),
    ]);
    let overlap = 0;
    for (const qw of queryWords) {
      if (haystackWords.has(qw)) overlap += 1;
    }
    return {
      thread: t,
      summary: summaryText,
      score: overlap * 10 + (t.pinned ? 3 : 0),
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.thread.updatedAt - a.thread.updatedAt;
  });

  return scored.slice(0, limit).map(({ thread, summary }) => ({
    title: thread.title,
    character: CHARACTERS[thread.characterId]?.name || thread.characterId,
    summary: summary.slice(0, 320),
    updatedAt: thread.updatedAt,
  }));
}

export function normalizeImportedTimestamp(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return Date.now();
  // broclubai.py stores Python time.time() seconds; JS uses ms
  return num < 1e12 ? Math.round(num * 1000) : Math.round(num);
}

export function parseImportedJson(
  rawJson: unknown,
  current: {
    threads: ChatThread[];
    adminMemory: AdminFact[];
    personalMemory: PersonalMemory;
    settings: SharedClubSettings;
  }
): {
  label: string;
  threads: ChatThread[];
  adminMemory: AdminFact[];
  personalMemory: PersonalMemory;
  settings: SharedClubSettings;
} | null {
  if (!rawJson || typeof rawJson !== "object") return null;

  // Case 1: Full Study Club backup JSON
  if ("adminMemory" in rawJson || "threads" in rawJson || "personalMemory" in rawJson) {
    const data = rawJson as Partial<FullBackupExport>;
    const adminMemory = Array.isArray(data.adminMemory)
      ? data.adminMemory
          .filter((e) => e && typeof e.key === "string" && typeof e.value === "string")
          .map((e) => ({ key: e.key, value: e.value, time: normalizeImportedTimestamp(e.time) }))
      : current.adminMemory;

    const personalMemory: PersonalMemory =
      data.personalMemory && typeof data.personalMemory === "object"
        ? (data.personalMemory as PersonalMemory)
        : current.personalMemory;

    const threads = Array.isArray(data.threads)
      ? (data.threads.filter((t) => t && typeof t.id === "string" && Array.isArray(t.messages)) as ChatThread[])
      : current.threads;

    const settings: SharedClubSettings = {
      ...DEFAULT_SHARED_SETTINGS,
      ...current.settings,
      ...(data.settings || {}),
    };

    return { label: "Full Study Club backup", threads, adminMemory, personalMemory, settings };
  }

  // Case 2: Raw broclubai.py admin_memory.json OR chat_memory.json (both are arrays!)
  if (Array.isArray(rawJson)) {
    const isChatHistory = rawJson.every(
      (item) => item && typeof item === "object" && "role" in item && "content" in item
    );
    if (isChatHistory && rawJson.length > 0) {
      const messages: ChatMessage[] = rawJson
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => {
          const rawContent = String(m.content || "");
          const match = rawContent.match(/^\[USER:([^\]]+)\]:\s*([\s\S]*)$/);
          return {
            id: makeId("msg"),
            role: m.role as "user" | "assistant",
            user: m.role === "user" ? (match ? match[1] : undefined) : undefined,
            content: match ? match[2] : rawContent,
            createdAt: Date.now(),
            characterId: m.role === "assistant" ? "alya" : undefined,
          };
        });
      const importedThread: ChatThread = {
        id: makeId("thread"),
        title: "Imported Group Chat",
        characterId: "alya",
        messages,
        summary: "",
        keywords: extractKeywords(messages.map((m) => m.content).join(" ")),
        pinned: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      return {
        label: `broclubai.py chat_memory.json (${messages.length} msgs)`,
        threads: [importedThread, ...current.threads],
        adminMemory: current.adminMemory,
        personalMemory: current.personalMemory,
        settings: current.settings,
      };
    }

    const adminFacts: AdminFact[] = rawJson
      .filter((item) => item && typeof item === "object" && "key" in item && "value" in item)
      .map((item) => ({
        key: String(item.key),
        value: String(item.value),
        time: normalizeImportedTimestamp(item.time),
      }));
    if (adminFacts.length > 0) {
      return {
        label: `broclubai.py admin_memory.json (${adminFacts.length} facts)`,
        threads: current.threads,
        adminMemory: adminFacts,
        personalMemory: current.personalMemory,
        settings: current.settings,
      };
    }
    return null;
  }

  // Case 3: Raw broclubai.py personal_memory.json ({ Hugo: [...], Omar: [...] })
  const obj = rawJson as Record<string, unknown>;
  const entries = Object.entries(obj);
  const looksLikePersonal =
    entries.length > 0 &&
    entries.every(
      ([, v]) =>
        Array.isArray(v) &&
        v.every((item) => item && typeof item === "object" && "value" in item)
    );
  if (looksLikePersonal) {
    let nextMem: PersonalMemory = { ...current.personalMemory };
    let count = 0;
    for (const [person, list] of entries) {
      for (const item of list as Array<{ key?: string; value?: string; time?: number }>) {
        if (!item?.value) continue;
        const merged = mergePersonalFact(
          nextMem,
          person,
          String(item.key || "statement"),
          String(item.value)
        );
        if (merged.changed) {
          nextMem = merged.memory;
          count += 1;
        }
      }
    }
    return {
      label: `broclubai.py personal_memory.json (${count} new facts)`,
      threads: current.threads,
      adminMemory: current.adminMemory,
      personalMemory: nextMem,
      settings: current.settings,
    };
  }

  return null;
}

export function detectSpeechLang(text: string): string {
  if (/[а-яё]/i.test(text)) return "ru-RU";
  if (/[åäö]/i.test(text) || /\b(och|är|jag|du|inte|för|det|hur|vad|varför|bra|hej)\b/i.test(text)) {
    return "sv-SE";
  }
  return "en-US";
}
