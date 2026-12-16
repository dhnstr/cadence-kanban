"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LogIn, Menu, Plus, Search, X } from "lucide-react";
import type {
  FocusFilter,
  Issue,
  IssuePriority,
  IssueStatus,
  TeamId,
  ViewMode,
} from "@/types/kanban";
import { COLUMNS, TEAMS } from "@/types/kanban";
import type { SessionUser } from "@/lib/auth";
import { StatusIcon } from "./PrioritySignal";
import { KanbanCard } from "./KanbanCard";
import { IssueDrawer } from "./IssueDrawer";
import { CommandPalette } from "./CommandPalette";
import { NewIssueModal } from "./NewIssueModal";
import { ShortcutsModal } from "./ShortcutsModal";
import { AuthModal } from "./AuthModal";
import { ListView } from "./ListView";
import { CycleView } from "./CycleView";

interface CadenceAppProps {
  initialIssues: Issue[];
  storageMode: "postgres" | "local";
  initialUser: SessionUser;
}

export function CadenceApp({
  initialIssues,
  storageMode,
  initialUser,
}: CadenceAppProps) {
  const [issues, setIssues] = useState<Issue[]>(initialIssues);
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [focusFilter, setFocusFilter] = useState<FocusFilter>("all");
  const [activeTeam, setActiveTeam] = useState<TeamId | "all">("all");
  const [currentUser, setCurrentUser] = useState<SessionUser>(initialUser);
  const [showAuth, setShowAuth] = useState(false);
  const currentUserId = currentUser.id;
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [draggedIssueId, setDraggedIssueId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<IssueStatus | null>(null);
  const [showPalette, setShowPalette] = useState(false);
  const [newIssueStatus, setNewIssueStatus] = useState<IssueStatus | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId]
  );

  const teamFiltered = useMemo(() => {
    if (activeTeam === "all") return issues;
    return issues.filter((i) => i.teamId === activeTeam);
  }, [issues, activeTeam]);

  const filteredIssues = useMemo(() => {
    switch (focusFilter) {
      case "my_focus":
        return teamFiltered.filter((i) => i.assigneeId === currentUserId);
      case "blocked":
        return teamFiltered.filter((i) => Boolean(i.blockedByKey));
      case "pr_ready":
        return teamFiltered.filter((i) => Boolean(i.prNumber));
      case "due_today":
        return teamFiltered.filter((i) => i.isDueToday);
      default:
        return teamFiltered;
    }
  }, [teamFiltered, focusFilter, currentUserId]);

  const counts = useMemo(
    () => ({
      myFocus: teamFiltered.filter((i) => i.assigneeId === currentUserId).length,
      blocked: teamFiltered.filter((i) => Boolean(i.blockedByKey)).length,
      prReady: teamFiltered.filter((i) => Boolean(i.prNumber)).length,
      dueToday: teamFiltered.filter((i) => i.isDueToday).length,
      donePct: teamFiltered.length
        ? Math.round(
            (teamFiltered.filter((i) => i.status === "done").length /
              teamFiltered.length) *
              100
          )
        : 0,
    }),
    [teamFiltered, currentUserId]
  );

  const showError = useCallback((msg: string) => {
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner(null), 3500);
  }, []);

  const handleUpdateIssue = useCallback(
    async (id: string, patch: Partial<Issue>) => {
      const snapshot = issues;
      setIssues((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );

      try {
        const res = await fetch(`/api/issues/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error("Update failed");
        const data = (await res.json()) as { issue: Issue };
        setIssues((prev) =>
          prev.map((item) => (item.id === id ? data.issue : item))
        );
      } catch {
        setIssues(snapshot);
        showError("Could not sync change — rolled back to previous state.");
      }
    },
    [issues, showError]
  );

  const handleCreateIssue = useCallback(
    async (payload: {
      title: string;
      description: string;
      status: IssueStatus;
      priority: IssuePriority;
      tag: string;
      teamId: TeamId;
      assigneeId: string;
      blockedByKey: string | null;
      dueLabel: string;
    }) => {
      const res = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showError("Failed to create issue.");
        return;
      }
      const data = (await res.json()) as { issue: Issue };
      setIssues((prev) => [...prev, data.issue]);
      setSelectedIssueId(data.issue.id);
    },
    [showError]
  );

  const handleDeleteIssue = useCallback(
    async (id: string) => {
      const snapshot = issues;
      setIssues((prev) => prev.filter((i) => i.id !== id));
      setSelectedIssueId(null);

      try {
        const res = await fetch(`/api/issues/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Delete failed");
      } catch {
        setIssues(snapshot);
        showError("Failed to delete issue.");
      }
    },
    [issues, showError]
  );

  const handleToggleSubtask = useCallback(
    async (issueId: string, subtaskId: string, done: boolean) => {
      const snapshot = issues;
      setIssues((prev) =>
        prev.map((iss) =>
          iss.id === issueId
            ? {
                ...iss,
                subtasks: iss.subtasks.map((s) =>
                  s.id === subtaskId ? { ...s, done } : s
                ),
              }
            : iss
        )
      );

      try {
        const res = await fetch(`/api/issues/${issueId}/subtasks`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subtaskId, done }),
        });
        if (!res.ok) throw new Error("Subtask update failed");
      } catch {
        setIssues(snapshot);
        showError("Failed to update subtask.");
      }
    },
    [issues, showError]
  );

  const handleAddSubtask = useCallback(
    async (issueId: string, title: string) => {
      const res = await fetch(`/api/issues/${issueId}/subtasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) {
        showError("Failed to add subtask.");
        return;
      }
      const data = (await res.json()) as {
        subtask: Issue["subtasks"][number];
      };
      setIssues((prev) =>
        prev.map((iss) =>
          iss.id === issueId
            ? { ...iss, subtasks: [...iss.subtasks, data.subtask] }
            : iss
        )
      );
    },
    [showError]
  );

  const handleAddComment = useCallback(
    async (issueId: string, body: string) => {
      const res = await fetch(`/api/issues/${issueId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorId: currentUserId, body }),
      });
      if (!res.ok) {
        showError("Failed to save comment.");
        return;
      }
      const data = (await res.json()) as {
        comment: Issue["comments"][number];
      };
      setIssues((prev) =>
        prev.map((iss) =>
          iss.id === issueId
            ? { ...iss, comments: [...iss.comments, data.comment] }
            : iss
        )
      );
    },
    [currentUserId, showError]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowPalette((v) => !v);
        return;
      }

      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "Escape") {
        setShowPalette(false);
        setShowShortcuts(false);
        setShowAuth(false);
        setNewIssueStatus(null);
        setSelectedIssueId(null);
        setMobileMenuOpen(false);
        return;
      }

      if (inInput) return;

      if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        setNewIssueStatus("backlog");
      } else if (e.key === "?") {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      } else if (e.key === "1") {
        setViewMode("board");
      } else if (e.key === "2") {
        setViewMode("list");
      } else if (e.key === "3") {
        setViewMode("cycle");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentMember = currentUser;

  const activeTeamName =
    activeTeam === "all"
      ? "All Teams"
      : TEAMS.find((t) => t.id === activeTeam)?.name ?? "Core Platform";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-zinc-900 text-zinc-100 select-none">
      {/* Brand */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center shrink-0">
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
          <div>
            <div className="text-sm font-bold leading-tight text-white">
              Cadence
            </div>
            <div className="text-[11px] text-zinc-400 leading-tight">
              Engineering
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1 rounded text-zinc-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Jump */}
      <div className="px-4 pb-3">
        <button
          type="button"
          onClick={() => setShowPalette(true)}
          className="w-full h-8 px-2.5 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-between text-xs text-zinc-400 hover:text-zinc-200 hover:border-zinc-600 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5" />
            Quick jump...
          </span>
          <kbd className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 font-mono text-[10px] text-zinc-400">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Primary Nav */}
      <nav className="px-3 space-y-0.5" aria-label="Primary">
        {(
          [
            { id: "board", label: "Active Cycle", count: teamFiltered.length },
            { id: "list", label: "Issue List", count: filteredIssues.length },
            { id: "cycle", label: "Cycle Insights", count: null },
          ] as const
        ).map((item) => {
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setViewMode(item.id);
                setMobileMenuOpen(false);
              }}
              className={`relative w-full h-8 px-3 rounded-md flex items-center justify-between text-[12.5px] cursor-pointer transition-colors ${
                active
                  ? "bg-zinc-800 text-white font-semibold"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-blue-600" />
              )}
              <span>{item.label}</span>
              {item.count !== null && (
                <span className="font-mono text-[11px]">{item.count}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="my-4 mx-4 border-t border-zinc-800" />

      {/* Teams */}
      <div className="px-3 flex-1 overflow-y-auto">
        <div className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Teams
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveTeam("all");
            setMobileMenuOpen(false);
          }}
          className={`w-full h-8 px-2.5 rounded-md flex items-center gap-2.5 text-[12.5px] cursor-pointer ${
            activeTeam === "all"
              ? "bg-zinc-800/80 text-white font-semibold"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-zinc-400" />
          All Teams
        </button>
        {TEAMS.map((team) => {
          const active = activeTeam === team.id;
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => {
                setActiveTeam(team.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full h-8 px-2.5 rounded-md flex items-center gap-2.5 text-[12.5px] cursor-pointer ${
                active
                  ? "bg-zinc-800/80 text-white font-semibold"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: team.color }}
              />
              {team.name}
            </button>
          );
        })}
      </div>

      {/* User / Auth Footer */}
      <div className="p-3 border-t border-zinc-800">
        <button
          type="button"
          onClick={() => setShowAuth(true)}
          className="w-full p-1.5 rounded-lg hover:bg-zinc-800 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-full border border-zinc-700 flex items-center justify-center text-[11px] font-bold text-white shrink-0"
              style={{ backgroundColor: currentMember.color }}
            >
              {currentMember.initials}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {currentMember.name}
                {currentMember.isGuest && (
                  <span className="ml-1.5 text-[10px] font-normal text-zinc-400">
                    (Guest)
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                {currentMember.role} ·{" "}
                {storageMode === "postgres" ? "Neon Postgres" : "Local Store"}
              </div>
            </div>
          </div>
          <LogIn className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#f5f5f4]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-56 shrink-0 h-full">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-zinc-950/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-64 h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Topbar */}
        <header className="h-14 px-4 sm:px-6 bg-white border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-md text-zinc-600 hover:bg-zinc-100"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-[13px] truncate">
              <span className="text-zinc-500 hidden sm:inline">
                {activeTeamName}
              </span>
              <span className="text-zinc-300 hidden sm:inline">/</span>
              <h1 className="font-bold text-zinc-900 truncate">
                Cycle 14 — Release
              </h1>
            </div>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-100 border border-zinc-200 text-[11px] font-semibold text-zinc-700 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-green-600" />
              On track · {counts.donePct}%
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* View Switcher */}
            <div
              role="tablist"
              aria-label="View mode"
              className="hidden sm:flex items-center p-0.5 rounded-md bg-stone-100 border border-zinc-200 text-xs"
            >
              {(["board", "list", "cycle"] as const).map((mode) => (
                <button
                  key={mode}
                  role="tab"
                  aria-selected={viewMode === mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-2.5 py-1 rounded capitalize cursor-pointer transition-colors ${
                    viewMode === mode
                      ? "bg-white text-zinc-900 font-semibold shadow-2xs"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setNewIssueStatus("backlog")}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New issue
            </button>
          </div>
        </header>

        {/* Focus & Triage Strip */}
        <div className="min-h-11 px-4 sm:px-6 py-1.5 bg-[#fafaf9] border-b border-zinc-200 flex items-center justify-between gap-3 overflow-x-auto shrink-0">
          <div className="flex items-center gap-2 shrink-0">
            {(
              [
                { id: "all", label: "All issues", dot: null },
                {
                  id: "my_focus",
                  label: `My focus (${counts.myFocus})`,
                  dot: "#2563EB",
                },
                {
                  id: "blocked",
                  label: `Blocked (${counts.blocked})`,
                  dot: "#DC2626",
                },
                {
                  id: "pr_ready",
                  label: `PR ready (${counts.prReady})`,
                  dot: "#16A34A",
                },
                {
                  id: "due_today",
                  label: `Due today (${counts.dueToday})`,
                  dot: "#D97706",
                },
              ] as const
            ).map((chip) => {
              const active = focusFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFocusFilter(chip.id)}
                  className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-[11.5px] cursor-pointer transition-colors ${
                    active
                      ? "bg-zinc-900 text-white font-semibold"
                      : "bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-300"
                  }`}
                >
                  {chip.dot && (
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: chip.dot }}
                    />
                  )}
                  {chip.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowShortcuts(true)}
            className="hidden md:inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 hover:text-zinc-800 cursor-pointer shrink-0"
          >
            Press <kbd className="px-1 py-0.5 rounded bg-white border border-zinc-200">?</kbd>{" "}
            for shortcuts
          </button>
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="px-6 py-2 bg-red-50 border-b border-red-200 text-xs font-medium text-red-700"
          >
            {errorBanner}
          </div>
        )}

        {/* Workspace Canvas */}
        <main className="flex-1 overflow-auto">
          {viewMode === "board" && (
            <div className="p-4 sm:p-6 flex gap-3.5 min-w-max lg:min-w-0 lg:grid lg:grid-cols-4 h-full items-start">
              {COLUMNS.map((col) => {
                const colIssues = filteredIssues.filter(
                  (i) => i.status === col.id
                );
                const count = colIssues.length;
                const wip = col.wipLimit;
                const ratio = wip ? Math.min(1, count / wip) : count ? 0.5 : 0;
                const overWip = wip !== null && count > wip;
                const isDropTarget = dragOverCol === col.id;

                return (
                  <section
                    key={col.id}
                    aria-label={`${col.label} column`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverCol(col.id);
                    }}
                    onDragLeave={() => setDragOverCol(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverCol(null);
                      const id =
                        e.dataTransfer.getData("text/plain") || draggedIssueId;
                      setDraggedIssueId(null);
                      if (!id) return;
                      const existing = issues.find((i) => i.id === id);
                      if (existing && existing.status !== col.id) {
                        handleUpdateIssue(id, { status: col.id });
                      }
                    }}
                    className={`w-[286px] lg:w-auto rounded-[10px] p-2 transition-colors ${
                      isDropTarget
                        ? "bg-blue-50/80 ring-2 ring-blue-500/40"
                        : "bg-[#ecece9]"
                    }`}
                  >
                    {/* Column Header + WIP bar */}
                    <div className="px-1.5 pt-1 pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <StatusIcon status={col.id} />
                          <h2 className="text-[13px] font-bold text-zinc-900">
                            {col.label}
                          </h2>
                        </div>
                        <span
                          className={`font-mono text-[11.5px] font-semibold ${
                            overWip ? "text-red-600" : "text-zinc-500"
                          }`}
                        >
                          {count}
                          {wip ? ` / ${wip}` : ""}
                        </span>
                      </div>
                      <div className="mt-2 h-[2px] w-full rounded-full bg-zinc-300/70 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            overWip
                              ? "bg-red-600"
                              : col.id === "in_progress"
                                ? "bg-blue-600"
                                : col.id === "in_review"
                                  ? "bg-amber-600"
                                  : col.id === "done"
                                    ? "bg-green-600"
                                    : "bg-zinc-500"
                          }`}
                          style={{ width: `${Math.round(ratio * 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Cards */}
                    <div className="space-y-2">
                      {colIssues.map((issue) => (
                        <KanbanCard
                          key={issue.id}
                          issue={issue}
                          isSelected={selectedIssueId === issue.id}
                          onSelect={(iss) => setSelectedIssueId(iss.id)}
                          onDragStart={(e, id) => {
                            setDraggedIssueId(id);
                            e.dataTransfer.setData("text/plain", id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setNewIssueStatus(col.id)}
                      className="mt-2 w-full py-1.5 px-2 rounded-md text-left text-xs font-semibold text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 cursor-pointer transition-colors"
                    >
                      + Add issue
                    </button>
                  </section>
                );
              })}
            </div>
          )}

          {viewMode === "list" && (
            <ListView
              issues={filteredIssues}
              onSelect={(iss) => setSelectedIssueId(iss.id)}
              onUpdate={handleUpdateIssue}
            />
          )}

          {viewMode === "cycle" && <CycleView issues={teamFiltered} />}
        </main>
      </div>

      {/* Overlays */}
      {selectedIssue && (
        <IssueDrawer
          key={selectedIssue.id}
          issue={selectedIssue}
          allIssues={issues}
          currentUser={currentUser}
          onClose={() => setSelectedIssueId(null)}
          onUpdate={handleUpdateIssue}
          onDelete={handleDeleteIssue}
          onToggleSubtask={handleToggleSubtask}
          onAddSubtask={handleAddSubtask}
          onAddComment={handleAddComment}
        />
      )}

      {showPalette && (
        <CommandPalette
          issues={issues}
          selectedIssue={selectedIssue}
          onClose={() => setShowPalette(false)}
          onSelectIssue={(iss) => setSelectedIssueId(iss.id)}
          onOpenNewIssue={() => setNewIssueStatus("backlog")}
          onUpdateIssue={handleUpdateIssue}
        />
      )}

      {newIssueStatus && (
        <NewIssueModal
          defaultStatus={newIssueStatus}
          defaultTeam={activeTeam === "all" ? "core" : activeTeam}
          currentUser={currentUser}
          allIssues={issues}
          onClose={() => setNewIssueStatus(null)}
          onCreate={handleCreateIssue}
        />
      )}

      {showShortcuts && (
        <ShortcutsModal onClose={() => setShowShortcuts(false)} />
      )}

      {showAuth && (
        <AuthModal
          currentUser={currentUser}
          onClose={() => setShowAuth(false)}
          onSuccess={(user) => setCurrentUser(user)}
        />
      )}
    </div>
  );
}
