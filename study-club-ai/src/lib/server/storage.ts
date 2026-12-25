import fs from "node:fs/promises";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { DEFAULT_SHARED_SETTINGS } from "@/lib/characters";
import { SEED_ADMIN_MEMORY, SEED_PERSONAL_MEMORY } from "@/lib/seedData";
import type {
  AdminFact,
  ChatThread,
  ClubStatePayload,
  PersonalMemory,
  SharedClubSettings,
  StorageMode,
} from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "club-state.json");

const REDIS_KEYS = {
  seeded: "studyclub:seeded",
  admin: "studyclub:admin",
  personal: "studyclub:personal",
  settings: "studyclub:settings",
  threadsHash: "studyclub:threads",
} as const;

interface PersistedFileState {
  threads: ChatThread[];
  adminMemory: AdminFact[];
  personalMemory: PersonalMemory;
  settings: SharedClubSettings;
}

function getRedisClient(): Redis | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim();
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export function detectStorageMode(): StorageMode {
  if (getRedisClient()) return "redis";
  // Vercel serverless filesystem is ephemeral/read-only unless Redis is attached
  if (process.env.VERCEL === "1") return "client";
  return "file";
}

function defaultState(): PersistedFileState {
  return {
    threads: [],
    adminMemory: [...SEED_ADMIN_MEMORY],
    personalMemory: structuredClone(SEED_PERSONAL_MEMORY),
    settings: { ...DEFAULT_SHARED_SETTINGS, users: [...DEFAULT_SHARED_SETTINGS.users] },
  };
}

function parseMaybeJson<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

async function ensureRedisSeeded(redis: Redis): Promise<void> {
  const seeded = await redis.get(REDIS_KEYS.seeded);
  if (seeded) return;
  const init = defaultState();
  await Promise.all([
    redis.set(REDIS_KEYS.admin, JSON.stringify(init.adminMemory)),
    redis.set(REDIS_KEYS.personal, JSON.stringify(init.personalMemory)),
    redis.set(REDIS_KEYS.settings, JSON.stringify(init.settings)),
    redis.set(REDIS_KEYS.seeded, "1"),
  ]);
}

async function readFileState(): Promise<PersistedFileState> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedFileState>;
    const init = defaultState();
    return {
      threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      adminMemory: Array.isArray(parsed.adminMemory) ? parsed.adminMemory : init.adminMemory,
      personalMemory:
        parsed.personalMemory && typeof parsed.personalMemory === "object"
          ? parsed.personalMemory
          : init.personalMemory,
      settings: {
        ...init.settings,
        ...(parsed.settings || {}),
        users:
          Array.isArray(parsed.settings?.users) && parsed.settings.users.length > 0
            ? parsed.settings.users
            : init.settings.users,
      },
    };
  } catch {
    const init = defaultState();
    await writeFileState(init);
    return init;
  }
}

async function writeFileState(state: PersistedFileState): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2) + "\n", "utf8");
  await fs.rename(tmp, DATA_FILE);
}

export async function loadClubState(): Promise<ClubStatePayload> {
  const mode = detectStorageMode();

  if (mode === "redis") {
    const redis = getRedisClient()!;
    await ensureRedisSeeded(redis);
    const [adminRaw, personalRaw, settingsRaw, threadsMap] = await Promise.all([
      redis.get(REDIS_KEYS.admin),
      redis.get(REDIS_KEYS.personal),
      redis.get(REDIS_KEYS.settings),
      redis.hgetall<Record<string, unknown>>(REDIS_KEYS.threadsHash),
    ]);
    const init = defaultState();
    const threads: ChatThread[] = [];
    if (threadsMap && typeof threadsMap === "object") {
      for (const value of Object.values(threadsMap)) {
        const t = parseMaybeJson<ChatThread | null>(value, null);
        if (t && typeof t.id === "string") threads.push(t);
      }
    }
    threads.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
    const parsedSettings = parseMaybeJson<Partial<SharedClubSettings>>(settingsRaw, {});
    return {
      storageMode: "redis",
      threads,
      adminMemory: parseMaybeJson<AdminFact[]>(adminRaw, init.adminMemory),
      personalMemory: parseMaybeJson<PersonalMemory>(personalRaw, init.personalMemory),
      settings: {
        ...init.settings,
        ...parsedSettings,
        users:
          Array.isArray(parsedSettings.users) && parsedSettings.users.length > 0
            ? parsedSettings.users
            : init.settings.users,
      },
      syncedAt: Date.now(),
    };
  }

  if (mode === "file") {
    const data = await readFileState();
    const sorted = [...data.threads].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
    return {
      storageMode: "file",
      threads: sorted,
      adminMemory: data.adminMemory,
      personalMemory: data.personalMemory,
      settings: data.settings,
      syncedAt: Date.now(),
    };
  }

  // Client mode (Vercel without Redis): client owns localStorage state
  const init = defaultState();
  return {
    storageMode: "client",
    threads: [],
    adminMemory: init.adminMemory,
    personalMemory: init.personalMemory,
    settings: init.settings,
    syncedAt: Date.now(),
  };
}

export async function upsertThread(thread: ChatThread): Promise<StorageMode> {
  const mode = detectStorageMode();
  if (mode === "redis") {
    const redis = getRedisClient()!;
    await ensureRedisSeeded(redis);
    await redis.hset(REDIS_KEYS.threadsHash, { [thread.id]: JSON.stringify(thread) });
    return "redis";
  }
  if (mode === "file") {
    const state = await readFileState();
    const idx = state.threads.findIndex((t) => t.id === thread.id);
    if (idx >= 0) state.threads[idx] = thread;
    else state.threads.unshift(thread);
    await writeFileState(state);
    return "file";
  }
  return "client";
}

export async function deleteThread(threadId: string): Promise<StorageMode> {
  const mode = detectStorageMode();
  if (mode === "redis") {
    const redis = getRedisClient()!;
    await redis.hdel(REDIS_KEYS.threadsHash, threadId);
    return "redis";
  }
  if (mode === "file") {
    const state = await readFileState();
    state.threads = state.threads.filter((t) => t.id !== threadId);
    await writeFileState(state);
    return "file";
  }
  return "client";
}

export async function saveAdminMemory(adminMemory: AdminFact[]): Promise<StorageMode> {
  const mode = detectStorageMode();
  if (mode === "redis") {
    const redis = getRedisClient()!;
    await ensureRedisSeeded(redis);
    await redis.set(REDIS_KEYS.admin, JSON.stringify(adminMemory));
    return "redis";
  }
  if (mode === "file") {
    const state = await readFileState();
    state.adminMemory = adminMemory;
    await writeFileState(state);
    return "file";
  }
  return "client";
}

export async function savePersonalMemory(personalMemory: PersonalMemory): Promise<StorageMode> {
  const mode = detectStorageMode();
  if (mode === "redis") {
    const redis = getRedisClient()!;
    await ensureRedisSeeded(redis);
    await redis.set(REDIS_KEYS.personal, JSON.stringify(personalMemory));
    return "redis";
  }
  if (mode === "file") {
    const state = await readFileState();
    state.personalMemory = personalMemory;
    await writeFileState(state);
    return "file";
  }
  return "client";
}

export async function saveSharedSettings(settings: SharedClubSettings): Promise<StorageMode> {
  const mode = detectStorageMode();
  if (mode === "redis") {
    const redis = getRedisClient()!;
    await ensureRedisSeeded(redis);
    await redis.set(REDIS_KEYS.settings, JSON.stringify(settings));
    return "redis";
  }
  if (mode === "file") {
    const state = await readFileState();
    state.settings = settings;
    await writeFileState(state);
    return "file";
  }
  return "client";
}

export async function importFullState(payload: {
  threads: ChatThread[];
  adminMemory: AdminFact[];
  personalMemory: PersonalMemory;
  settings: SharedClubSettings;
}): Promise<StorageMode> {
  const mode = detectStorageMode();
  if (mode === "redis") {
    const redis = getRedisClient()!;
    await redis.del(REDIS_KEYS.threadsHash);
    if (payload.threads.length > 0) {
      const map: Record<string, string> = {};
      for (const t of payload.threads) {
        map[t.id] = JSON.stringify(t);
      }
      await redis.hset(REDIS_KEYS.threadsHash, map);
    }
    await Promise.all([
      redis.set(REDIS_KEYS.admin, JSON.stringify(payload.adminMemory)),
      redis.set(REDIS_KEYS.personal, JSON.stringify(payload.personalMemory)),
      redis.set(REDIS_KEYS.settings, JSON.stringify(payload.settings)),
      redis.set(REDIS_KEYS.seeded, "1"),
    ]);
    return "redis";
  }
  if (mode === "file") {
    await writeFileState(payload);
    return "file";
  }
  return "client";
}
