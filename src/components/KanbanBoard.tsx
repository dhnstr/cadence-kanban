"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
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
  checkedIds: Set<string>;
  selectionMode: boolean;
  onSelectIssue: (issue: Issue) => void;
  onToggleCheck: (id: string) => void;
  onReorderLocal: (nextIssues: Issue[]) => void;
  onCommitMove: (id: string, status: IssueStatus, position: number) => void;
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
  checkedIds,
  selectionActive,
  onSelectIssue,
  onToggleCheck,
  onQuickUpdate,
  onToggleSubtask,
  onAddIssue,
}: {
  id: IssueStatus;
  label: string;
  wipLimit: number | null;
  issues: Issue[];
  selectedIssueId: string | null;
  checkedIds: Set<string>;
  selectionActive: boolean;
  onSelectIssue: (issue: Issue) => void;
  onToggleCheck: (id: string) => void;
  onQuickUpdate: (id: string, patch: Partial<Issue>) => void;
  onToggleSubtask: (issueId: string, subtaskId: string, done: boolean) => void;
  onAddIssue: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const count = issues.length;
  const overWip = wipLimit !== null && count > wipLimit;

  return (
    <section
      ref={setNodeRef}
      aria-label={`${label} column`}
      className={`w-[288px] lg:w-auto rounded-xl p-2 transition-colors duration-150 ${
        isOver ? "bg-zinc-200/70" : "bg-[#f4f4f2]"
      }`}
    >
      {/* Column Header */}
      <div className="px-1.5 pt-1 pb-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StatusIcon status={id} />
          <h2 className="text-[12.5px] font-semibold text-zinc-900">{label}</h2>
        </div>
        <span
          className={`font-mono text-[11px] ${
            overWip ? "text-red-600 font-semibold" : "text-zinc-400"
          }`}
        >
          {count}
          {wipLimit ? `/${wipLimit}` : ""}
        </span>
      </div>

      {/* Cards */}
      <SortableContext
        items={issues.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2 min-h-[60px]">
          {issues.map((issue) => (
            <KanbanCard
              key={issue.id}
              issue={issue}
              isSelected={selectedIssueId === issue.id}
              isChecked={checkedIds.has(issue.id)}
              selectionActive={selectionActive}
              onSelect={onSelectIssue}
              onToggleCheck={onToggleCheck}
              onQuickUpdate={onQuickUpdate}
              onToggleSubtask={onToggleSubtask}
            />
          ))}
        </div>
      </SortableContext>

      <button
        type="button"
        onClick={onAddIssue}
        className="mt-2 w-full py-1.5 px-2 rounded-md text-left text-xs font-medium text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60 cursor-pointer transition-colors"
      >
        + New issue
      </button>
    </section>
  );
}

export function KanbanBoard({
  allIssues,
  filteredIssues,
  selectedIssueId,
  checkedIds,
  selectionMode,
  onSelectIssue,
  onToggleCheck,
  onReorderLocal,
  onCommitMove,
  onQuickUpdate,
  onToggleSubtask,
  onAddIssueInColumn,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeWidth, setActiveWidth] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Pointer-first collision so cards never jump to another column unless the pointer is inside it
  const collisionDetection: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return rectIntersection(args);
  };

  const activeIssue = activeId
    ? allIssues.find((i) => i.id === activeId) ?? null
    : null;

  const findContainer = (id: string): IssueStatus | null => {
    if (COLUMNS.some((c) => c.id === id)) return id as IssueStatus;
    const found = allIssues.find((i) => i.id === id);
    return found ? found.status : null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
    const rectWidth = event.active.rect.current.initial?.width;
    if (rectWidth) setActiveWidth(rectWidth);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);

    const activeContainer = findContainer(draggedId);
    const overContainer = findContainer(overId);

    if (!activeContainer || !overContainer || activeContainer === overContainer) {
      return;
    }

    const updated = allIssues.map((item) =>
      item.id === draggedId ? { ...item, status: overContainer } : item
    );
    onReorderLocal(updated);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setActiveWidth(null);
    if (!over) return;

    const draggedId = String(active.id);
    const overId = String(over.id);

    const activeContainer = findContainer(draggedId);
    const overContainer = findContainer(overId);
    if (!activeContainer || !overContainer) return;

    const colItems = allIssues.filter((i) => i.status === overContainer);
    const oldIndex = colItems.findIndex((i) => i.id === draggedId);
    const newIndex = colItems.findIndex((i) => i.id === overId);

    let finalPosition = oldIndex >= 0 ? oldIndex : colItems.length - 1;

    if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
      const reorderedCol = arrayMove(colItems, oldIndex, newIndex).map(
        (item, idx) => ({ ...item, position: idx })
      );
      const others = allIssues.filter((i) => i.status !== overContainer);
      onReorderLocal([...others, ...reorderedCol]);
      finalPosition = newIndex;
    }

    onCommitMove(draggedId, overContainer, Math.max(0, finalPosition));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="p-4 sm:p-6 flex gap-3 min-w-max lg:min-w-0 lg:grid lg:grid-cols-4 h-full items-start">
        {COLUMNS.map((col) => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            label={col.label}
            wipLimit={col.wipLimit}
            issues={filteredIssues.filter((i) => i.status === col.id)}
            selectedIssueId={selectedIssueId}
            checkedIds={checkedIds}
            selectionActive={selectionMode || checkedIds.size > 0}
            onSelectIssue={onSelectIssue}
            onToggleCheck={onToggleCheck}
            onQuickUpdate={onQuickUpdate}
            onToggleSubtask={onToggleSubtask}
            onAddIssue={() => onAddIssueInColumn(col.id)}
          />
        ))}
      </div>

      {mounted &&
        createPortal(
          <DragOverlay
            dropAnimation={{
              duration: 180,
              easing: "cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            {activeIssue ? (
              <div style={activeWidth ? { width: activeWidth } : undefined}>
                <KanbanCardContent
                  issue={activeIssue}
                  isSelected={selectedIssueId === activeIssue.id}
                  isOverlay
                />
              </div>
            ) : null}
          </DragOverlay>,
          document.body
        )}
    </DndContext>
  );
}
