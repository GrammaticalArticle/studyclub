import { NextResponse } from "next/server";
import type Groq from "groq-sdk";
import {
  BASE_STYLE_RULES,
  CHARACTERS,
  GROUP_CHAT_EXTRA_RULES,
} from "@/lib/characters";
import { cleanAiReply } from "@/lib/memory";
import { isRequestAuthorized } from "@/lib/server/auth";
import {
  buildReasoningParams,
  getGroqClient,
  sanitizeModel,
  sanitizeReasoning,
} from "@/lib/server/groq";
import type {
  AdminFact,
  CharacterId,
  ChatMessage,
  PersonalMemory,
} from "@/lib/types";

export const maxDuration = 60;

interface ChatRequestBody {
  characterId: CharacterId;
  activeUser: string;
  model?: string;
  reasoningEffort?: string;
  groupChatMode?: boolean;
  messages: ChatMessage[];
  images?: Array<{ name: string; dataUrl: string }>;
  textFiles?: Array<{ name: string; content: string }>;
  adminMemory: AdminFact[];
  personalMemory: PersonalMemory;
  otherChatSummaries: Array<{
    title: string;
    character: string;
    summary: string;
  }>;
}

function buildSystemPrompt(body: ChatRequestBody): string {
  const char = CHARACTERS[body.characterId] ?? CHARACTERS.alya;
  const parts: string[] = [
    char.personaPrompt,
    BASE_STYLE_RULES,
  ];

  if (body.groupChatMode) {
    parts.push(GROUP_CHAT_EXTRA_RULES);
  }

  parts.push(
    `The person currently typing is: ${body.activeUser || "Anonymous"}. Address them naturally without prefixing your message with their @handle.`
  );

  if (Array.isArray(body.adminMemory) && body.adminMemory.length > 0) {
    const lines = body.adminMemory
      .filter((e) => e && (e.key || e.value))
      .map((e) => `- ${e.key}: ${e.value}`);
    if (lines.length > 0) {
      parts.push(
        "ADMIN FACTS (highest priority, always treat as true, never contradict):\n" +
          lines.join("\n")
      );
    }
  }

  if (body.personalMemory && typeof body.personalMemory === "object") {
    const lines: string[] = [];
    for (const [person, entries] of Object.entries(body.personalMemory)) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        if (!entry?.value?.trim()) continue;
        if (!entry.key || entry.key.toLowerCase() === "statement") {
          lines.push(`- ${person}: ${entry.value}`);
        } else {
          lines.push(`- ${person} (${entry.key}): ${entry.value}`);
        }
      }
    }
    if (lines.length > 0) {
      parts.push(
        "PERSONAL FACTS (remembered across all chats):\n" + lines.join("\n")
      );
    }
  }

  if (Array.isArray(body.otherChatSummaries) && body.otherChatSummaries.length > 0) {
    const lines = body.otherChatSummaries
      .filter((c) => c && c.summary?.trim())
      .map((c) => `- [${c.character}] "${c.title}": ${c.summary}`);
    if (lines.length > 0) {
      parts.push(
        "RECENT OTHER CHATS (memory carried over from separate chat threads):\n" +
          lines.join("\n")
      );
    }
  }

  return parts.join("\n\n");
}

function isSafeDataImage(url: string): boolean {
  return /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(url);
}

export async function POST(req: Request) {
  if (!(await isRequestAuthorized())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as ChatRequestBody;
    const rawImages = Array.isArray(body.images)
      ? body.images.filter((img) => img?.dataUrl && isSafeDataImage(img.dataUrl)).slice(0, 3)
      : [];
    const hasImages = rawImages.length > 0;

    const model = sanitizeModel(body.model, hasImages);
    const reasoningEffort = sanitizeReasoning(model, body.reasoningEffort);
    const reasoningParams = buildReasoningParams(model, reasoningEffort, false);
    const groq = getGroqClient();

    const systemPrompt = buildSystemPrompt(body);
    const historySlice = Array.isArray(body.messages) ? body.messages.slice(-24) : [];

    if (historySlice.length === 0) {
      return NextResponse.json({ error: "Message history is empty." }, { status: 400 });
    }

    const formattedMessages: Groq.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
    ];

    for (let i = 0; i < historySlice.length; i += 1) {
      const m = historySlice[i];
      const isLastUser = i === historySlice.length - 1 && m.role === "user";
      const prefix =
        m.role === "user" && m.user ? `[USER:${m.user}]: ` : "";

      let textContent = `${prefix}${m.content}`;

      if (isLastUser && Array.isArray(body.textFiles) && body.textFiles.length > 0) {
        const fileBlocks = body.textFiles
          .slice(0, 3)
          .map(
            (f) =>
              `\n\n[Attached file: ${f.name}]\n---\n${String(f.content || "").slice(0, 12000)}\n---`
          )
          .join("");
        textContent += fileBlocks;
      }

      if (isLastUser && hasImages) {
        const contentParts: Groq.Chat.ChatCompletionContentPart[] = [
          { type: "text", text: textContent || `${prefix}Please look at the attached image(s).` },
          ...rawImages.map(
            (img) =>
              ({
                type: "image_url",
                image_url: { url: img.dataUrl },
              }) as Groq.Chat.ChatCompletionContentPartImage
          ),
        ];
        formattedMessages.push({
          role: "user",
          content: contentParts,
        });
      } else {
        formattedMessages.push({
          role: m.role === "assistant" ? "assistant" : "user",
          content: textContent,
        });
      }
    }

    const requestPayload = {
      model,
      messages: formattedMessages,
      max_completion_tokens: 2048,
      stream: false as const,
      ...reasoningParams,
    };

    const completion = await groq.chat.completions.create(
      requestPayload as unknown as Groq.Chat.ChatCompletionCreateParamsNonStreaming
    );

    const rawReply = completion.choices?.[0]?.message?.content || "";
    const reply = cleanAiReply(rawReply);

    if (!reply) {
      return NextResponse.json(
        { error: "Model returned an empty response. Try sending again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      reply,
      modelUsed: model,
      reasoningUsed: reasoningEffort,
      switchedToVision: hasImages && body.model !== "qwen/qwen3.8-27b",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reach Groq API.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
