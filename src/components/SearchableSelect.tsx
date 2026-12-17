"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  dotColor?: string;
}

interface SearchableSelectProps<T extends string = string> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  searchable?: boolean;
  allowCustom?: boolean;
  ariaLabel?: string;
  compact?: boolean;
  align?: "left" | "right";
}

export function SearchableSelect<T extends string = string>({
  value,
  options,
  onChange,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  searchable = true,
  allowCustom = false,
  ariaLabel,
  compact = false,
  align = "left",
}: SearchableSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.description && o.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const selIdx = filtered.findIndex((o) => o.value === value);
    setHighlightIdx(selIdx >= 0 ? selIdx : 0);
    if (searchable) {
      requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [open, searchable]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setOpen(true);
    }
  };

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIdx((i) =>
        filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = filtered[highlightIdx];
      if (item) {
        onChange(item.value);
        setOpen(false);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full flex items-center justify-between gap-2 rounded-md border bg-white text-left transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          compact ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-xs"
        } ${
          open
            ? "border-blue-600 ring-2 ring-blue-600/15"
            : "border-zinc-200 hover:border-zinc-300"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selected?.icon}
          {selected?.dotColor && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: selected.dotColor }}
            />
          )}
          <span className="truncate font-medium text-zinc-900">
            {selected ? selected.label : value || placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          onKeyDown={handleListKeyDown}
          className={`animate-popover-enter absolute z-50 mt-1.5 min-w-[200px] w-full rounded-lg border border-zinc-200 bg-white shadow-lg overflow-hidden ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {searchable && options.length > 4 && (
            <div className="p-1.5 border-b border-zinc-100 flex items-center gap-2 bg-stone-50/60">
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0 ml-1" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleListKeyDown}
                placeholder={searchPlaceholder}
                className="w-full text-xs bg-transparent text-zinc-900 placeholder:text-zinc-400 py-1 focus:outline-none"
              />
            </div>
          )}

          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.length === 0 && !allowCustom && (
              <div className="px-2.5 py-3 text-center text-xs text-zinc-400">
                No matching options
              </div>
            )}
            {allowCustom &&
              query.trim() &&
              !options.some((o) => o.value === query.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(query.trim() as T);
                    setOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-md flex items-center justify-between gap-2 text-left text-xs bg-zinc-100 hover:bg-zinc-200 text-zinc-900 font-medium cursor-pointer mb-1"
                >
                  <span className="truncate font-mono">
                    Use &quot;{query.trim()}&quot;
                  </span>
                  <span className="text-[10px] text-zinc-500 shrink-0">Custom</span>
                </button>
              )}
            {filtered.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-md flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors ${
                    isHighlighted
                      ? "bg-blue-50 text-blue-900"
                      : isSelected
                        ? "bg-stone-50 text-zinc-900 font-semibold"
                        : "text-zinc-700 hover:bg-stone-50"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {opt.icon}
                    {opt.dotColor && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: opt.dotColor }}
                      />
                    )}
                    <span className="truncate">
                      <span className="font-medium">{opt.label}</span>
                      {opt.description && (
                        <span className="ml-1.5 text-[11px] text-zinc-400">
                          {opt.description}
                        </span>
                      )}
                    </span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
