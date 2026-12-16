"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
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
    <div className="min-h-screen w-full grid lg:grid-cols-2 bg-[#fafaf9]">
      {/* Left Architectural Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-[#161618] text-zinc-100 p-10 border-r border-zinc-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center">
              <svg
                viewBox="0 0 16 16"
                className="w-4 h-4 text-white"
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
            <span className="text-sm font-bold tracking-tight text-white">
              Cadence
            </span>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to board
          </Link>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold tracking-tight text-white leading-tight">
            Ship engineering cycles without spreadsheet noise.
          </h1>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Built for product engineers who want WIP limits, live PR signals,
            dependency tracking, and keyboard-first triage in one fast workspace.
          </p>

          {/* Grounded product snapshot */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-zinc-400">CAD-142</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-400 font-mono text-[11px]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                PR #88 · Passing
              </span>
            </div>
            <div className="text-sm font-semibold text-white">
              Optimistic drag-and-drop sync with Neon Postgres
            </div>
            <div className="pt-1 flex items-center justify-between text-[11px] text-zinc-400 border-t border-zinc-800">
              <span>WIP Limit: 3 / 4</span>
              <span className="font-mono">Ctrl+K · S · P · B</span>
            </div>
          </div>
        </div>

        <div className="text-xs text-zinc-500 font-mono">
          Next.js · Drizzle ORM · Neon Postgres
        </div>
      </div>

      {/* Right Sign-in Panel */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="animate-view-enter w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center justify-between mb-2">
            <span className="text-sm font-bold text-zinc-900">Cadence</span>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Board
            </Link>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
              Sign in to Cadence
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              Use a 1-click demo test account or sign in with your own profile.
            </p>
          </div>

          {/* 1-Click Demo Test Account */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => handlePreset("dhanu")}
              className="w-full h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-between cursor-pointer transition-all duration-150 active:scale-[0.985] disabled:opacity-50 shadow-sm"
            >
              <span className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-blue-500/50 font-mono text-[10px]">
                  DEMO
                </span>
                Continue with Demo Test Account (Dhanu)
              </span>
              <ArrowRight className="w-4 h-4" />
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
                        ? "border-blue-600 bg-blue-50/70"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className="w-6 h-6 rounded-full text-[10px] font-bold text-white inline-flex items-center justify-center"
                        style={{ backgroundColor: m.color }}
                      >
                        {m.initials}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-blue-600" />}
                    </div>
                    <div className="text-xs font-semibold text-zinc-900">
                      {m.name}
                    </div>
                    <div className="text-[11px] text-zinc-500">{m.role}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-zinc-200" />
            <span className="px-3 text-[11px] text-zinc-400">
              or continue with your own profile
            </span>
            <div className="flex-1 border-t border-zinc-200" />
          </div>

          {/* Custom Profile Form */}
          <form
            onSubmit={handleCustomSubmit}
            className="bg-white rounded-xl border border-zinc-200 p-5 space-y-4"
          >
            <label className="block text-xs">
              <span className="text-zinc-700 font-semibold">Full Name</span>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Budi Santoso"
                className="mt-1.5 w-full h-9 px-3 rounded-md border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <label className="block text-xs">
              <span className="text-zinc-700 font-semibold">Work Email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1.5 w-full h-9 px-3 rounded-md border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <div className="block text-xs">
              <span className="text-zinc-700 font-semibold block mb-1.5">
                Role
              </span>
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
              className="w-full h-9 rounded-md bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.985]"
            >
              {loading ? "Signing in..." : "Enter Workspace"}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
