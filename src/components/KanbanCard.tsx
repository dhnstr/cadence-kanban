"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowRight, ChevronDown } from "lucide-react";
import type { Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { MEMBERS } from "@/types/kanban";
import { PrioritySignal } from "./PrioritySignal";

interface KanbanCardProps {
  issue: Issue;
  isSelected: boolean;
  onSelect: (issue: Issue) => void;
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
  isOverlay = false,
  onQuickUpdate,
  onToggleSubtask,
}: {
  issue: Issue;
  isSelected: boolean;
  isOverlay?: boolean;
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
      className={`group relative w-full text-left bg-white rounded-lg p-3.5 select-none transition-[border-color,box-shadow] duration-150 ${
        isOverlay
          ? "border-[1.5px] border-blue-600 shadow-2xl rotate-[1.2deg] cursor-grabbing"
          : isSelected
            ? "border-[1.5px] border-blue-600 shadow-sm cursor-pointer"
            : "border border-zinc-200/90 hover:border-zinc-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)] cursor-grab active:cursor-grabbing"
      }`}
    >
      {issue.blockedByKey && (
        <span
          className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-lg bg-red-600"
          aria-hidden="true"
        />
      )}

      {/* Top row: clickable priority signal + key + quick advance */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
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
          <span className="font-mono text-[11px] font-semibold text-zinc-500">
            {issue.key}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-zinc-500">{issue.tag}</span>
          {!isOverlay && nextStatus && onQuickUpdate && (
            <button
              type="button"
              title="Move to next column"
              onPointerDown={stopDrag}
              onClick={(e) => {
                e.stopPropagation();
                onQuickUpdate(issue.id, { status: nextStatus });
              }}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded bg-zinc-100 hover:bg-blue-50 text-zinc-600 hover:text-blue-600 transition-all cursor-pointer"
            >
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Title */}
      <h3
        className={`text-[13px] font-semibold leading-snug ${
          isDone ? "text-zinc-500 line-through decoration-zinc-300" : "text-zinc-900"
        }`}
      >
        {issue.title}
      </h3>

      {/* Contextual Strip */}
      {issue.blockedByKey && (
        <div className="mt-2.5 px-2 py-1 rounded bg-red-50 text-red-700 text-[11px] font-semibold flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
          Blocked by {issue.blockedByKey}
        </div>
      )}

      {!issue.blockedByKey && issue.prNumber && (
        <div
          className={`mt-2.5 px-2 py-1 rounded text-[11px] font-mono font-semibold flex items-center gap-1.5 ${
            issue.prState === "running"
              ? "bg-amber-50 text-amber-700"
              : "bg-green-50 text-green-700"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              issue.prState === "running" ? "bg-amber-600" : "bg-green-600"
            }`}
          />
          PR #{issue.prNumber} ·{" "}
          {issue.prState === "passing"
            ? "Passing"
            : issue.prState === "approved"
              ? "Approved"
              : "Checks running"}
        </div>
      )}

      {/* Interactive Subtask Toggle & Inline Checklist */}
      {totalSubs > 0 && (
        <div className="mt-2.5">
          <button
            type="button"
            onPointerDown={stopDrag}
            onClick={(e) => {
              e.stopPropagation();
              setShowSubtasks((v) => !v);
            }}
            className="flex items-center gap-2 w-full text-left group/sub cursor-pointer"
          >
            <div className="w-12 h-1 rounded-full bg-zinc-200 overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-200"
                style={{ width: `${Math.round((doneSubs / totalSubs) * 100)}%` }}
              />
            </div>
            <span className="font-mono text-[10.5px] text-zinc-500 group-hover/sub:text-zinc-800">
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
                    className="mt-0.5 w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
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

      {/* Footer: Inline Assignee Switcher + Due */}
      <div className="mt-3 flex items-center justify-between relative">
        <div className="flex items-center gap-2">
          <button
            type="button"
            title={`Assigned to ${assignee.name} — click to reassign`}
            onPointerDown={stopDrag}
            onClick={(e) => {
              e.stopPropagation();
              setShowAssignMenu((v) => !v);
            }}
            className="inline-flex items-center justify-center w-[20px] h-[20px] rounded-full text-[8.5px] font-bold text-white cursor-pointer hover:ring-2 hover:ring-blue-500/40 transition-shadow"
            style={{ backgroundColor: assignee.color }}
          >
            {assignee.initials}
          </button>
          {issue.comments.length > 0 && (
            <span className="text-[11px] text-zinc-400">
              {issue.comments.length}c
            </span>
          )}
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
                    ? "bg-blue-50 text-blue-700 font-semibold"
                    : "text-zinc-700 hover:bg-stone-50"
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
              ? "text-red-600 font-semibold"
              : issue.dueLabel === "Merged"
                ? "text-green-600 font-semibold"
                : "text-zinc-500"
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
  onSelect,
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
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(issue)}
      className={`rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        isDragging ? "opacity-35" : ""
      }`}
    >
      <KanbanCardContent
        issue={issue}
        isSelected={isSelected}
        onQuickUpdate={onQuickUpdate}
        onToggleSubtask={onToggleSubtask}
      />
    </div>
  );
}
