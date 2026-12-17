"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowRight, Check, ChevronDown, GitPullRequest } from "lucide-react";
import type { Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { MEMBERS } from "@/types/kanban";
import { PrioritySignal } from "./PrioritySignal";

interface KanbanCardProps {
  issue: Issue;
  isSelected: boolean;
  isChecked?: boolean;
  selectionActive?: boolean;
  onSelect: (issue: Issue) => void;
  onToggleCheck?: (id: string) => void;
  onQuickUpdate?: (id: string, patch: Partial<Issue>) => void;
  onToggleSubtask?: (issueId: string, subtaskId: string, done: boolean) => void;
}

const NEXT_STATUS: Record<IssueStatus, IssueStatus | null> = {
  backlog: "in_progress",
  in_progress: "in_review",
  in_review: "done",
  done: null,
};

const PRIO_ORDER: IssuePriority[] = ["low", "medium", "high", "urgent"];

export function KanbanCardContent({
  issue,
  isSelected,
  isChecked = false,
  selectionActive = false,
  isOverlay = false,
  onToggleCheck,
  onQuickUpdate,
  onToggleSubtask,
}: {
  issue: Issue;
  isSelected: boolean;
  isChecked?: boolean;
  selectionActive?: boolean;
  isOverlay?: boolean;
  onToggleCheck?: (id: string) => void;
  onQuickUpdate?: (id: string, patch: Partial<Issue>) => void;
  onToggleSubtask?: (issueId: string, subtaskId: string, done: boolean) => void;
}) {
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [showAssignMenu, setShowAssignMenu] = useState(false);

  const assignee = MEMBERS.find((m) => m.id === issue.assigneeId) ?? MEMBERS[0];
  const doneSubs = issue.subtasks.filter((s) => s.done).length;
  const totalSubs = issue.subtasks.length;
  const isDone = issue.status === "done";
  const nextStatus = NEXT_STATUS[issue.status];

  const stopDrag = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      className={`group relative w-full text-left bg-white rounded-lg p-3 select-none transition-[border-color,box-shadow,background-color] duration-150 ${
        isOverlay
          ? "border border-zinc-300 shadow-[0_18px_36px_-10px_rgba(24,24,27,0.22)] scale-[1.015] cursor-grabbing"
          : isChecked
            ? "border border-zinc-900 bg-zinc-50/70 ring-2 ring-zinc-900/10 cursor-pointer"
            : isSelected
              ? "border border-zinc-900 shadow-[0_1px_3px_rgba(0,0,0,0.06)] cursor-pointer"
              : "border border-[#e6e6e3] hover:border-zinc-300 shadow-[0_1px_1px_rgba(0,0,0,0.02)] cursor-grab active:cursor-grabbing"
      }`}
    >
      {/* Top line: checkbox + priority + key + tag/quick-move */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
          {!isOverlay && onToggleCheck && (
            <input
              type="checkbox"
              aria-label={`Select ${issue.key}`}
              checked={isChecked}
              onPointerDown={stopDrag}
              onClick={(e) => e.stopPropagation()}
              onChange={() => onToggleCheck(issue.id)}
              className={`w-3.5 h-3.5 rounded accent-zinc-900 cursor-pointer transition-opacity ${
                isChecked || selectionActive
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100 focus:opacity-100"
              }`}
            />
          )}
          <button
            type="button"
            title="Click to cycle priority"
            onPointerDown={stopDrag}
            onClick={(e) => {
              e.stopPropagation();
              if (!onQuickUpdate) return;
              const next =
                PRIO_ORDER[(PRIO_ORDER.indexOf(issue.priority) + 1) % PRIO_ORDER.length];
              onQuickUpdate(issue.id, { priority: next });
            }}
            className="p-1 -m-1 rounded hover:bg-zinc-100 cursor-pointer transition-colors"
          >
            <PrioritySignal priority={issue.priority} />
          </button>
          <span className="font-mono text-[11px] font-medium text-zinc-400">
            {issue.key}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {issue.prNumber && (
            <span
              className={`inline-flex items-center gap-1 font-mono text-[10.5px] font-medium ${
                issue.prState === "running" ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              <GitPullRequest className="w-3 h-3" />#{issue.prNumber}
            </span>
          )}
          {!isOverlay && !isDone && onQuickUpdate && (
            <button
              type="button"
              title="Mark as Done"
              onPointerDown={stopDrag}
              onClick={(e) => {
                e.stopPropagation();
                onQuickUpdate(issue.id, { status: "done" });
              }}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded hover:bg-emerald-50 text-zinc-400 hover:text-emerald-700 transition-all cursor-pointer"
            >
              <Check className="w-3 h-3" />
            </button>
          )}
          {!isOverlay && nextStatus && onQuickUpdate && (
            <button
              type="button"
              title="Move to next column"
              onPointerDown={stopDrag}
              onClick={(e) => {
                e.stopPropagation();
                onQuickUpdate(issue.id, { status: nextStatus });
              }}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-900 transition-all cursor-pointer"
            >
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Title */}
      <h3
        className={`text-[13px] font-medium leading-[1.4] ${
          isDone ? "text-zinc-400 line-through decoration-zinc-300" : "text-zinc-900"
        }`}
      >
        {issue.title}
      </h3>

      {/* Blocked dependency (subtle inline indicator, not a loud banner) */}
      {issue.blockedByKey && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-red-600">
          <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
          Blocked by {issue.blockedByKey}
        </div>
      )}

      {/* Inline Subtasks */}
      {totalSubs > 0 && (
        <div className="mt-2.5">
          <button
            type="button"
            onPointerDown={stopDrag}
            onClick={(e) => {
              e.stopPropagation();
              setShowSubtasks((v) => !v);
            }}
            className="flex items-center gap-2 text-left group/sub cursor-pointer"
          >
            <div className="w-10 h-1 rounded-full bg-zinc-200 overflow-hidden">
              <div
                className="h-full bg-zinc-800 rounded-full transition-all duration-200"
                style={{ width: `${Math.round((doneSubs / totalSubs) * 100)}%` }}
              />
            </div>
            <span className="font-mono text-[10.5px] text-zinc-400 group-hover/sub:text-zinc-700">
              {doneSubs}/{totalSubs}
            </span>
            <ChevronDown
              className={`w-3 h-3 text-zinc-400 transition-transform duration-150 ${
                showSubtasks ? "rotate-180" : ""
              }`}
            />
          </button>

          {showSubtasks && !isOverlay && (
            <div
              onPointerDown={stopDrag}
              onClick={(e) => e.stopPropagation()}
              className="animate-popover-enter mt-2 pt-2 border-t border-zinc-100 space-y-1.5"
            >
              {issue.subtasks.map((sub) => (
                <label
                  key={sub.id}
                  className="flex items-start gap-2 text-[11.5px] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={sub.done}
                    onChange={(e) =>
                      onToggleSubtask?.(issue.id, sub.id, e.target.checked)
                    }
                    className="mt-0.5 w-3.5 h-3.5 rounded accent-zinc-900 cursor-pointer"
                  />
                  <span
                    className={
                      sub.done ? "text-zinc-400 line-through" : "text-zinc-700"
                    }
                  >
                    {sub.title}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="mt-2.5 pt-2 border-t border-zinc-100/80 flex items-center justify-between relative">
        <div className="flex items-center gap-2">
          <button
            type="button"
            title={`Assigned to ${assignee.name} — click to reassign`}
            onPointerDown={stopDrag}
            onClick={(e) => {
              e.stopPropagation();
              setShowAssignMenu((v) => !v);
            }}
            className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full text-[8px] font-bold text-white cursor-pointer hover:ring-2 hover:ring-zinc-400/50 transition-shadow"
            style={{ backgroundColor: assignee.color }}
          >
            {assignee.initials}
          </button>
          <span className="text-[11px] text-zinc-400">{issue.tag}</span>
        </div>

        {showAssignMenu && !isOverlay && (
          <div
            onPointerDown={stopDrag}
            onClick={(e) => e.stopPropagation()}
            className="animate-popover-enter absolute left-0 bottom-7 z-30 w-36 rounded-lg border border-zinc-200 bg-white shadow-lg p-1"
          >
            {MEMBERS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onQuickUpdate?.(issue.id, { assigneeId: m.id });
                  setShowAssignMenu(false);
                }}
                className={`w-full px-2 py-1 rounded text-left text-xs flex items-center gap-2 cursor-pointer ${
                  m.id === issue.assigneeId
                    ? "bg-zinc-100 text-zinc-900 font-semibold"
                    : "text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full text-[8px] font-bold text-white inline-flex items-center justify-center"
                  style={{ backgroundColor: m.color }}
                >
                  {m.initials}
                </span>
                {m.name}
              </button>
            ))}
          </div>
        )}

        <span
          className={`text-[11px] ${
            issue.isDueToday
              ? "text-red-600 font-medium"
              : issue.dueLabel === "Merged"
                ? "text-emerald-700 font-medium"
                : "text-zinc-400"
          }`}
        >
          {issue.dueLabel}
        </span>
      </div>
    </div>
  );
}

export function KanbanCard({
  issue,
  isSelected,
  isChecked = false,
  selectionActive = false,
  onSelect,
  onToggleCheck,
  onQuickUpdate,
  onToggleSubtask,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: issue.id,
    data: { type: "issue", issue },
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  if (isDragging) {
    return (
      <div
        ref={setNodeRef}
        style={style}
        className="rounded-lg border border-dashed border-zinc-300 bg-zinc-200/40 opacity-60"
      >
        <div className="opacity-0 pointer-events-none">
          <KanbanCardContent issue={issue} isSelected={false} />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(issue)}
      className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
    >
      <KanbanCardContent
        issue={issue}
        isSelected={isSelected}
        isChecked={isChecked}
        selectionActive={selectionActive}
        onToggleCheck={onToggleCheck}
        onQuickUpdate={onQuickUpdate}
        onToggleSubtask={onToggleSubtask}
      />
    </div>
  );
}
