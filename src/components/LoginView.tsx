"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { MEMBERS } from "@/types/kanban";
import type { SessionUser } from "@/lib/auth";
import { SearchableSelect } from "./SearchableSelect";

const ROLE_OPTIONS = [
  { value: "Fullstack", label: "Fullstack Engineer" },
  { value: "Frontend", label: "Frontend Engineer" },
  { value: "Backend", label: "Backend Engineer" },
  { value: "Product", label: "Product Manager" },
  { value: "Designer", label: "Product Designer" },
];

export function LoginView({ currentUser }: { currentUser: SessionUser }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Fullstack");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePreset = async (memberId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preset", memberId }),
      });
      if (!res.ok) throw new Error("Failed");
      router.push("/");
      router.refresh();
    } catch {
      setError("Could not sign in. Please try again.");
      setLoading(false);
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "custom",
          name: name.trim(),
          email: email.trim(),
          role,
        }),
      });
      if (!res.ok) throw new Error("Invalid input");
      router.push("/");
      router.refresh();
    } catch {
      setError("Please enter a valid name and email address.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#fbfbfa] flex flex-col justify-between p-6 sm:p-10">
      {/* Top Bar */}
      <div className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center">
            <svg
              viewBox="0 0 16 16"
              className="w-3.5 h-3.5 text-white"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M2 11L6 4L10 9L14 3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <span className="text-[13px] font-semibold text-zinc-900">
            Cadence
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-400">
          Cycle 14 Workspace
        </span>
      </div>

      {/* Centered Editorial Auth Card */}
      <main className="animate-view-enter w-full max-w-[420px] mx-auto my-8 space-y-6">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
            Sign in to Cadence
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Enter immediately with a demo test account or create your own session.
          </p>
        </div>

        {/* 1-Click Demo Test Account */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => handlePreset("dhanu")}
            className="w-full h-10 px-3.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium flex items-center justify-between cursor-pointer transition-all duration-150 active:scale-[0.985] disabled:opacity-50"
          >
            <span className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-zinc-700 font-mono text-[10px]">
                DEMO
              </span>
              Continue as Dhanu (Fullstack)
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <div className="grid grid-cols-3 gap-2">
            {MEMBERS.map((m) => {
              const active = !currentUser.isGuest && currentUser.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handlePreset(m.id)}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? "border-zinc-900 bg-zinc-100"
                      : "border-[#e6e6e3] bg-white hover:border-zinc-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className="w-5 h-5 rounded-full text-[9px] font-bold text-white inline-flex items-center justify-center"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.initials}
                    </span>
                    {active && <Check className="w-3 h-3 text-zinc-900" />}
                  </div>
                  <div className="text-xs font-medium text-zinc-900">
                    {m.name}
                  </div>
                  <div className="text-[10.5px] text-zinc-400">{m.role}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-[#e6e6e3]" />
          <span className="px-3 text-[11px] text-zinc-400">
            or use your own name &amp; email
          </span>
          <div className="flex-1 border-t border-[#e6e6e3]" />
        </div>

        {/* Custom Profile Form */}
        <form
          onSubmit={handleCustomSubmit}
          className="bg-white rounded-xl border border-[#e6e6e3] p-4 space-y-3.5"
        >
          <label className="block text-xs">
            <span className="text-zinc-600 font-medium">Name</span>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Budi Santoso"
              className="mt-1 w-full h-8 px-2.5 rounded-md border border-[#e6e6e3] text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </label>

          <label className="block text-xs">
            <span className="text-zinc-600 font-medium">Email</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="mt-1 w-full h-8 px-2.5 rounded-md border border-[#e6e6e3] text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </label>

          <div className="block text-xs">
            <span className="text-zinc-600 font-medium block mb-1">Role</span>
            <SearchableSelect
              value={role}
              options={ROLE_OPTIONS}
              onChange={setRole}
              searchable={false}
              ariaLabel="Select your role"
            />
          </div>

          {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-8 rounded-md bg-[#f4f4f2] hover:bg-zinc-200/80 border border-[#e6e6e3] text-zinc-900 text-xs font-medium disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            {loading ? "Signing in..." : "Continue with profile"}
          </button>
        </form>
      </main>

      <footer className="max-w-5xl w-full mx-auto flex items-center justify-between text-[11px] text-zinc-400 font-mono">
        <span>Next.js · Drizzle · Neon Postgres</span>
        <span>Ctrl+K Keyboard-First</span>
      </footer>
    </div>
  );
}
