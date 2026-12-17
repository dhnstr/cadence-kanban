"use client";

import { useMemo, useState } from "react";
import { Loader2, Sparkles, Trash2, X } from "lucide-react";
import type { Issue, IssuePriority, IssueStatus } from "@/types/kanban";
import { COLUMNS } from "@/types/kanban";
import { PrioritySignal, StatusIcon } from "./PrioritySignal";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

interface DraftTask {
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  tag: string;
}

interface AiAssistModalProps {
  assigneeId: string;
  onClose: () => void;
  onOpenSettings: () => void;
  onCreated: (issues: Issue[]) => void;
  onNotify: (text: string, tone?: "success" | "error") => void;
}

export function AiAssistModal({
  assigneeId,
  onClose,
  onOpenSettings,
  onCreated,
  onNotify,
}: AiAssistModalProps) {
  const [rawText, setRawText] = useState("");
  const [drafts, setDrafts] = useState<DraftTask[] | null>(null);
  const [meta, setMeta] = useState<{ providerName: string; model: string } | null>(
    null
  );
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

  const handleOrganize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: rawText.trim(), mode: "preview" }),
      });
      const data = (await res.json()) as {
        tasks?: DraftTask[];
        providerName?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.tasks) {
        setError(data.error ?? "Failed to organize tasks.");
        return;
      }
      setDrafts(data.tasks);
      if (data.providerName && data.model) {
        setMeta({ providerName: data.providerName, model: data.model });
      }
    } catch {
      setError("Network error calling AI Assist.");
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!drafts || drafts.length === 0 || applying) return;
    setApplying(true);
    try {
      const res = await fetch("/api/ai/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: rawText.trim() || "AI organized tasks",
          mode: "apply",
          assigneeId,
          tasks: drafts,
        }),
      });
      const data = (await res.json()) as { created?: Issue[]; error?: string };
      if (!res.ok || !data.created) {
        onNotify(data.error ?? "Failed to add issues.", "error");
        return;
      }
      onCreated(data.created);
      onNotify(`Added ${data.created.length} organized issues to board.`);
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
        aria-label="AI Assist Task Organizer"
        className="animate-modal-enter w-full max-w-2xl bg-white rounded-xl border border-[#e6e6e3] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="h-12 px-5 border-b border-[#e6e6e3] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-zinc-900" />
            <span className="text-sm font-semibold text-zinc-900">
              AI Assist — Organize &amp; Group Tasks
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Assist"
            className="p-1 rounded hover:bg-zinc-100 text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!drafts ? (
            <form onSubmit={handleOrganize} className="space-y-4">
              <div>
                <p className="text-xs text-zinc-500 mb-2">
                  Paste any messy list or rough notes. AI will rewrite each item
                  clearly and place it into the right Kanban column &amp; priority
                  using your active provider from Settings.
                </p>
                <textarea
                  autoFocus
                  rows={6}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={
                    "Contoh:\n- benerin bug login error 500 hari ini urgent\n- lagi ngerjain integrasi payment midtrans\n- udah kelar setup domain & ssl\n- nanti mau rapihin tampilan mobile"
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
                  disabled={loading || rawText.trim().length < 3}
                  className="h-8 px-3.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.985]"
                >
                  {loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {loading ? "Organizing..." : "Organize with AI"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-600 font-medium">
                  Preview ({drafts.length} tasks organized)
                </span>
                {meta && (
                  <span className="font-mono text-[11px] text-zinc-400">
                    {meta.providerName} · {meta.model}
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {drafts.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[#e6e6e3] bg-[#fbfbfa] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev
                              ? prev.map((d, i) =>
                                  i === idx ? { ...d, title: e.target.value } : d
                                )
                              : prev
                          )
                        }
                        className="flex-1 text-[13px] font-semibold text-zinc-900 bg-transparent border border-transparent focus:border-zinc-300 rounded px-1 -mx-1 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) =>
                            prev ? prev.filter((_, i) => i !== idx) : prev
                          )
                        }
                        aria-label="Remove task"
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
                            setDrafts((prev) =>
                              prev
                                ? prev.map((d, i) =>
                                    i === idx ? { ...d, status: val } : d
                                  )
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
                            setDrafts((prev) =>
                              prev
                                ? prev.map((d, i) =>
                                    i === idx ? { ...d, priority: val } : d
                                  )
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

              <div className="pt-2 border-t border-[#e6e6e3] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setDrafts(null)}
                  className="text-xs text-zinc-500 hover:text-zinc-900 cursor-pointer"
                >
                  Back to input
                </button>
                <button
                  type="button"
                  disabled={applying || drafts.length === 0}
                  onClick={handleApply}
                  className="h-8 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.985]"
                >
                  {applying
                    ? "Adding to board..."
                    : `Add ${drafts.length} Issues to Board`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
