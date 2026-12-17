"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, UserCheck, X } from "lucide-react";
import { MEMBERS } from "@/types/kanban";
import type { SessionUser } from "@/lib/auth";
import { SearchableSelect } from "./SearchableSelect";

interface AuthModalProps {
  currentUser: SessionUser;
  onClose: () => void;
  onSuccess: (user: SessionUser) => void;
}

const ROLE_OPTIONS = [
  { value: "Personal", label: "Personal" },
  { value: "Team Lead", label: "Team Lead" },
  { value: "Developer", label: "Developer" },
  { value: "Designer", label: "Designer" },
  { value: "Marketing", label: "Marketing" },
  { value: "Operations", label: "Operations" },
  { value: "Student", label: "Student" },
];

export function AuthModal({ currentUser, onClose, onSuccess }: AuthModalProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Personal");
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
      if (!res.ok) throw new Error("Sign in failed");
      const data = (await res.json()) as { user: SessionUser };
      onSuccess(data.user);
      onClose();
    } catch {
      setError("Could not switch account.");
    } finally {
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
      const data = (await res.json()) as { user: SessionUser };
      onSuccess(data.user);
      onClose();
    } catch {
      setError("Please enter a valid name and email.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
      onClose();
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Sign in to Cadence"
        className="animate-modal-enter w-full max-w-md bg-white rounded-xl border border-zinc-300 shadow-2xl overflow-hidden"
      >
        <div className="h-12 px-5 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-bold text-zinc-900">
              Workspace Account
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-1 rounded hover:bg-zinc-100 text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Quick Demo Accounts */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              Quick Switch Team Profile
            </div>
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
                        : "border-zinc-200 hover:border-zinc-300 bg-white"
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full text-[10px] font-bold text-white inline-flex items-center justify-center mb-1.5"
                      style={{ backgroundColor: m.color }}
                    >
                      {m.initials}
                    </span>
                    <div className="text-xs font-semibold text-zinc-900">
                      {m.name}
                    </div>
                    <div className="text-[10.5px] text-zinc-500">{m.role}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-zinc-200" />
            <span className="px-2.5 text-[11px] text-zinc-400">
              or sign in as your own profile
            </span>
            <div className="flex-1 border-t border-zinc-200" />
          </div>

          {/* Custom User Sign-in */}
          <form onSubmit={handleCustomSubmit} className="space-y-3">
            <label className="block text-xs">
              <span className="text-zinc-600 font-medium">Your Name</span>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Budi Santoso"
                className="mt-1 w-full px-3 py-1.5 rounded-md border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-xs">
                <span className="text-zinc-600 font-medium">Email</span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="mt-1 w-full px-3 py-1.5 rounded-md border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            </div>

            {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

            <div className="pt-1 flex items-center justify-between gap-2">
              {!currentUser.isGuest ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              ) : (
                <span className="text-[11px] text-zinc-400">
                  Saved via signed HTTP-only cookie
                </span>
              )}

              <button
                type="submit"
                disabled={loading}
                className="px-4 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.98]"
              >
                {loading ? "Signing in..." : "Continue"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
