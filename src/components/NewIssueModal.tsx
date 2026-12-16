"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { Issue, IssuePriority, IssueStatus, TeamId } from "@/types/kanban";
import { COLUMNS, MEMBERS, TEAMS } from "@/types/kanban";

interface NewIssueModalProps {
  defaultStatus?: IssueStatus;
  defaultTeam?: TeamId;
  allIssues: Issue[];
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
  allIssues,
  onClose,
  onCreate,
}: NewIssueModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<IssueStatus>(defaultStatus);
  const [priority, setPriority] = useState<IssuePriority>("medium");
  const [tag, setTag] = useState("Core");
  const [teamId, setTeamId] = useState<TeamId>(defaultTeam);
  const [assigneeId, setAssigneeId] = useState("dhanu");
  const [blockedByKey, setBlockedByKey] = useState<string>("");
  const [dueLabel, setDueLabel] = useState("Dec 29");
  const [submitting, setSubmitting] = useState(false);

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Create new issue"
        className="w-full max-w-lg bg-white rounded-xl border border-zinc-300 shadow-2xl overflow-hidden"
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
          <div>
            <input
              autoFocus
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Issue title (e.g. Add webhook retry queue)"
              className="w-full text-sm font-semibold text-zinc-900 placeholder:text-zinc-400 px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description, scope, or acceptance criteria..."
              className="w-full text-[13px] text-zinc-700 placeholder:text-zinc-400 px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as IssueStatus)}
                className="border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-900"
              >
                {COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as IssuePriority)}
                className="border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-900"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Assignee</span>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-900"
              >
                {MEMBERS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Team</span>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value as TeamId)}
                className="border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-900"
              >
                {TEAMS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Tag</span>
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-900"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Due</span>
              <input
                type="text"
                value={dueLabel}
                onChange={(e) => setDueLabel(e.target.value)}
                className="border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-900"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-zinc-500 font-medium">Blocked by (optional)</span>
            <select
              value={blockedByKey}
              onChange={(e) => setBlockedByKey(e.target.value)}
              className="border border-zinc-200 rounded-md px-2 py-1.5 bg-white text-zinc-900"
            >
              <option value="">None</option>
              {allIssues.map((i) => (
                <option key={i.id} value={i.key}>
                  {i.key} — {i.title}
                </option>
              ))}
            </select>
          </label>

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
              className="px-4 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Creating..." : "Create issue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
