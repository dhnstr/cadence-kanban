"use client";

import { X } from "lucide-react";

const SHORTCUTS = [
  { key: "Ctrl K / ⌘ K", desc: "Open command palette & fuzzy search" },
  { key: "Ctrl N / ⌘ N", desc: "Create a new task" },
  { key: "1 – 5", desc: "Switch Board, List, Calendar, Overview, Settings" },
  { key: "?", desc: "Toggle this keyboard shortcuts modal" },
  { key: "Esc", desc: "Close active drawer, modal, or palette" },
];

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Keyboard shortcuts"
        className="animate-modal-enter w-full max-w-md bg-white rounded-xl border border-zinc-300 shadow-2xl overflow-hidden"
      >
        <div className="h-12 px-5 border-b border-zinc-200 flex items-center justify-between">
          <span className="text-sm font-bold text-zinc-900">Keyboard Shortcuts</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="p-1 rounded hover:bg-zinc-100 text-zinc-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          {SHORTCUTS.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 py-1.5 text-[13px]"
            >
              <span className="text-zinc-700">{item.desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-stone-100 border border-zinc-200 font-mono text-[11px] font-semibold text-zinc-800 shrink-0">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
