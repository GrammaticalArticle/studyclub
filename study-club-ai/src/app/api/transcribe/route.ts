import { NextResponse } from "next/server";
import { isRequestAuthorized } from "@/lib/server/auth";
import { getGroqClient } from "@/lib/server/groq";

export const maxDuration = 30;
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB safety cap (Groq free tier limit is 25 MB)

export async function POST(req: Request) {
  if (!(await isRequestAuthorized())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const audio = formData.get("file");
    if (!(audio instanceof File)) {
      return NextResponse.json({ error: "Missing audio file." }, { status: 400 });
    }
    if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio file must be between 1 byte and 10 MB." },
        { status: 400 }
      );
    }

    const groq = getGroqClient();
    const transcription = await groq.audio.transcriptions.create({
      file: audio,
      model: "whisper-large-v3-turbo",
      response_format: "json",
    });

    return NextResponse.json({ text: (transcription.text || "").trim() });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Transcription failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
