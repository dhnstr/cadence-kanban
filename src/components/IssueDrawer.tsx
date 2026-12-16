"use client";

import { useState } from "react";
import { X, Trash2, Plus, Check, GitBranch, AlertTriangle } from "lucide-react";
import type { Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { COLUMNS, MEMBERS } from "@/types/kanban";
import { PrioritySignal, StatusIcon } from "./PrioritySignal";

interface IssueDrawerProps {
  issue: Issue;
  allIssues: Issue[];
  currentUserId: string;
  onClose: () => void;
  onUpdate: (id: string, patch: Partial<Issue>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleSubtask: (issueId: string, subtaskId: string, done: boolean) => Promise<void>;
  onAddSubtask: (issueId: string, title: string) => Promise<void>;
  onAddComment: (issueId: string, body: string) => Promise<void>;
}

export function IssueDrawer({
  issue,
  allIssues,
  currentUserId,
  onClose,
  onUpdate,
  onDelete,
  onToggleSubtask,
  onAddSubtask,
  onAddComment,
}: IssueDrawerProps) {
  const [title, setTitle] = useState(issue.title);
  const [description, setDescription] = useState(issue.description);
  const [newSubtask, setNewSubtask] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [copiedBranch, setCopiedBranch] = useState(false);

  const doneSubs = issue.subtasks.filter((s) => s.done).length;
  const totalSubs = issue.subtasks.length;
  const branchSlug = `feat/${issue.key.toLowerCase()}-${issue.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 28)}`;

  const handleCopyBranch = async () => {
    try {
      await navigator.clipboard.writeText(branchSlug);
      setCopiedBranch(true);
      setTimeout(() => setCopiedBranch(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-zinc-950/35"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        aria-label={`Issue ${issue.key}`}
        className="w-full max-w-[540px] h-full bg-white border-l border-zinc-200 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="h-14 px-6 border-b border-zinc-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-zinc-500">
              {issue.key}
            </span>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-100 text-xs font-semibold text-zinc-800">
              <StatusIcon status={issue.status} />
              <select
                aria-label="Issue status"
                value={issue.status}
                onChange={(e) =>
                  onUpdate(issue.id, { status: e.target.value as IssueStatus })
                }
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                {COLUMNS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyBranch}
              title="Copy Git branch name"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-200 text-xs font-mono text-zinc-600 hover:bg-zinc-50 cursor-pointer"
            >
              {copiedBranch ? (
                <>
                  <Check className="w-3.5 h-3.5 text-green-600" />
                  Copied
                </>
              ) : (
                <>
                  <GitBranch className="w-3.5 h-3.5" />
                  Branch
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onDelete(issue.id)}
              title="Delete issue"
              className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Title & Description */}
          <div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (title.trim() && title !== issue.title) {
                  onUpdate(issue.id, { title: title.trim() });
                }
              }}
              className="w-full text-lg font-bold text-zinc-900 bg-transparent border border-transparent focus:border-zinc-300 rounded px-1 -mx-1 py-0.5 focus:outline-none"
            />
            <textarea
              value={description}
              rows={3}
              placeholder="Add acceptance criteria, technical notes, or links..."
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => {
                if (description !== issue.description) {
                  onUpdate(issue.id, { description });
                }
              }}
              className="mt-2 w-full text-[13px] text-zinc-600 leading-relaxed bg-transparent border border-transparent focus:border-zinc-300 rounded px-1 -mx-1 py-1 focus:outline-none resize-none"
            />
          </div>

          {/* Metadata Box */}
          <div className="rounded-lg border border-zinc-200 bg-stone-50 p-4 grid grid-cols-2 gap-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Assignee</span>
              <select
                value={issue.assigneeId}
                onChange={(e) => onUpdate(issue.id, { assigneeId: e.target.value })}
                className="bg-white border border-zinc-200 rounded-md px-2.5 py-1.5 text-zinc-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {MEMBERS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Priority</span>
              <div className="flex items-center gap-2 bg-white border border-zinc-200 rounded-md px-2.5 py-1.5">
                <PrioritySignal priority={issue.priority} />
                <select
                  value={issue.priority}
                  onChange={(e) =>
                    onUpdate(issue.id, { priority: e.target.value as IssuePriority })
                  }
                  className="flex-1 bg-transparent text-zinc-900 font-medium focus:outline-none"
                >
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Blocked by</span>
              <div className="flex items-center gap-1.5 bg-white border border-zinc-200 rounded-md px-2.5 py-1.5">
                {issue.blockedByKey && (
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                )}
                <select
                  value={issue.blockedByKey ?? ""}
                  onChange={(e) =>
                    onUpdate(issue.id, {
                      blockedByKey: e.target.value || null,
                    })
                  }
                  className="flex-1 bg-transparent text-zinc-900 font-medium focus:outline-none"
                >
                  <option value="">None</option>
                  {allIssues
                    .filter((i) => i.id !== issue.id)
                    .map((i) => (
                      <option key={i.id} value={i.key}>
                        {i.key} — {i.title.slice(0, 24)}
                      </option>
                    ))}
                </select>
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Target Date</span>
              <input
                type="text"
                defaultValue={issue.dueLabel}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val && val !== issue.dueLabel) {
                    onUpdate(issue.id, { dueLabel: val });
                  }
                }}
                className="bg-white border border-zinc-200 rounded-md px-2.5 py-1.5 text-zinc-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          {/* Subtasks */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Subtasks {totalSubs > 0 ? `(${doneSubs}/${totalSubs})` : ""}
              </h4>
              {totalSubs > 0 && (
                <div className="w-28 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all duration-150"
                    style={{ width: `${Math.round((doneSubs / totalSubs) * 100)}%` }}
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              {issue.subtasks.map((sub) => (
                <label
                  key={sub.id}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={sub.done}
                    onChange={(e) => onToggleSubtask(issue.id, sub.id, e.target.checked)}
                    className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                  />
                  <span
                    className={`text-[13px] ${
                      sub.done ? "text-zinc-400 line-through" : "text-zinc-800"
                    }`}
                  >
                    {sub.title}
                  </span>
                </label>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newSubtask.trim()) return;
                const val = newSubtask.trim();
                setNewSubtask("");
                await onAddSubtask(issue.id, val);
              }}
              className="mt-2 flex gap-2"
            >
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add subtask..."
                className="flex-1 text-[13px] px-3 py-1.5 rounded-md border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>
          </div>

          {/* Activity / Comments */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
              Activity ({issue.comments.length})
            </h4>

            <div className="space-y-2.5">
              {issue.comments.length === 0 && (
                <p className="text-xs text-zinc-400">No comments yet.</p>
              )}
              {issue.comments.map((cmt) => {
                const author =
                  MEMBERS.find((m) => m.id === cmt.authorId) ?? MEMBERS[0];
                return (
                  <div
                    key={cmt.id}
                    className="rounded-lg border border-zinc-200 bg-stone-50 p-3 flex gap-2.5"
                  >
                    <span
                      className="w-6 h-6 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: author.color }}
                    >
                      {author.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-zinc-900">
                          {author.name}
                        </span>
                        <span className="text-zinc-400">
                          {new Date(cmt.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-zinc-700 leading-relaxed">
                        {cmt.body}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!commentBody.trim()) return;
                const val = commentBody.trim();
                setCommentBody("");
                await onAddComment(issue.id, val);
              }}
              className="mt-3 space-y-2"
            >
              <textarea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={`Comment as ${MEMBERS.find((m) => m.id === currentUserId)?.name ?? "Dhanu"}...`}
                className="w-full text-[13px] px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                >
                  Save comment
                </button>
              </div>
            </form>
          </div>
        </div>
      </aside>
    </div>
  );
}
