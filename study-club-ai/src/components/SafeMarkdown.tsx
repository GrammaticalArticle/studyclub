"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[0.88em] text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="my-2 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 text-zinc-100 dark:border-zinc-700">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3 py-1.5 text-[11px] text-zinc-400">
        <span>{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-zinc-800 hover:text-zinc-100"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="club-scrollbar overflow-x-auto p-3 text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderTextBlock(block: string, blockKey: number): ReactNode {
  const lines = block.split("\n");
  const out: ReactNode[] = [];
  let listItems: string[] = [];
  let orderedItems: string[] = [];
  let key = 0;

  const flushLists = () => {
    if (listItems.length > 0) {
      out.push(
        <ul key={`${blockKey}-ul-${key++}`} className="my-1.5 list-disc space-y-1 pl-5">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
    if (orderedItems.length > 0) {
      out.push(
        <ol key={`${blockKey}-ol-${key++}`} className="my-1.5 list-decimal space-y-1 pl-5">
          {orderedItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      orderedItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const ulMatch = line.match(/^\s*[-*]\s+(.+)/);
    const olMatch = line.match(/^\s*\d+\.\s+(.+)/);
    const hMatch = line.match(/^(#{1,3})\s+(.+)/);
    const qMatch = line.match(/^>\s*(.+)/);

    if (ulMatch) {
      if (orderedItems.length > 0) flushLists();
      listItems.push(ulMatch[1]);
      continue;
    }
    if (olMatch) {
      if (listItems.length > 0) flushLists();
      orderedItems.push(olMatch[1]);
      continue;
    }

    flushLists();

    if (!line.trim()) {
      out.push(<div key={`${blockKey}-sp-${key++}`} className="h-1.5" />);
    } else if (hMatch) {
      const sizeCls =
        hMatch[1].length === 1
          ? "text-base font-bold"
          : hMatch[1].length === 2
          ? "text-[15px] font-semibold"
          : "text-sm font-semibold";
      out.push(
        <p key={`${blockKey}-h-${key++}`} className={`mt-2 mb-1 ${sizeCls}`}>
          {renderInline(hMatch[2])}
        </p>
      );
    } else if (qMatch) {
      out.push(
        <blockquote
          key={`${blockKey}-q-${key++}`}
          className="my-1.5 border-l-2 border-zinc-300 pl-3 text-zinc-600 dark:border-zinc-600 dark:text-zinc-300"
        >
          {renderInline(qMatch[1])}
        </blockquote>
      );
    } else {
      out.push(
        <p key={`${blockKey}-p-${key++}`} className="leading-relaxed whitespace-pre-wrap">
          {renderInline(line)}
        </p>
      );
    }
  }

  flushLists();
  return <div key={blockKey}>{out}</div>;
}

export default function SafeMarkdown({ content }: { content: string }) {
  const parts: Array<{ type: "text" | "code"; value: string; lang?: string }> = [];
  const fenceRe = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRe.exec(content || "")) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", value: content.slice(lastIndex, match.index) });
    }
    parts.push({ type: "code", lang: match[1] || "", value: match[2].replace(/\n$/, "") });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < (content || "").length) {
    parts.push({ type: "text", value: content.slice(lastIndex) });
  }

  return (
    <div className="space-y-1 text-[14.5px] leading-relaxed break-words">
      {parts.map((part, idx) =>
        part.type === "code" ? (
          <CodeBlock key={idx} language={part.lang || ""} code={part.value} />
        ) : (
          renderTextBlock(part.value, idx)
        )
      )}
    </div>
  );
}
