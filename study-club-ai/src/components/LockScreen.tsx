"use client";

import { useState, type FormEvent } from "react";
import { Lock, ArrowRight } from "lucide-react";
import { DEFAULT_USERS } from "@/lib/characters";

interface LockScreenProps {
  onUnlocked: (chosenUser: string) => void;
  defaultUser: string;
}

export default function LockScreen({ onUnlocked, defaultUser }: LockScreenProps) {
  const [passcode, setPasscode] = useState("");
  const [user, setUser] = useState(defaultUser || DEFAULT_USERS[0]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Incorrect passcode.");
        return;
      }
      onUnlocked(user);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafafa] p-4 dark:bg-[#0d1017]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-7 shadow-sm dark:border-zinc-800 dark:bg-[#141924]"
      >
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Study Club AI</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Enter the shared club passcode to jump in.
          </p>
        </div>

        <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Who are you?
        </label>
        <select
          value={user}
          onChange={(e) => setUser(e.target.value)}
          className="mb-4 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-500"
        >
          {DEFAULT_USERS.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <label className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Club Passcode
        </label>
        <input
          type="password"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="Enter passcode"
          autoFocus
          className="mb-3 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-500"
        />

        {error && (
          <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || !passcode.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          {loading ? "Checking..." : "Enter Club"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}
