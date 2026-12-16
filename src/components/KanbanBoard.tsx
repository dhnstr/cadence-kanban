"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { Issue, IssueStatus } from "@/types/kanban";
import { COLUMNS } from "@/types/kanban";
import { StatusIcon } from "./PrioritySignal";
import { KanbanCard, KanbanCardContent } from "./KanbanCard";

interface KanbanBoardProps {
  allIssues: Issue[];
  filteredIssues: Issue[];
  selectedIssueId: string | null;
  onSelectIssue: (issue: Issue) => void;
  onMoveIssue: (id: string, targetStatus: IssueStatus) => void;
  onQuickUpdate: (id: string, patch: Partial<Issue>) => void;
  onToggleSubtask: (issueId: string, subtaskId: string, done: boolean) => void;
  onAddIssueInColumn: (status: IssueStatus) => void;
}

function KanbanColumn({
  id,
  label,
  wipLimit,
  issues,
  selectedIssueId,
  onSelectIssue,
  onQuickUpdate,
  onToggleSubtask,
  onAddIssue,
}: {
  id: IssueStatus;
  label: string;
  wipLimit: number | null;
  issues: Issue[];
  selectedIssueId: string | null;
  onSelectIssue: (issue: Issue) => void;
  onQuickUpdate: (id: string, patch: Partial<Issue>) => void;
  onToggleSubtask: (issueId: string, subtaskId: string, done: boolean) => void;
  onAddIssue: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const count = issues.length;
  const ratio = wipLimit ? Math.min(1, count / wipLimit) : count ? 0.5 : 0;
  const overWip = wipLimit !== null && count > wipLimit;

  return (
    <section
      ref={setNodeRef}
      aria-label={`${label} column`}
      className={`w-[288px] lg:w-auto rounded-xl p-2.5 transition-colors duration-150 ${
        isOver
          ? "bg-blue-50/90 ring-2 ring-blue-500/40"
          : "bg-[#ededeb]"
      }`}
    >
      {/* Column Header + WIP bar */}
      <div className="px-1 pt-0.5 pb-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <StatusIcon status={id} />
            <h2 className="text-[13px] font-bold text-zinc-900">{label}</h2>
          </div>
          <span
            className={`font-mono text-[11.5px] font-semibold ${
              overWip ? "text-red-600" : "text-zinc-500"
            }`}
          >
            {count}
            {wipLimit ? ` / ${wipLimit}` : ""}
          </span>
        </div>
        <div className="mt-2 h-[2px] w-full rounded-full bg-zinc-300/70 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              overWip
                ? "bg-red-600"
                : id === "in_progress"
                  ? "bg-blue-600"
                  : id === "in_review"
                    ? "bg-amber-600"
                    : id === "done"
                      ? "bg-green-600"
                      : "bg-zinc-500"
            }`}
            style={{ width: `${Math.round(ratio * 100)}%` }}
          />
        </div>
      </div>

      {/* Cards */}
      <SortableContext
        items={issues.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2 min-h-[48px]">
          {issues.map((issue) => (
            <KanbanCard
              key={issue.id}
              issue={issue}
              isSelected={selectedIssueId === issue.id}
              onSelect={onSelectIssue}
              onQuickUpdate={onQuickUpdate}
              onToggleSubtask={onToggleSubtask}
            />
          ))}
        </div>
      </SortableContext>

      <button
        type="button"
        onClick={onAddIssue}
        className="mt-2 w-full py-1.5 px-2 rounded-md text-left text-xs font-semibold text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 cursor-pointer transition-colors"
      >
        + Add issue
      </button>
    </section>
  );
}

export function KanbanBoard({
  allIssues,
  filteredIssues,
  selectedIssueId,
  onSelectIssue,
  onMoveIssue,
  onQuickUpdate,
  onToggleSubtask,
  onAddIssueInColumn,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeIssue = activeId
    ? allIssues.find((i) => i.id === activeId) ?? null
    : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);

    const draggedIssue = allIssues.find((i) => i.id === draggedId);
    if (!draggedIssue) return;

    // Dropped onto a column directly OR onto another card in a column
    const isColumn = COLUMNS.some((c) => c.id === overId);
    const targetStatus: IssueStatus | undefined = isColumn
      ? (overId as IssueStatus)
      : allIssues.find((i) => i.id === overId)?.status;

    if (targetStatus && targetStatus !== draggedIssue.status) {
      onMoveIssue(draggedId, targetStatus);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="p-4 sm:p-6 flex gap-3.5 min-w-max lg:min-w-0 lg:grid lg:grid-cols-4 h-full items-start">
        {COLUMNS.map((col) => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            label={col.label}
            wipLimit={col.wipLimit}
            issues={filteredIssues.filter((i) => i.status === col.id)}
            selectedIssueId={selectedIssueId}
            onSelectIssue={onSelectIssue}
            onQuickUpdate={onQuickUpdate}
            onToggleSubtask={onToggleSubtask}
            onAddIssue={() => onAddIssueInColumn(col.id)}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }}>
        {activeIssue ? (
          <KanbanCardContent
            issue={activeIssue}
            isSelected={selectedIssueId === activeIssue.id}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
