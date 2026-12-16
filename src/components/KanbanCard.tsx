"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Issue } from "@/types/kanban";
import { MEMBERS } from "@/types/kanban";
import { PrioritySignal } from "./PrioritySignal";

interface KanbanCardProps {
  issue: Issue;
  isSelected: boolean;
  onSelect: (issue: Issue) => void;
  isOverlay?: boolean;
}

export function KanbanCardContent({
  issue,
  isSelected,
  isOverlay = false,
}: {
  issue: Issue;
  isSelected: boolean;
  isOverlay?: boolean;
}) {
  const assignee = MEMBERS.find((m) => m.id === issue.assigneeId) ?? MEMBERS[0];
  const doneSubs = issue.subtasks.filter((s) => s.done).length;
  const totalSubs = issue.subtasks.length;
  const isDone = issue.status === "done";

  return (
    <div
      className={`group relative w-full text-left bg-white rounded-lg p-3.5 select-none transition-[border-color,box-shadow] duration-150 ${
        isOverlay
          ? "border-[1.5px] border-blue-600 shadow-2xl rotate-[1.2deg] scale-[1.02] cursor-grabbing"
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

      {/* Top row */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
          <PrioritySignal priority={issue.priority} />
          <span className="font-mono text-[11px] font-semibold text-zinc-500">
            {issue.key}
          </span>
        </div>
        <span className="text-[11px] text-zinc-500">{issue.tag}</span>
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

      {/* Subtask mini progress bar */}
      {totalSubs > 0 && (
        <div className="mt-2.5 flex items-center gap-2">
          <div className="w-12 h-1 rounded-full bg-zinc-200 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full transition-all duration-200"
              style={{ width: `${Math.round((doneSubs / totalSubs) * 100)}%` }}
            />
          </div>
          <span className="font-mono text-[10.5px] text-zinc-500">
            {doneSubs}/{totalSubs}
          </span>
        </div>
      )}

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full text-[8.5px] font-bold text-white"
            style={{ backgroundColor: assignee.color }}
            title={assignee.name}
          >
            {assignee.initials}
          </span>
          {issue.comments.length > 0 && (
            <span className="text-[11px] text-zinc-400">
              {issue.comments.length}c
            </span>
          )}
        </div>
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

export function KanbanCard({ issue, isSelected, onSelect }: KanbanCardProps) {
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
      <KanbanCardContent issue={issue} isSelected={isSelected} />
    </div>
  );
}
