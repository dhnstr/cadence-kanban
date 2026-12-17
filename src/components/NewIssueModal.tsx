"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import type { CategoryItem, Issue, IssuePriority, IssueStatus, TeamId } from "@/types/kanban";
import { COLUMNS, MEMBERS, TEAMS } from "@/types/kanban";
import type { SessionUser } from "@/lib/auth";
import { PrioritySignal, StatusIcon } from "./PrioritySignal";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

interface NewIssueModalProps {
  defaultStatus?: IssueStatus;
  defaultTeam?: TeamId;
  currentUser: SessionUser;
  allIssues: Issue[];
  categories: CategoryItem[];
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    description: string;
    status: IssueStatus;
    priority: IssuePriority;
    tag: string;
    teamId: TeamId;
    assigneeId: string;
    blockedByKey: string | null;
    dueLabel: string;
  }) => Promise<void>;
}

export function NewIssueModal({
  defaultStatus = "backlog",
  defaultTeam = "core",
  currentUser,
  allIssues,
  categories,
  onClose,
  onCreate,
}: NewIssueModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<IssueStatus>(defaultStatus);
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [tag, setTag] = useState(categories[0]?.name ?? "General");
  const [teamId, setTeamId] = useState<TeamId>(defaultTeam);
  const [assigneeId, setAssigneeId] = useState(currentUser.id);
  const [blockedByKey, setBlockedByKey] = useState<string>("");
  const [dueLabel, setDueLabel] = useState("Dec 29");
  const [submitting, setSubmitting] = useState(false);

  const memberList = useMemo(() => {
    const exists = MEMBERS.some((m) => m.id === currentUser.id);
    return exists ? MEMBERS : [...MEMBERS, currentUser];
  }, [currentUser]);

  const statusOptions: SelectOption<IssueStatus>[] = useMemo(
    () => COLUMNS.map((c) => ({ value: c.id, label: c.label, icon: <StatusIcon status={c.id} /> })),
    []
  );

  const priorityOptions: SelectOption<IssuePriority>[] = useMemo(
    () => [
      { value: "urgent", label: "Urgent", icon: <PrioritySignal priority="urgent" /> },
      { value: "high", label: "High", icon: <PrioritySignal priority="high" /> },
      { value: "medium", label: "Medium", icon: <PrioritySignal priority="medium" /> },
      { value: "low", label: "Low", icon: <PrioritySignal priority="low" /> },
    ],
    []
  );

  const assigneeOptions: SelectOption<string>[] = useMemo(
    () =>
      memberList.map((m) => ({
        value: m.id,
        label: m.name,
        description: m.role,
        icon: (
          <span
            className="w-4 h-4 rounded-full text-[8px] font-bold text-white inline-flex items-center justify-center shrink-0"
            style={{ backgroundColor: m.color }}
          >
            {m.initials}
          </span>
        ),
      })),
    [memberList]
  );

  const teamOptions: SelectOption<TeamId>[] = useMemo(
    () => TEAMS.map((t) => ({ value: t.id, label: t.name, dotColor: t.color })),
    []
  );

  const categoryOptions: SelectOption<string>[] = useMemo(
    () =>
      categories.map((c) => ({
        value: c.name,
        label: c.name,
        dotColor: c.color,
      })),
    [categories]
  );
  const blockerOptions: SelectOption<string>[] = useMemo(
    () => [
      { value: "", label: "None" },
      ...allIssues.map((i) => ({
        value: i.key,
        label: i.key,
        description: i.title.slice(0, 36),
      })),
    ],
    [allIssues]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        tag: tag.trim() || "Core",
        teamId,
        assigneeId,
        blockedByKey: blockedByKey || null,
        dueLabel: dueLabel.trim() || "Dec 29",
      });
      onClose();
    } finally {
      setSubmitting(false);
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
        aria-label="Create new issue"
        className="animate-modal-enter w-full max-w-lg bg-white rounded-xl border border-zinc-300 shadow-2xl overflow-visible"
      >
        <div className="h-12 px-5 border-b border-zinc-200 flex items-center justify-between">
          <span className="text-sm font-bold text-zinc-900">New Issue</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded hover:bg-zinc-100 text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <input
            autoFocus
            required
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Issue title (e.g. Add webhook retry queue)"
            className="w-full text-sm font-semibold text-zinc-900 placeholder:text-zinc-400 px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description, scope, or acceptance criteria..."
            className="w-full text-[13px] text-zinc-700 placeholder:text-zinc-400 px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Status</span>
              <SearchableSelect
                searchable={false}
                value={status}
                options={statusOptions}
                onChange={setStatus}
                ariaLabel="New issue status"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Priority</span>
              <SearchableSelect
                searchable={false}
                value={priority}
                options={priorityOptions}
                onChange={setPriority}
                ariaLabel="New issue priority"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Assignee</span>
              <SearchableSelect
                value={assigneeId}
                options={assigneeOptions}
                onChange={setAssigneeId}
                searchPlaceholder="Find engineer..."
                ariaLabel="New issue assignee"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Workspace</span>
              <SearchableSelect
                searchable={false}
                value={teamId}
                options={teamOptions}
                onChange={setTeamId}
                ariaLabel="New task workspace"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Category</span>
              <SearchableSelect
                allowCustom
                value={tag}
                options={categoryOptions}
                onChange={setTag}
                searchPlaceholder="Pick or type category..."
                ariaLabel="New task category"
              />
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Due</span>
              <input
                type="text"
                value={dueLabel}
                onChange={(e) => setDueLabel(e.target.value)}
                className="h-8 border border-zinc-200 rounded-md px-2.5 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          <div className="flex flex-col gap-1 text-xs">
            <span className="text-zinc-500 font-medium">Blocked by (optional)</span>
            <SearchableSelect
              value={blockedByKey}
              options={blockerOptions}
              onChange={setBlockedByKey}
              searchPlaceholder="Search issue key..."
              ariaLabel="Blocked by issue"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md border border-zinc-200 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="px-4 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.98]"
            >
              {submitting ? "Creating..." : "Create issue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
