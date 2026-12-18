"use client";

import { useMemo, useState } from "react";
import { Calendar, Loader2, Sparkles, Trash2, X } from "lucide-react";
import type {
  CalendarEvent,
  EventType,
  Issue,
  IssuePriority,
  IssueStatus,
} from "@/types/kanban";
import { COLUMNS } from "@/types/kanban";
import { PrioritySignal, StatusIcon } from "./PrioritySignal";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

interface CreateDraft {
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  tag: string;
  dueLabel?: string;
}

interface UpdateDraft {
  id: string;
  key: string;
  title?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  tag?: string;
  dueLabel?: string;
}

interface DeleteDraft {
  id: string;
  key: string;
  title: string;
}

interface EventDraft {
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  type: EventType;
  location: string;
}

interface DeleteEventDraft {
  id: string;
  title: string;
  date: string;
}

interface PlanState {
  reply: string;
  creates: CreateDraft[];
  updates: UpdateDraft[];
  deletes: DeleteDraft[];
  events: EventDraft[];
  deleteEvents: DeleteEventDraft[];
  providerName?: string;
  model?: string;
}

interface AiAssistModalProps {
  assigneeId: string;
  onClose: () => void;
  onOpenSettings: () => void;
  onApplied: (result: {
    created: Issue[];
    updated: Issue[];
    deletedIds: string[];
    createdEvents: CalendarEvent[];
    deletedEventIds: string[];
  }) => void;
  onNotify: (text: string, tone?: "success" | "error") => void;
}

export function AiAssistModal({
  assigneeId,
  onClose,
  onOpenSettings,
  onApplied,
  onNotify,
}: AiAssistModalProps) {
  const [rawText, setRawText] = useState("");
  const [plan, setPlan] = useState<PlanState | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusOptions: SelectOption<IssueStatus>[] = useMemo(
    () =>
      COLUMNS.map((c) => ({
        value: c.id,
        label: c.label,
        icon: <StatusIcon status={c.id} />,
      })),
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

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const now = new Date();
      const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const res = await fetch("/api/ai/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: rawText.trim(), mode: "preview", todayDate }),
      });
      const data = (await res.json()) as Partial<PlanState> & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Failed to run AI Assistant.");
        return;
      }
      setPlan({
        reply: data.reply ?? "",
        creates: data.creates ?? [],
        updates: data.updates ?? [],
        deletes: data.deletes ?? [],
        events: data.events ?? [],
        deleteEvents: data.deleteEvents ?? [],
        providerName: data.providerName,
        model: data.model,
      });
    } catch {
      setError("Network error calling AI Assistant.");
    } finally {
      setLoading(false);
    }
  };

  const totalActions =
    (plan?.creates.length ?? 0) +
    (plan?.updates.length ?? 0) +
    (plan?.deletes.length ?? 0) +
    (plan?.events.length ?? 0) +
    (plan?.deleteEvents.length ?? 0);

  const handleApply = async () => {
    if (!plan || totalActions === 0 || applying) return;
    setApplying(true);
    try {
      const res = await fetch("/api/ai/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: rawText.trim() || "AI Assistant changes",
          mode: "apply",
          assigneeId,
          creates: plan.creates,
          updates: plan.updates,
          deletes: plan.deletes,
          events: plan.events,
          deleteEvents: plan.deleteEvents,
        }),
      });
      const data = (await res.json()) as {
        created?: Issue[];
        updated?: Issue[];
        deletedIds?: string[];
        createdEvents?: CalendarEvent[];
        deletedEventIds?: string[];
        error?: string;
      };
      if (!res.ok) {
        onNotify(data.error ?? "Failed to apply AI changes.", "error");
        return;
      }
      const created = data.created ?? [];
      const updated = data.updated ?? [];
      const deletedIds = data.deletedIds ?? [];
      const createdEvents = data.createdEvents ?? [];
      const deletedEventIds = data.deletedEventIds ?? [];
      onApplied({ created, updated, deletedIds, createdEvents, deletedEventIds });
      onNotify(
        `Applied: ${created.length} tasks, ${updated.length} updates, ${createdEvents.length} events.`
      );
      onClose();
    } finally {
      setApplying(false);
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
        aria-label="Cadence AI Assistant"
        className="animate-modal-enter w-full max-w-2xl bg-white rounded-xl border border-[#e6e6e3] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="h-12 px-5 border-b border-[#e6e6e3] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-zinc-900" />
            <span className="text-sm font-semibold text-zinc-900">
              AI Assistant
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Assistant"
            className="p-1 rounded hover:bg-zinc-100 text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!plan ? (
            <form onSubmit={handleAsk} className="space-y-4">
              <div>
                <p className="text-xs text-zinc-500 mb-2">
                  Ask anything about your board: paste messy notes to create &amp;
                  group tasks, update issue statuses/priorities, delete tasks, or
                  ask for a progress summary.
                </p>
                <textarea
                  autoFocus
                  rows={5}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={
                    "Contoh:\n• CAD-152 udah selesai, pindahin ke done\n• Benerin bug login 500 hari ini urgent, terus rapihin navbar\n• Ringkas task yang masih belum selesai"
                  }
                  className="w-full text-[13px] text-zinc-900 placeholder:text-zinc-400 p-3 rounded-lg border border-[#e6e6e3] focus:outline-none focus:ring-2 focus:ring-zinc-900 resize-none"
                />
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-3">
                  <span>{error}</span>
                  {error.toLowerCase().includes("settings") && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenSettings();
                      }}
                      className="px-2.5 py-1 rounded bg-white border border-red-200 font-semibold text-red-700 hover:bg-red-100 shrink-0 cursor-pointer"
                    >
                      Open Settings
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  Configure endpoint in Settings
                </button>
                <button
                  type="submit"
                  disabled={loading || !rawText.trim()}
                  className="h-8 px-3.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.985]"
                >
                  {loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {loading ? "Thinking..." : "Ask AI Assistant"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* AI Reply */}
              {plan.reply && (
                <div className="rounded-lg border border-[#e6e6e3] bg-[#f4f4f2] p-3.5 text-[13px] text-zinc-800 leading-relaxed">
                  {plan.reply}
                  {plan.providerName && plan.model && (
                    <div className="mt-1.5 font-mono text-[10.5px] text-zinc-400">
                      {plan.providerName} · {plan.model}
                    </div>
                  )}
                </div>
              )}

              {/* Updates */}
              {plan.updates.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-700">
                    Update Existing Issues ({plan.updates.length})
                  </div>
                  {plan.updates.map((u, idx) => (
                    <div
                      key={`${u.id}-${idx}`}
                      className="rounded-lg border border-[#e6e6e3] bg-[#fbfbfa] p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-zinc-500 mr-2">
                          {u.key}
                        </span>
                        <span className="font-medium text-zinc-900">
                          {u.title ?? "Update fields"}
                        </span>
                        <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
                          {u.status && <span>Status → <b>{u.status}</b></span>}
                          {u.priority && <span>Priority → <b>{u.priority}</b></span>}
                          {u.dueLabel && <span>Due → <b>{u.dueLabel}</b></span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPlan((p) =>
                            p
                              ? { ...p, updates: p.updates.filter((_, i) => i !== idx) }
                              : p
                          )
                        }
                        className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Creates */}
              {plan.creates.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-700">
                    Create New Issues ({plan.creates.length})
                  </div>
                  {plan.creates.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#e6e6e3] bg-[#fbfbfa] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) =>
                            setPlan((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creates: prev.creates.map((d, i) =>
                                      i === idx ? { ...d, title: e.target.value } : d
                                    ),
                                  }
                                : prev
                            )
                          }
                          className="flex-1 text-[13px] font-semibold text-zinc-900 bg-transparent border border-transparent focus:border-zinc-300 rounded px-1 -mx-1 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creates: prev.creates.filter((_, i) => i !== idx),
                                  }
                                : prev
                            )
                          }
                          className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {item.description && (
                        <p className="text-xs text-zinc-500">{item.description}</p>
                      )}

                      <div className="flex items-center gap-2 flex-wrap pt-1">
                        <div className="w-36">
                          <SearchableSelect
                            compact
                            searchable={false}
                            value={item.status}
                            options={statusOptions}
                            onChange={(val) =>
                              setPlan((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      creates: prev.creates.map((d, i) =>
                                        i === idx ? { ...d, status: val } : d
                                      ),
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>
                        <div className="w-28">
                          <SearchableSelect
                            compact
                            searchable={false}
                            value={item.priority}
                            options={priorityOptions}
                            onChange={(val) =>
                              setPlan((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      creates: prev.creates.map((d, i) =>
                                        i === idx ? { ...d, priority: val } : d
                                      ),
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>
                        <span className="px-2 py-0.5 rounded bg-white border border-[#e6e6e3] text-[11px] text-zinc-600">
                          {item.tag}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Calendar Events to Plot */}
              {plan.events.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-zinc-700 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Plot to Calendar ({plan.events.length})
                  </div>
                  {plan.events.map((ev, idx) => (
                    <div
                      key={`${ev.date}-${ev.startTime}-${idx}`}
                      className="rounded-lg border border-[#e6e6e3] bg-[#fbfbfa] p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-900">
                          {ev.title}
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-zinc-500">
                          {ev.date} · {ev.startTime}–{ev.endTime} ·{" "}
                          <span className="capitalize">{ev.type}</span>
                          {ev.location ? ` · ${ev.location}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPlan((p) =>
                            p
                              ? { ...p, events: p.events.filter((_, i) => i !== idx) }
                              : p
                          )
                        }
                        className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Deletes */}
              {plan.deletes.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-red-700">
                    Delete Issues ({plan.deletes.length})
                  </div>
                  {plan.deletes.map((d, idx) => (
                    <div
                      key={`${d.id}-${idx}`}
                      className="rounded-lg border border-red-200 bg-red-50/70 p-2.5 flex items-center justify-between text-xs text-red-800"
                    >
                      <span>
                        <b className="font-mono mr-1.5">{d.key}</b>
                        {d.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPlan((p) =>
                            p
                              ? { ...p, deletes: p.deletes.filter((_, i) => i !== idx) }
                              : p
                          )
                        }
                        className="text-[11px] underline cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-[#e6e6e3] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setPlan(null)}
                  className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  Ask another
                </button>

                {totalActions > 0 ? (
                  <button
                    type="button"
                    disabled={applying}
                    onClick={handleApply}
                    className="h-8 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.985]"
                  >
                    {applying ? "Applying..." : `Apply ${totalActions} Change${totalActions > 1 ? "s" : ""}`}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-8 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium cursor-pointer"
                  >
                    Done
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
