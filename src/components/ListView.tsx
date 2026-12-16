"use client";

import type { Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { COLUMNS, MEMBERS } from "@/types/kanban";
import { PrioritySignal, StatusIcon } from "./PrioritySignal";

interface ListViewProps {
  issues: Issue[];
  onSelect: (issue: Issue) => void;
  onUpdate: (id: string, patch: Partial<Issue>) => Promise<void>;
}

export function ListView({ issues, onSelect, onUpdate }: ListViewProps) {
  return (
    <div className="p-6">
      <div className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <th className="py-2.5 px-4 w-24">Key</th>
              <th className="py-2.5 px-4">Title</th>
              <th className="py-2.5 px-4 w-36">Status</th>
              <th className="py-2.5 px-4 w-32">Priority</th>
              <th className="py-2.5 px-4 w-36">Assignee</th>
              <th className="py-2.5 px-4 w-24 text-right">Due</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-[13px]">
            {issues.map((issue) => {
              const member =
                MEMBERS.find((m) => m.id === issue.assigneeId) ?? MEMBERS[0];
              return (
                <tr
                  key={issue.id}
                  onClick={() => onSelect(issue)}
                  className="hover:bg-stone-50 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-zinc-500">
                    {issue.key}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <span className="font-semibold text-zinc-900">
                        {issue.title}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">
                        {issue.tag}
                      </span>
                      {issue.blockedByKey && (
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-red-50 text-red-700 font-semibold">
                          Blocked by {issue.blockedByKey}
                        </span>
                      )}
                      {issue.prNumber && (
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-green-50 text-green-700 font-semibold">
                          PR #{issue.prNumber}
                        </span>
                      )}
                    </div>
                  </td>
                  <td
                    className="py-3 px-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <StatusIcon status={issue.status} />
                      <select
                        aria-label={`Status for ${issue.key}`}
                        value={issue.status}
                        onChange={(e) =>
                          onUpdate(issue.id, {
                            status: e.target.value as IssueStatus,
                          })
                        }
                        className="bg-transparent text-xs font-medium text-zinc-800 focus:outline-none cursor-pointer"
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td
                    className="py-3 px-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <PrioritySignal priority={issue.priority} />
                      <select
                        aria-label={`Priority for ${issue.key}`}
                        value={issue.priority}
                        onChange={(e) =>
                          onUpdate(issue.id, {
                            priority: e.target.value as IssuePriority,
                          })
                        }
                        className="bg-transparent text-xs text-zinc-700 capitalize focus:outline-none cursor-pointer"
                      >
                        <option value="urgent">Urgent</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="inline-flex items-center gap-2">
                      <span
                        className="w-5 h-5 rounded-full text-[9px] font-bold text-white inline-flex items-center justify-center"
                        style={{ backgroundColor: member.color }}
                      >
                        {member.initials}
                      </span>
                      <span className="text-xs text-zinc-700">{member.name}</span>
                    </div>
                  </td>
                  <td
                    className={`py-3 px-4 text-right text-xs ${
                      issue.isDueToday
                        ? "text-red-600 font-semibold"
                        : "text-zinc-500"
                    }`}
                  >
                    {issue.dueLabel}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {issues.length === 0 && (
          <div className="py-12 text-center text-sm text-zinc-500">
            No issues match the current filter.
          </div>
        )}
      </div>
    </div>
  );
}
