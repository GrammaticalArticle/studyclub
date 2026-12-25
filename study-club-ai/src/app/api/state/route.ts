import { NextResponse } from "next/server";
import { isRequestAuthorized } from "@/lib/server/auth";
import {
  deleteThread,
  importFullState,
  loadClubState,
  saveAdminMemory,
  savePersonalMemory,
  saveSharedSettings,
  upsertThread,
} from "@/lib/server/storage";
import type {
  AdminFact,
  ChatThread,
  PersonalMemory,
  SharedClubSettings,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isRequestAuthorized())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const state = await loadClubState();
    return NextResponse.json(state);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

type StateMutation =
  | { action: "upsert_thread"; thread: ChatThread }
  | { action: "delete_thread"; threadId: string }
  | { action: "set_admin"; adminMemory: AdminFact[] }
  | { action: "set_personal"; personalMemory: PersonalMemory }
  | { action: "set_settings"; settings: SharedClubSettings }
  | {
      action: "import_all";
      threads: ChatThread[];
      adminMemory: AdminFact[];
      personalMemory: PersonalMemory;
      settings: SharedClubSettings;
    };

export async function POST(req: Request) {
  if (!(await isRequestAuthorized())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as StateMutation;
    let storageMode = "client";

    switch (body.action) {
      case "upsert_thread":
        if (!body.thread || typeof body.thread.id !== "string") {
          return NextResponse.json({ error: "Invalid thread payload." }, { status: 400 });
        }
        storageMode = await upsertThread(body.thread);
        break;
      case "delete_thread":
        if (typeof body.threadId !== "string" || !body.threadId) {
          return NextResponse.json({ error: "Invalid threadId." }, { status: 400 });
        }
        storageMode = await deleteThread(body.threadId);
        break;
      case "set_admin":
        if (!Array.isArray(body.adminMemory)) {
          return NextResponse.json({ error: "Invalid adminMemory." }, { status: 400 });
        }
        storageMode = await saveAdminMemory(body.adminMemory);
        break;
      case "set_personal":
        if (!body.personalMemory || typeof body.personalMemory !== "object") {
          return NextResponse.json({ error: "Invalid personalMemory." }, { status: 400 });
        }
        storageMode = await savePersonalMemory(body.personalMemory);
        break;
      case "set_settings":
        if (!body.settings || typeof body.settings !== "object") {
          return NextResponse.json({ error: "Invalid settings." }, { status: 400 });
        }
        storageMode = await saveSharedSettings(body.settings);
        break;
      case "import_all":
        storageMode = await importFullState({
          threads: Array.isArray(body.threads) ? body.threads : [],
          adminMemory: Array.isArray(body.adminMemory) ? body.adminMemory : [],
          personalMemory: body.personalMemory || {},
          settings: body.settings,
        });
        break;
      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    return NextResponse.json({ ok: true, storageMode, syncedAt: Date.now() });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save state.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
