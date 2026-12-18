"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckSquare, LogIn, Menu, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import type {
  CalendarEvent,
  CategoryItem,
  EventType,
  FocusFilter,
  Issue,
  IssuePriority,
  IssueStatus,
  TeamId,
  ViewMode,
} from "@/types/kanban";
import { COLUMNS, TEAMS } from "@/types/kanban";
import type { SessionUser } from "@/lib/auth";
import { KanbanBoard } from "./KanbanBoard";
import { IssueDrawer } from "./IssueDrawer";
import { CommandPalette } from "./CommandPalette";
import { NewIssueModal } from "./NewIssueModal";
import { ShortcutsModal } from "./ShortcutsModal";
import { AuthModal } from "./AuthModal";
import { ListView } from "./ListView";
import { CycleView } from "./CycleView";
import { SettingsView } from "./SettingsView";
import { CalendarView } from "./CalendarView";
import { AiAssistModal } from "./AiAssistModal";
import { SearchableSelect } from "./SearchableSelect";
import { Toast, type ToastMessage } from "./Toast";

interface CadenceAppProps {
  initialIssues: Issue[];
  initialCategories: CategoryItem[];
  initialEvents: CalendarEvent[];
  storageMode: "postgres" | "local";
  initialUser: SessionUser;
}

export function CadenceApp({
  initialIssues,
  initialCategories,
  initialEvents,
  storageMode,
  initialUser,
}: CadenceAppProps) {
  const [issues, setIssues] = useState<Issue[]>(initialIssues);
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [focusFilter, setFocusFilter] = useState<FocusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [inlineSearch, setInlineSearch] = useState<string>("");
  const [activeTeam, setActiveTeam] = useState<TeamId | "all">("all");
  const [currentUser, setCurrentUser] = useState<SessionUser>(initialUser);
  const [showAuth, setShowAuth] = useState(false);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [showPalette, setShowPalette] = useState(false);
  const [newIssueStatus, setNewIssueStatus] = useState<IssueStatus | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showAiAssist, setShowAiAssist] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const currentUserId = currentUser.id;

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) ?? null,
    [issues, selectedIssueId]
  );

  const teamFiltered = useMemo(() => {
    if (activeTeam === "all") return issues;
    return issues.filter((i) => i.teamId === activeTeam);
  }, [issues, activeTeam]);

  const filteredIssues = useMemo(() => {
    let base = teamFiltered;
    switch (focusFilter) {
      case "my_focus":
        base = base.filter((i) => i.assigneeId === currentUserId);
        break;
      case "blocked":
        base = base.filter((i) => Boolean(i.blockedByKey));
        break;
      case "pr_ready":
        base = base.filter((i) => Boolean(i.prNumber));
        break;
      case "due_today":
        base = base.filter((i) => i.isDueToday);
        break;
    }
    if (categoryFilter !== "all") {
      base = base.filter(
        (i) => i.tag.toLowerCase() === categoryFilter.toLowerCase()
      );
    }
    const q = inlineSearch.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (i) =>
          i.key.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q) ||
          i.tag.toLowerCase().includes(q)
      );
    }
    return base;
  }, [teamFiltered, focusFilter, categoryFilter, inlineSearch, currentUserId]);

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

  const notify = useCallback((text: string, tone: "success" | "error" = "success") => {
    setToast({ id: Date.now(), text, tone });
    setTimeout(() => setToast(null), 2800);
  }, []);

  const showError = useCallback(
    (msg: string) => notify(msg, "error"),
    [notify]
  );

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
        if (patch.status) {
          const colLabel =
            COLUMNS.find((c) => c.id === patch.status)?.label ?? patch.status;
          notify(`Moved ${data.issue.key} to ${colLabel}`);
        }
      } catch {
        setIssues(snapshot);
        showError("Could not sync change — rolled back to previous state.");
      }
    },
    [issues, notify, showError]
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
      notify(`Created ${data.issue.key}`);
    },
    [notify, showError]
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

  const handleToggleCheck = useCallback((id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setConfirmDeleteAll(false);
  }, []);

  const handleToggleAllFiltered = useCallback(() => {
    const allSelected =
      filteredIssues.length > 0 &&
      filteredIssues.every((i) => checkedIds.has(i.id));
    if (allSelected) {
      setCheckedIds(new Set());
    } else {
      setCheckedIds(new Set(filteredIssues.map((i) => i.id)));
    }
    setConfirmDeleteAll(false);
  }, [filteredIssues, checkedIds]);

  const handleBulkDeleteSelected = useCallback(async () => {
    const ids = Array.from(checkedIds);
    if (ids.length === 0) return;
    const snapshot = issues;
    const idSet = new Set(ids);
    setIssues((prev) => prev.filter((i) => !idSet.has(i.id)));
    if (selectedIssueId && idSet.has(selectedIssueId)) {
      setSelectedIssueId(null);
    }
    setCheckedIds(new Set());
    setSelectionMode(false);

    try {
      const res = await fetch("/api/issues", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (!res.ok) throw new Error("Bulk delete failed");
      notify(`Deleted ${ids.length} issue${ids.length > 1 ? "s" : ""}.`);
    } catch {
      setIssues(snapshot);
      showError("Failed to delete selected issues.");
    }
  }, [checkedIds, issues, selectedIssueId, notify, showError]);

  const handleDeleteAll = useCallback(async () => {
    if (!confirmDeleteAll) {
      setConfirmDeleteAll(true);
      return;
    }
    const snapshot = issues;
    setIssues([]);
    setSelectedIssueId(null);
    setCheckedIds(new Set());
    setSelectionMode(false);
    setConfirmDeleteAll(false);

    try {
      const res = await fetch("/api/issues", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error("Delete all failed");
      notify("All issues deleted.");
    } catch {
      setIssues(snapshot);
      showError("Failed to delete all issues.");
    }
  }, [confirmDeleteAll, issues, notify, showError]);

  const handleCreateEvent = useCallback(
    async (payload: {
      title: string;
      description: string;
      date: string;
      startTime: string;
      endTime: string;
      type: EventType;
      location: string;
    }) => {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showError("Failed to schedule event.");
        return;
      }
      const data = (await res.json()) as { event: CalendarEvent };
      setEvents((prev) =>
        [...prev, data.event].sort((a, b) =>
          `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
        )
      );
      notify(`Scheduled "${data.event.title}"`);
    },
    [notify, showError]
  );

  const handleDeleteEvent = useCallback(
    async (id: string) => {
      const snapshot = events;
      setEvents((prev) => prev.filter((e) => e.id !== id));
      try {
        const res = await fetch(`/api/events/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
        notify("Event removed.");
      } catch {
        setEvents(snapshot);
        showError("Failed to delete event.");
      }
    },
    [events, notify, showError]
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

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setNewIssueStatus("backlog");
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
        setShowAiAssist(false);
        setShowAuth(false);
        setNewIssueStatus(null);
        setSelectedIssueId(null);
        setMobileMenuOpen(false);
        return;
      }

      if (inInput || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "?") {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      } else if (e.key === "1") {
        setViewMode("board");
      } else if (e.key === "2") {
        setViewMode("list");
      } else if (e.key === "3") {
        setViewMode("calendar");
      } else if (e.key === "4") {
        setViewMode("cycle");
      } else if (e.key === "5") {
        setViewMode("settings");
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
    <div className="flex flex-col h-full bg-[#f4f4f2] text-zinc-900 border-r border-[#e6e6e3] select-none">
      {/* Brand */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-zinc-900 flex items-center justify-center shrink-0">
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
          <div>
            <div className="text-[13px] font-semibold leading-tight text-zinc-900">
              Cadence
            </div>
            <div className="text-[11px] text-zinc-500 leading-tight">
              Task Workspace
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1 rounded text-zinc-500 hover:text-zinc-900"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Jump */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => setShowPalette(true)}
          className="w-full h-8 px-2.5 rounded-md bg-white border border-[#e6e6e3] flex items-center justify-between text-xs text-zinc-400 hover:text-zinc-700 hover:border-zinc-300 cursor-pointer transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5" />
            Search...
          </span>
          <kbd className="font-mono text-[10px] text-zinc-400">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Primary Nav */}
      <nav className="px-2.5 space-y-0.5" aria-label="Primary">
        {(
          [
            { id: "board", label: "Active Board", count: teamFiltered.length },
            { id: "list", label: "Task List", count: filteredIssues.length },
            { id: "calendar", label: "Calendar", count: events.length },
            { id: "cycle", label: "Overview", count: null },
            { id: "settings", label: "Settings", count: null },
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
              className={`w-full h-7 px-2.5 rounded-md flex items-center justify-between text-[12.5px] cursor-pointer transition-colors ${
                active
                  ? "bg-zinc-200/70 text-zinc-900 font-semibold"
                  : "text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/40"
              }`}
            >
              <span>{item.label}</span>
              {item.count !== null && (
                <span className="font-mono text-[11px] text-zinc-400">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="my-3.5 mx-3 border-t border-[#e6e6e3]" />

      {/* Workspaces */}
      <div className="px-2.5 flex-1 overflow-y-auto">
        <div className="px-2 pb-1.5 text-[11px] font-medium text-zinc-400">
          Workspaces
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveTeam("all");
            setMobileMenuOpen(false);
          }}
          className={`w-full h-7 px-2.5 rounded-md flex items-center gap-2 text-[12.5px] cursor-pointer ${
            activeTeam === "all"
              ? "bg-zinc-200/70 text-zinc-900 font-semibold"
              : "text-zinc-600 hover:text-zinc-900"
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
          All Workspaces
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
              className={`w-full h-7 px-2.5 rounded-md flex items-center gap-2 text-[12.5px] cursor-pointer ${
                active
                  ? "bg-zinc-200/70 text-zinc-900 font-semibold"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: team.color }}
              />
              {team.name}
            </button>
          );
        })}
      </div>

      {/* User / Auth Footer */}
      <div className="p-2.5 border-t border-[#e6e6e3]">
        <button
          type="button"
          onClick={() => setShowAuth(true)}
          className="w-full p-1.5 rounded-md hover:bg-zinc-200/60 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
              style={{ backgroundColor: currentMember.color }}
            >
              {currentMember.initials}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-zinc-900 truncate">
                {currentMember.name}
              </div>
              <div className="text-[10.5px] text-zinc-500 truncate">
                {currentMember.role} ·{" "}
                {storageMode === "postgres" ? "Postgres" : "Local"}
              </div>
            </div>
          </div>
          <LogIn className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#fbfbfa]">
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
        <header className="h-12 px-4 sm:px-6 bg-[#fbfbfa] border-b border-[#e6e6e3] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-md text-zinc-600 hover:bg-zinc-200/60"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-[13px] truncate">
              <span className="text-zinc-400 hidden sm:inline">
                {activeTeamName}
              </span>
              <span className="text-zinc-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-zinc-900 truncate">
                {viewMode === "settings"
                  ? "Settings"
                  : viewMode === "calendar"
                    ? "Calendar"
                    : viewMode === "cycle"
                      ? "Overview"
                      : "Active Board"}
              </h1>
              <span className="font-mono text-[11px] text-zinc-400 hidden md:inline">
                · {counts.donePct}% done
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* View Switcher */}
            <div
              role="tablist"
              aria-label="View mode"
              className="hidden sm:flex items-center p-0.5 rounded-md bg-zinc-200/60 text-xs"
            >
              {(["board", "list", "calendar", "cycle"] as const).map((mode) => (
                <button
                  key={mode}
                  role="tab"
                  aria-selected={viewMode === mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-2.5 py-1 rounded capitalize cursor-pointer transition-colors ${
                    viewMode === mode
                      ? "bg-white text-zinc-900 font-medium shadow-2xs"
                      : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAiAssist(true)}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-[#e6e6e3] bg-white text-zinc-800 text-xs font-medium hover:bg-zinc-50 cursor-pointer transition-transform active:scale-[0.98]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Assist
            </button>

            <button
              type="button"
              onClick={() => setNewIssueStatus("backlog")}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-zinc-900 text-white text-xs font-medium hover:bg-zinc-800 cursor-pointer transition-transform active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5" />
              New task
            </button>
          </div>
        </header>

        {/* Task Filter Strip — only shown on Board and List views */}
        {(viewMode === "board" || viewMode === "list") && (
          <div className="min-h-10 px-4 sm:px-6 py-1.5 bg-[#fbfbfa] border-b border-[#e6e6e3] flex items-center justify-between gap-4 overflow-x-auto shrink-0">
            <div className="flex items-center gap-5 h-7 shrink-0">
              {(
                [
                  { id: "all", label: "All tasks", count: teamFiltered.length },
                  { id: "my_focus", label: "Assigned to me", count: counts.myFocus },
                  { id: "blocked", label: "Blocked", count: counts.blocked },
                  { id: "due_today", label: "Due today", count: counts.dueToday },
                ] as const
              ).map((tab) => {
                const active = focusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFocusFilter(tab.id)}
                    className={`relative h-full inline-flex items-center gap-1.5 text-xs cursor-pointer transition-colors ${
                      active
                        ? "text-zinc-900 font-semibold"
                        : "text-zinc-500 hover:text-zinc-800"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[10.5px] text-zinc-400">
                      {tab.count}
                    </span>
                    {active && (
                      <span className="absolute -bottom-1.5 left-0 right-0 h-[2px] bg-zinc-900 rounded-t" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Instant Search */}
              <div className="relative hidden sm:block w-40">
                <Search className="w-3 h-3 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={inlineSearch}
                  onChange={(e) => setInlineSearch(e.target.value)}
                  placeholder="Filter tasks..."
                  className="w-full h-7 pl-7 pr-2 rounded-md border border-[#e6e6e3] bg-white text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>

              {/* Master Category Filter */}
              <div className="w-36">
                <SearchableSelect
                  compact
                  searchable={categories.length > 5}
                  value={categoryFilter}
                  options={[
                    { value: "all", label: "All categories" },
                    ...categories.map((c) => ({
                      value: c.name,
                      label: c.name,
                      dotColor: c.color,
                    })),
                  ]}
                  onChange={setCategoryFilter}
                  ariaLabel="Filter by category"
                  align="right"
                />
              </div>

              {issues.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectionMode || checkedIds.size > 0) {
                      setSelectionMode(false);
                      setCheckedIds(new Set());
                      setConfirmDeleteAll(false);
                    } else {
                      setSelectionMode(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 text-xs h-7 px-2.5 rounded-md border cursor-pointer transition-colors ${
                    selectionMode || checkedIds.size > 0
                      ? "bg-zinc-900 border-zinc-900 text-white font-medium"
                      : "bg-white border-[#e6e6e3] text-zinc-600 hover:text-zinc-900 hover:border-zinc-300"
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  {checkedIds.size > 0 ? `${checkedIds.size}` : "Select"}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowShortcuts(true)}
                className="hidden md:inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 hover:text-zinc-700 cursor-pointer ml-1"
              >
                <kbd className="px-1.5 py-0.5 rounded border border-zinc-200 bg-white">?</kbd>
              </button>
            </div>
          </div>
        )}

        {/* Workspace Canvas */}
        <main className="flex-1 overflow-auto">
          {viewMode === "board" && (
            <div key="view-board" className="animate-fade-in h-full">
              <KanbanBoard
                allIssues={issues}
                filteredIssues={filteredIssues}
                selectedIssueId={selectedIssueId}
                checkedIds={checkedIds}
                selectionMode={selectionMode}
                onSelectIssue={(iss) => setSelectedIssueId(iss.id)}
                onToggleCheck={handleToggleCheck}
                onReorderLocal={(nextIssues) => setIssues(nextIssues)}
                onCommitMove={(id, status, position) =>
                  handleUpdateIssue(id, { status, position })
                }
                onQuickUpdate={(id, patch) => handleUpdateIssue(id, patch)}
                onToggleSubtask={handleToggleSubtask}
                onAddIssueInColumn={(status) => setNewIssueStatus(status)}
              />
            </div>
          )}

          {viewMode === "list" && (
            <div key="view-list" className="animate-view-enter">
              <ListView
                issues={filteredIssues}
                checkedIds={checkedIds}
                onSelect={(iss) => setSelectedIssueId(iss.id)}
                onToggleCheck={handleToggleCheck}
                onToggleAll={handleToggleAllFiltered}
                onUpdate={handleUpdateIssue}
              />
            </div>
          )}

          {viewMode === "calendar" && (
            <div key="view-calendar" className="animate-view-enter">
              <CalendarView
                events={events}
                onCreateEvent={handleCreateEvent}
                onDeleteEvent={handleDeleteEvent}
              />
            </div>
          )}

          {viewMode === "cycle" && (
            <div key="view-cycle" className="animate-view-enter">
              <CycleView issues={teamFiltered} />
            </div>
          )}

          {viewMode === "settings" && (
            <div key="view-settings" className="animate-view-enter">
              <SettingsView
                categories={categories}
                onCategoriesChange={setCategories}
                onNotify={notify}
              />
            </div>
          )}
        </main>
      </div>

      {/* Overlays */}
      {selectedIssue && (
        <IssueDrawer
          key={selectedIssue.id}
          issue={selectedIssue}
          allIssues={issues}
          categories={categories}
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
          categories={categories}
          onClose={() => setNewIssueStatus(null)}
          onCreate={handleCreateIssue}
        />
      )}

      {showShortcuts && (
        <ShortcutsModal onClose={() => setShowShortcuts(false)} />
      )}

      {showAiAssist && (
        <AiAssistModal
          assigneeId={currentUserId}
          onClose={() => setShowAiAssist(false)}
          onOpenSettings={() => setViewMode("settings")}
          onApplied={({
            created,
            updated,
            deletedIds,
            createdEvents,
            deletedEventIds,
          }) => {
            const delSet = new Set(deletedIds);
            const updMap = new Map(updated.map((u) => [u.id, u]));
            setIssues((prev) => [
              ...prev
                .filter((i) => !delSet.has(i.id))
                .map((i) => updMap.get(i.id) ?? i),
              ...created,
            ]);
            if (createdEvents.length > 0 || deletedEventIds.length > 0) {
              const delEvSet = new Set(deletedEventIds);
              setEvents((prev) =>
                [...prev.filter((e) => !delEvSet.has(e.id)), ...createdEvents].sort(
                  (a, b) =>
                    `${a.date} ${a.startTime}`.localeCompare(
                      `${b.date} ${b.startTime}`
                    )
                )
              );
            }
          }}
          onNotify={notify}
        />
      )}

      {showAuth && (
        <AuthModal
          currentUser={currentUser}
          onClose={() => setShowAuth(false)}
          onSuccess={(user) => {
            setCurrentUser(user);
            notify(`Signed in as ${user.name}`);
          }}
        />
      )}

      {(selectionMode || checkedIds.size > 0) && issues.length > 0 && (
        <div className="animate-toast-enter fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 text-white text-xs shadow-2xl border border-zinc-800">
          <span className="font-mono font-semibold px-1.5">
            {checkedIds.size} selected
          </span>

          <button
            type="button"
            onClick={handleToggleAllFiltered}
            className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium cursor-pointer transition-colors"
          >
            {filteredIssues.length > 0 &&
            filteredIssues.every((i) => checkedIds.has(i.id))
              ? "Deselect all"
              : `Select all (${filteredIssues.length})`}
          </button>

          {checkedIds.size > 0 && (
            <button
              type="button"
              onClick={handleBulkDeleteSelected}
              className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete ({checkedIds.size})
            </button>
          )}

          <button
            type="button"
            onClick={handleDeleteAll}
            className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
              confirmDeleteAll
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-zinc-800 hover:bg-red-950 text-red-400"
            }`}
          >
            {confirmDeleteAll ? "Confirm delete all?" : "Delete all"}
          </button>

          <button
            type="button"
            aria-label="Exit selection"
            onClick={() => {
              setSelectionMode(false);
              setCheckedIds(new Set());
              setConfirmDeleteAll(false);
            }}
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <Toast toast={toast} />
    </div>
  );
}
