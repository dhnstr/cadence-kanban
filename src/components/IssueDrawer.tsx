"use client";

import { useMemo, useState } from "react";
import { X, Trash2, Plus, Check, GitBranch } from "lucide-react";
import type { CategoryItem, Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { COLUMNS, MEMBERS } from "@/types/kanban";
import type { SessionUser } from "@/lib/auth";
import { PrioritySignal, StatusIcon } from "./PrioritySignal";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

interface IssueDrawerProps {
  issue: Issue;
  allIssues: Issue[];
  categories: CategoryItem[];
  currentUser: SessionUser;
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
  categories,
  currentUser,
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

  const memberList = useMemo(() => {
    const exists = MEMBERS.some((m) => m.id === currentUser.id);
    return exists ? MEMBERS : [...MEMBERS, currentUser];
  }, [currentUser]);

  const statusOptions: SelectOption<IssueStatus>[] = useMemo(
    () =>
      COLUMNS.map((c) => ({
        value: c.id,
        label: c.label,
        icon: <StatusIcon status={c.id} />,
      })),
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

  const priorityOptions: SelectOption<IssuePriority>[] = useMemo(
    () => [
      { value: "urgent", label: "Urgent", icon: <PrioritySignal priority="urgent" /> },
      { value: "high", label: "High", icon: <PrioritySignal priority="high" /> },
      { value: "medium", label: "Medium", icon: <PrioritySignal priority="medium" /> },
      { value: "low", label: "Low", icon: <PrioritySignal priority="low" /> },
    ],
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
      ...allIssues
        .filter((i) => i.id !== issue.id)
        .map((i) => ({
          value: i.key,
          label: i.key,
          description: i.title.slice(0, 32),
        })),
    ],
    [allIssues, issue.id]
  );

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
      className="pointer-events-none fixed inset-y-0 right-0 z-40 flex justify-end w-full sm:w-auto"
    >
      <aside
        aria-label={`Issue ${issue.key}`}
        className="pointer-events-auto animate-drawer-enter w-full sm:w-[460px] h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="h-14 px-6 border-b border-zinc-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-zinc-500">
              {issue.key}
            </span>
            <div className="w-36">
              <SearchableSelect
                compact
                searchable={false}
                value={issue.status}
                options={statusOptions}
                onChange={(val) => onUpdate(issue.id, { status: val })}
                ariaLabel="Issue status"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyBranch}
              title="Copy Git branch name"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-zinc-200 text-xs font-mono text-zinc-600 hover:bg-zinc-50 cursor-pointer transition-transform active:scale-[0.98]"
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
              className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 cursor-pointer transition-colors"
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
            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Assignee</span>
              <SearchableSelect
                value={issue.assigneeId}
                options={assigneeOptions}
                onChange={(val) => onUpdate(issue.id, { assigneeId: val })}
                searchPlaceholder="Find engineer..."
                ariaLabel="Issue assignee"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Priority</span>
              <SearchableSelect
                searchable={false}
                value={issue.priority}
                options={priorityOptions}
                onChange={(val) => onUpdate(issue.id, { priority: val })}
                ariaLabel="Issue priority"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Category</span>
              <SearchableSelect
                allowCustom
                value={issue.tag}
                options={categoryOptions}
                onChange={(val) => onUpdate(issue.id, { tag: val })}
                searchPlaceholder="Pick or type category..."
                ariaLabel="Task category"
              />
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-zinc-500 font-medium">Blocked by</span>
              <SearchableSelect
                value={issue.blockedByKey ?? ""}
                options={blockerOptions}
                onChange={(val) =>
                  onUpdate(issue.id, { blockedByKey: val || null })
                }
                searchPlaceholder="Search issue key..."
                ariaLabel="Blocked by issue"
              />
            </div>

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
                className="h-8 bg-white border border-zinc-200 rounded-md px-2.5 text-zinc-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                    className="h-full bg-blue-600 rounded-full transition-all duration-200"
                    style={{ width: `${Math.round((doneSubs / totalSubs) * 100)}%` }}
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              {issue.subtasks.map((sub) => (
                <label
                  key={sub.id}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 cursor-pointer transition-colors"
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
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer transition-transform active:scale-[0.98]"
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
                  memberList.find((m) => m.id === cmt.authorId) ??
                  (cmt.authorId === currentUser.id ? currentUser : MEMBERS[0]);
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
                placeholder={`Comment as ${currentUser.name}...`}
                className="w-full text-[13px] px-3 py-2 rounded-lg border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer transition-transform active:scale-[0.98]"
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
