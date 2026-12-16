"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { StatusIcon } from "./PrioritySignal";

interface CommandPaletteProps {
  issues: Issue[];
  selectedIssue: Issue | null;
  onClose: () => void;
  onSelectIssue: (issue: Issue) => void;
  onOpenNewIssue: () => void;
  onUpdateIssue: (id: string, patch: Partial<Issue>) => Promise<void>;
}

interface ActionItem {
  id: string;
  label: string;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({
  issues,
  selectedIssue,
  onClose,
  onSelectIssue,
  onOpenNewIssue,
  onUpdateIssue,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const matchingIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return issues.slice(0, 5);
    return issues
      .filter(
        (i) =>
          i.key.toLowerCase().includes(q) ||
          i.title.toLowerCase().includes(q) ||
          i.tag.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [issues, query]);

  const target = selectedIssue ?? matchingIssues[0] ?? null;

  const actions: ActionItem[] = useMemo(() => {
    const list: ActionItem[] = [
      {
        id: "new-issue",
        label: "Create new issue",
        shortcut: "C",
        run: () => {
          onClose();
          onOpenNewIssue();
        },
      },
    ];

    if (target) {
      const nextStatusMap: Record<IssueStatus, { status: IssueStatus; label: string }> = {
        backlog: { status: "in_progress", label: "Move to In Progress" },
        in_progress: { status: "in_review", label: "Move to In Review" },
        in_review: { status: "done", label: "Mark as Done" },
        done: { status: "backlog", label: "Reopen to Backlog" },
      };
      const nextSt = nextStatusMap[target.status];
      list.push({
        id: "cycle-status",
        label: `${target.key}: ${nextSt.label}`,
        shortcut: "S",
        run: () => {
          onUpdateIssue(target.id, { status: nextSt.status });
          onClose();
        },
      });

      const nextPrioMap: Record<IssuePriority, IssuePriority> = {
        low: "medium",
        medium: "high",
        high: "urgent",
        urgent: "low",
      };
      const np = nextPrioMap[target.priority];
      list.push({
        id: "cycle-prio",
        label: `${target.key}: Set priority to ${np}`,
        shortcut: "P",
        run: () => {
          onUpdateIssue(target.id, { priority: np });
          onClose();
        },
      });

      list.push({
        id: "copy-branch",
        label: `${target.key}: Copy Git branch name`,
        shortcut: "B",
        run: () => {
          const slug = `feat/${target.key.toLowerCase()}-${target.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .slice(0, 24)}`;
          navigator.clipboard?.writeText(slug).catch(() => {});
          onClose();
        },
      });
    }

    return list;
  }, [target, onClose, onOpenNewIssue, onUpdateIssue]);

  const totalItems = actions.length + matchingIssues.length;

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (totalItems ? (prev + 1) % totalItems : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          totalItems ? (prev - 1 + totalItems) % totalItems : 0
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (activeIndex < actions.length) {
          actions[activeIndex]?.run();
        } else {
          const iss = matchingIssues[activeIndex - actions.length];
          if (iss) {
            onSelectIssue(iss);
            onClose();
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, actions, matchingIssues, totalItems, onClose, onSelectIssue]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4 bg-zinc-950/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Command palette"
        className="w-full max-w-[620px] bg-white rounded-xl border border-zinc-300 shadow-2xl overflow-hidden"
      >
        {/* Search Input */}
        <div className="h-14 px-4 border-b border-zinc-200 flex items-center gap-3">
          <Search className="w-4 h-4 text-blue-600 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search issues (e.g. CAD-142) or run an action..."
            className="flex-1 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
          />
          <kbd className="px-2 py-0.5 rounded bg-zinc-100 border border-zinc-200 font-mono text-[10px] text-zinc-500">
            ESC
          </kbd>
        </div>

        {/* Actions + Results */}
        <div className="max-h-[380px] overflow-y-auto p-2 space-y-3">
          <div>
            <div className="px-2.5 py-1 text-[11px] font-semibold text-zinc-500">
              Quick actions
            </div>
            {actions.map((act, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={act.run}
                  className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-left text-[13px] cursor-pointer ${
                    active
                      ? "bg-blue-50 text-blue-700 font-semibold"
                      : "text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  <span>{act.label}</span>
                  {act.shortcut && (
                    <kbd className="px-1.5 py-0.5 rounded bg-white border border-zinc-200 font-mono text-[10.5px] text-zinc-600">
                      {act.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })}
          </div>

          <div>
            <div className="px-2.5 py-1 text-[11px] font-semibold text-zinc-500">
              Issues
            </div>
            {matchingIssues.map((iss, idx) => {
              const globalIdx = actions.length + idx;
              const active = globalIdx === activeIndex;
              return (
                <button
                  key={iss.id}
                  type="button"
                  onClick={() => {
                    onSelectIssue(iss);
                    onClose();
                  }}
                  className={`w-full px-3 py-2 rounded-lg flex items-center gap-3 text-left text-[13px] cursor-pointer ${
                    active ? "bg-blue-50 text-blue-700" : "hover:bg-zinc-50"
                  }`}
                >
                  <StatusIcon status={iss.status} />
                  <span className="font-mono text-xs font-semibold text-zinc-500 shrink-0">
                    {iss.key}
                  </span>
                  <span className="truncate flex-1 font-medium text-zinc-900">
                    {iss.title}
                  </span>
                  <span className="text-[11px] text-zinc-400 shrink-0">
                    {iss.tag}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-stone-50 border-t border-zinc-200 flex items-center gap-5 font-mono text-[11px] text-zinc-500">
          <span>↑↓ navigate</span>
          <span>↵ select</span>
          <span>ESC close</span>
        </div>
      </div>
    </div>
  );
}
