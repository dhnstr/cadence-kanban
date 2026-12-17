"use client";

import type { Issue } from "@/types/kanban";
import { COLUMNS, MEMBERS } from "@/types/kanban";

export function CycleView({ issues }: { issues: Issue[] }) {
  const total = issues.length;
  const doneCount = issues.filter((i) => i.status === "done").length;
  const blockedCount = issues.filter((i) => Boolean(i.blockedByKey)).length;
  const prCount = issues.filter((i) => Boolean(i.prNumber)).length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  return (
    <div className="p-6 space-y-6 max-w-5xl">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-medium">Completion Rate</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-zinc-900">{pct}%</div>
          <div className="mt-2 h-1.5 rounded-full bg-zinc-100 overflow-hidden">
            <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-medium">Total Issues</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-zinc-900">{total}</div>
          <div className="mt-1 text-xs text-zinc-500">{doneCount} completed</div>
        </div>

        <div className="bg-white rounded-xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-medium">In Progress</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-blue-600">
            {issues.filter((i) => i.status === "in_progress").length}
          </div>
          <div className="mt-1 text-xs text-zinc-500">Currently active</div>
        </div>

        <div className="bg-white rounded-xl border border-zinc-200 p-4">
          <div className="text-xs text-zinc-500 font-medium">Blocked</div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-red-600">{blockedCount}</div>
          <div className="mt-1 text-xs text-zinc-500">Requires dependency</div>
        </div>
      </div>

      {/* Breakdown by Column & Assignee */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-zinc-200 p-5">
          <h3 className="text-sm font-bold text-zinc-900 mb-4">Status & WIP Health</h3>
          <div className="space-y-3">
            {COLUMNS.map((col) => {
              const count = issues.filter((i) => i.status === col.id).length;
              const ratio = total ? Math.round((count / total) * 100) : 0;
              const overWip = col.wipLimit !== null && count > col.wipLimit;
              return (
                <div key={col.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-zinc-800">{col.label}</span>
                    <span className={`font-mono ${overWip ? "text-red-600 font-bold" : "text-zinc-500"}`}>
                      {count}
                      {col.wipLimit ? ` / ${col.wipLimit} WIP` : ""}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${overWip ? "bg-red-600" : "bg-zinc-900"}`}
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-zinc-200 p-5">
          <h3 className="text-sm font-bold text-zinc-900 mb-4">Workload by Member</h3>
          <div className="space-y-3">
            {MEMBERS.map((member) => {
              const assigned = issues.filter((i) => i.assigneeId === member.id);
              const memberDone = assigned.filter((i) => i.status === "done").length;
              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between py-2 border-b border-zinc-100 last:border-0"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-full text-[11px] font-bold text-white flex items-center justify-center"
                      style={{ backgroundColor: member.color }}
                    >
                      {member.initials}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-zinc-900">{member.name}</div>
                      <div className="text-[11px] text-zinc-500">{member.role}</div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <span className="font-bold text-zinc-900">{assigned.length}</span>{" "}
                    <span className="text-zinc-500">issues ({memberDone} done)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
