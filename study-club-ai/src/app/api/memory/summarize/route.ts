import { NextResponse } from "next/server";
import type Groq from "groq-sdk";
import { isRequestAuthorized } from "@/lib/server/auth";
import { buildReasoningParams, getGroqClient } from "@/lib/server/groq";
import type { ChatMessage } from "@/lib/types";

export const maxDuration = 30;

interface SummarizeRequestBody {
  threadTitle: string;
  characterName: string;
  messages: ChatMessage[];
  activeUser: string;
  extractFacts: boolean;
  updateTitle: boolean;
}

interface SummarizeResult {
  title?: string;
  summary?: string;
  keywords?: string[];
  facts?: Array<{ user?: string; key?: string; value?: string }>;
}

export async function POST(req: Request) {
  if (!(await isRequestAuthorized())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as SummarizeRequestBody;
    const recent = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
    if (recent.length < 2) {
      return NextResponse.json({ skipped: true });
    }

    const transcript = recent
      .map((m) => {
        const speaker = m.role === "user" ? m.user || body.activeUser || "User" : body.characterName || "AI";
        return `${speaker}: ${String(m.content || "").slice(0, 600)}`;
      })
      .join("\n");

    const systemInstruction = [
      "You maintain cross-chat memory for a friend study-club app.",
      "Respond ONLY with a valid JSON object matching this schema:",
      '{"title": string, "summary": string, "keywords": string[], "facts": [{"user": string, "key": string, "value": string}]}',
      "Rules:",
      "- title: short 2 to 6 word descriptive title (same language as conversation, no quotes).",
      "- summary: 1 to 2 factual sentences capturing the main topic, homework subject, test/goal, or key details so other chats can remember what happened here. Max 280 chars.",
      "- keywords: 3 to 8 lowercase topic keywords (single words or short nouns) for matching across chats.",
      body.extractFacts
        ? "- facts: ONLY durable personal preferences, interests, school subjects, upcoming exams, or origin stated directly by a user. Skip temporary moods, jokes, questions, passwords, phone numbers, home addresses, or anything said by the AI. Use [] if none."
        : "- facts: return [].",
    ].join("\n");

    const model = "openai/gpt-oss-20b" as const;
    const groq = getGroqClient();

    const payload = {
      model,
      messages: [
        { role: "system" as const, content: systemInstruction },
        {
          role: "user" as const,
          content: `Current title: ${body.threadTitle}\nUpdate title: ${body.updateTitle ? "yes" : "no"}\n\nTranscript:\n${transcript}`,
        },
      ],
      response_format: { type: "json_object" as const },
      max_completion_tokens: 512,
      stream: false as const,
      ...buildReasoningParams(model, "low", true),
    };

    const completion = await groq.chat.completions.create(
      payload as unknown as Groq.Chat.ChatCompletionCreateParamsNonStreaming
    );

    const raw = completion.choices?.[0]?.message?.content || "{}";
    let parsed: SummarizeResult = {};
    try {
      parsed = JSON.parse(raw) as SummarizeResult;
    } catch {
      return NextResponse.json({ skipped: true });
    }

    const cleanTitle =
      body.updateTitle && typeof parsed.title === "string" && parsed.title.trim()
        ? parsed.title.trim().replace(/^["']|["']$/g, "").slice(0, 50)
        : undefined;

    const cleanSummary =
      typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 320) : "";

    const cleanKeywords = Array.isArray(parsed.keywords)
      ? Array.from(
          new Set(
            parsed.keywords
              .filter((k): k is string => typeof k === "string")
              .map((k) => k.trim().toLowerCase())
              .filter((k) => k.length >= 2 && k.length <= 28)
          )
        ).slice(0, 10)
      : [];

    const cleanFacts =
      body.extractFacts && Array.isArray(parsed.facts)
        ? parsed.facts
            .filter(
              (f) =>
                f &&
                typeof f.value === "string" &&
                f.value.trim().length > 0 &&
                f.value.trim().length <= 160
            )
            .slice(0, 4)
            .map((f) => ({
              user: (typeof f.user === "string" && f.user.trim()) || body.activeUser || "Anonymous",
              key: (typeof f.key === "string" && f.key.trim().slice(0, 36)) || "statement",
              value: f.value!.trim(),
            }))
        : [];

    return NextResponse.json({
      title: cleanTitle,
      summary: cleanSummary,
      keywords: cleanKeywords,
      facts: cleanFacts,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Summary failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
