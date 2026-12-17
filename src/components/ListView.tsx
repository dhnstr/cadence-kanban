"use client";

import { useMemo } from "react";
import type { Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { COLUMNS, MEMBERS } from "@/types/kanban";
import { PrioritySignal, StatusIcon } from "./PrioritySignal";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

interface ListViewProps {
  issues: Issue[];
  checkedIds: Set<string>;
  onSelect: (issue: Issue) => void;
  onToggleCheck: (id: string) => void;
  onToggleAll: () => void;
  onUpdate: (id: string, patch: Partial<Issue>) => Promise<void>;
}

export function ListView({
  issues,
  checkedIds,
  onSelect,
  onToggleCheck,
  onToggleAll,
  onUpdate,
}: ListViewProps) {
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

  return (
    <div className="p-6">
      <div className="bg-white rounded-xl border border-zinc-200 overflow-visible">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <th className="py-2.5 pl-4 pr-2 w-10">
                <input
                  type="checkbox"
                  aria-label="Select all issues"
                  checked={issues.length > 0 && issues.every((i) => checkedIds.has(i.id))}
                  onChange={onToggleAll}
                  className="w-3.5 h-3.5 rounded accent-zinc-900 cursor-pointer"
                />
              </th>
              <th className="py-2.5 px-3 w-24">Key</th>
              <th className="py-2.5 px-4">Title</th>
              <th className="py-2.5 px-4 w-40">Status</th>
              <th className="py-2.5 px-4 w-36">Priority</th>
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
                  <td
                    className="py-3 pl-4 pr-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Select ${issue.key}`}
                      checked={checkedIds.has(issue.id)}
                      onChange={() => onToggleCheck(issue.id)}
                      className="w-3.5 h-3.5 rounded accent-zinc-900 cursor-pointer"
                    />
                  </td>
                  <td className="py-3 px-3 font-mono text-xs font-semibold text-zinc-500">
                    {issue.key}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 flex-wrap">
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
                    className="py-2 px-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <SearchableSelect
                      compact
                      searchable={false}
                      value={issue.status}
                      options={statusOptions}
                      onChange={(val) => onUpdate(issue.id, { status: val })}
                      ariaLabel={`Status for ${issue.key}`}
                    />
                  </td>
                  <td
                    className="py-2 px-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <SearchableSelect
                      compact
                      searchable={false}
                      value={issue.priority}
                      options={priorityOptions}
                      onChange={(val) => onUpdate(issue.id, { priority: val })}
                      ariaLabel={`Priority for ${issue.key}`}
                    />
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
