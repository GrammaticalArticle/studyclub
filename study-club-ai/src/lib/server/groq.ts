import Groq from "groq-sdk";
import { MODEL_INFO } from "@/lib/characters";
import type { ModelId, ReasoningEffort } from "@/lib/types";

let cachedClient: Groq | null = null;
let cachedKey = "";

export function getGroqClient(): Groq {
  const apiKey = (process.env.GROQ_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured on the server.");
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new Groq({ apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export function sanitizeModel(model: string | undefined, hasImages: boolean): ModelId {
  if (hasImages) {
    // qwen/qwen3.8-27b supports multimodal image + text inputs on Groq
    return "qwen/qwen3.8-27b";
  }
  if (model && model in MODEL_INFO) {
    return model as ModelId;
  }
  return "openai/gpt-oss-120b";
}

export function sanitizeReasoning(
  model: ModelId,
  effort: string | undefined
): ReasoningEffort {
  const valid: ReasoningEffort[] = ["none", "low", "medium", "high"];
  const chosen = valid.includes(effort as ReasoningEffort)
    ? (effort as ReasoningEffort)
    : "medium";
  if (chosen === "none" && !MODEL_INFO[model].supportsNone) {
    return "low";
  }
  return chosen;
}

/**
 * Groq rules:
 * - include_reasoning and reasoning_format are mutually exclusive (never pass both).
 * - When JSON mode is enabled, reasoning_format must be "hidden" or "parsed" (never "raw").
 * - Qwen 3.8 27B recommends reasoning_format: "hidden".
 */
export function buildReasoningParams(
  model: ModelId,
  reasoningEffort: ReasoningEffort,
  jsonMode: boolean
): Record<string, string | boolean> {
  if (model === "qwen/qwen3.8-27b") {
    return {
      reasoning_effort: reasoningEffort,
      reasoning_format: "hidden",
    };
  }
  if (jsonMode) {
    return {
      reasoning_effort: reasoningEffort,
      reasoning_format: "hidden",
    };
  }
  return {
    reasoning_effort: reasoningEffort,
    include_reasoning: false,
  };
}
