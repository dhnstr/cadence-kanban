"use client";

import { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import type { CalendarEvent, EventType } from "@/types/kanban";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

interface CalendarViewProps {
  events: CalendarEvent[];
  onCreateEvent: (payload: {
    title: string;
    description: string;
    date: string;
    startTime: string;
    endTime: string;
    type: EventType;
    location: string;
  }) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
}

const EVENT_TYPE_OPTIONS: SelectOption<EventType>[] = [
  { value: "meeting", label: "Meeting", dotColor: "#2563EB" },
  { value: "discussion", label: "Discussion", dotColor: "#9333EA" },
  { value: "focus", label: "Focus Block", dotColor: "#0D9488" },
  { value: "deadline", label: "Deadline", dotColor: "#DC2626" },
];

const TYPE_STYLES: Record<EventType, { dot: string; badge: string; label: string }> = {
  meeting: {
    dot: "#2563EB",
    badge: "bg-blue-50 text-blue-700",
    label: "Meeting",
  },
  discussion: {
    dot: "#9333EA",
    badge: "bg-purple-50 text-purple-700",
    label: "Discussion",
  },
  focus: {
    dot: "#0D9488",
    badge: "bg-teal-50 text-teal-700",
    label: "Focus",
  },
  deadline: {
    dot: "#DC2626",
    badge: "bg-red-50 text-red-700",
    label: "Deadline",
  },
};

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function CalendarView({
  events,
  onCreateEvent,
  onDeleteEvent,
}: CalendarViewProps) {
  const todayStr = useMemo(() => toDateStr(new Date()), []);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [type, setType] = useState<EventType>("meeting");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const daysGrid = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Mon=0 .. Sun=6
    const startCell = new Date(year, month, 1 - startWeekday);

    const cells: { dateStr: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startCell);
      d.setDate(startCell.getDate() + i);
      cells.push({
        dateStr: toDateStr(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === month,
      });
    }
    return cells;
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const dayEvents = eventsByDate.get(selectedDate) ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreateEvent({
        title: title.trim(),
        description: description.trim(),
        date: selectedDate,
        startTime,
        endTime,
        type,
        location: location.trim(),
      });
      setTitle("");
      setLocation("");
      setDescription("");
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start">
      {/* Monthly Grid */}
      <div className="bg-white rounded-xl border border-[#e6e6e3] overflow-hidden">
        {/* Calendar Toolbar */}
        <div className="px-4 py-3 border-b border-[#e6e6e3] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-zinc-500" />
            <h2 className="text-sm font-semibold text-zinc-900">
              {cursor.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDate(toDateStr(now));
              }}
              className="h-7 px-2.5 rounded-md border border-[#e6e6e3] text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-md border border-[#e6e6e3] text-zinc-600 hover:bg-zinc-50 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-md border border-[#e6e6e3] text-zinc-600 hover:bg-zinc-50 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-[#e6e6e3] bg-[#fbfbfa]">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div
              key={d}
              className="py-2 px-2.5 text-[11px] font-medium text-zinc-500 text-center"
            >
              {d}
            </div>
          ))}
        </div>

        {/* 42-Day Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-[#e6e6e3]">
          {daysGrid.map((cell) => {
            const list = eventsByDate.get(cell.dateStr) ?? [];
            const isSelected = cell.dateStr === selectedDate;
            const isToday = cell.dateStr === todayStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                className={`min-h-[92px] p-1.5 text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-zinc-100/90 ring-1 ring-inset ring-zinc-900"
                    : cell.inMonth
                      ? "bg-white hover:bg-[#fbfbfa]"
                      : "bg-[#fafaf8] text-zinc-400 hover:bg-zinc-100/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-mono ${
                      isToday
                        ? "bg-zinc-900 text-white font-semibold"
                        : cell.inMonth
                          ? "text-zinc-800 font-medium"
                          : "text-zinc-400"
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                </div>

                <div className="space-y-0.5 w-full">
                  {list.slice(0, 3).map((ev) => {
                    const st = TYPE_STYLES[ev.type] ?? TYPE_STYLES.meeting;
                    return (
                      <div
                        key={ev.id}
                        className="px-1.5 py-0.5 rounded bg-[#f4f4f2] text-[10.5px] text-zinc-800 truncate flex items-center gap-1"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: st.dot }}
                        />
                        <span className="font-mono text-[9.5px] text-zinc-500">
                          {ev.startTime}
                        </span>
                        <span className="truncate font-medium">{ev.title}</span>
                      </div>
                    );
                  })}
                  {list.length > 3 && (
                    <div className="px-1 text-[10px] font-mono text-zinc-400">
                      +{list.length - 3} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Day Agenda & Schedule Panel */}
      <aside className="bg-white rounded-xl border border-[#e6e6e3] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-zinc-400">
              {selectedDate}
            </div>
            <h3 className="text-sm font-semibold text-zinc-900">
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="h-7 px-2.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="animate-popover-enter rounded-lg border border-[#e6e6e3] bg-[#fbfbfa] p-3 space-y-2.5 text-xs"
          >
            <input
              autoFocus
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Meeting / discussion title..."
              className="w-full h-8 px-2.5 rounded-md border border-[#e6e6e3] bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] text-zinc-500">Start</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-0.5 w-full h-7 px-2 rounded border border-[#e6e6e3] bg-white font-mono text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-zinc-500">End</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-0.5 w-full h-7 px-2 rounded border border-[#e6e6e3] bg-white font-mono text-xs"
                />
              </label>
            </div>

            <SearchableSelect
              compact
              searchable={false}
              value={type}
              options={EVENT_TYPE_OPTIONS}
              onChange={setType}
              ariaLabel="Event type"
            />

            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location / Meet link (optional)"
              className="w-full h-7 px-2.5 rounded border border-[#e6e6e3] bg-white text-xs"
            />

            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Agenda notes (optional)"
              className="w-full p-2 rounded border border-[#e6e6e3] bg-white text-xs resize-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-2.5 py-1 rounded border border-[#e6e6e3] text-zinc-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3 py-1 rounded bg-zinc-900 text-white font-medium cursor-pointer"
              >
                {submitting ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2.5">
          {dayEvents.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400 border border-dashed border-[#e6e6e3] rounded-lg">
              No events scheduled. Click <b>Schedule</b> or ask <b>AI Assist</b> to
              plot meetings here.
            </div>
          ) : (
            dayEvents.map((ev) => {
              const st = TYPE_STYLES[ev.type] ?? TYPE_STYLES.meeting;
              return (
                <div
                  key={ev.id}
                  className="rounded-lg border border-[#e6e6e3] bg-[#fbfbfa] p-3 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${st.badge}`}
                      >
                        {st.label}
                      </span>
                      <div className="text-[13px] font-semibold text-zinc-900">
                        {ev.title}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${ev.title}`}
                      onClick={() => onDeleteEvent(ev.id)}
                      className="p-1 text-zinc-400 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-zinc-500 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {ev.startTime} – {ev.endTime}
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1 font-sans truncate">
                        <MapPin className="w-3 h-3 shrink-0" />
                        {ev.location}
                      </span>
                    )}
                  </div>

                  {ev.description && (
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      {ev.description}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
