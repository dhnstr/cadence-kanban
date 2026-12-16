import type { IssuePriority, IssueStatus } from "@/types/kanban";

export function PrioritySignal({
  priority,
  showLabel = false,
}: {
  priority: IssuePriority;
  showLabel?: boolean;
}) {
  const level = priority === "urgent" ? 3 : priority === "high" ? 2 : priority === "medium" ? 2 : 1;
  const activeColor =
    priority === "urgent"
      ? "bg-red-600"
      : priority === "high"
        ? "bg-amber-600"
        : "bg-zinc-600";

  const label =
    priority === "urgent"
      ? "Urgent"
      : priority === "high"
        ? "High"
        : priority === "medium"
          ? "Medium"
          : "Low";

  return (
    <span className="inline-flex items-center gap-1.5" title={`Priority: ${label}`}>
      <span className="inline-flex items-end gap-[2px] h-2.5" aria-hidden="true">
        <span className={`w-[2.5px] h-1 rounded-[1px] ${level >= 1 ? activeColor : "bg-zinc-300"}`} />
        <span className={`w-[2.5px] h-[7px] rounded-[1px] ${level >= 2 ? activeColor : "bg-zinc-300"}`} />
        <span className={`w-[2.5px] h-2.5 rounded-[1px] ${level >= 3 ? activeColor : "bg-zinc-300"}`} />
      </span>
      {showLabel && <span className="text-xs font-medium text-zinc-700">{label}</span>}
    </span>
  );
}

export function StatusIcon({ status }: { status: IssueStatus }) {
  if (status === "backlog") {
    return (
      <span
        className="inline-block w-3 h-3 rounded-full border-[1.75px] border-zinc-400 shrink-0"
        aria-hidden="true"
      />
    );
  }
  if (status === "in_progress") {
    return (
      <span
        className="inline-flex items-center justify-center w-3 h-3 rounded-full border-[1.75px] border-blue-600 shrink-0"
        aria-hidden="true"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
      </span>
    );
  }
  if (status === "in_review") {
    return (
      <span
        className="inline-flex items-center justify-center w-3 h-3 rounded-full border-[1.75px] border-amber-600 shrink-0"
        aria-hidden="true"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-green-600 text-white shrink-0"
      aria-hidden="true"
    >
      <svg viewBox="0 0 12 12" className="w-2 h-2" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M2.5 6.2L5 8.7L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
