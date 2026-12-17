export default function Loading() {
  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#fbfbfa]">
      {/* Left Rail Skeleton */}
      <aside className="hidden lg:flex w-56 shrink-0 h-full bg-[#f4f4f2] border-r border-[#e6e6e3] p-4 flex-col gap-4">
        <div className="h-7 w-32 rounded bg-zinc-200/80 animate-pulse" />
        <div className="h-8 w-full rounded bg-zinc-200/60 animate-pulse" />
        <div className="space-y-2 pt-2">
          <div className="h-7 w-full rounded bg-zinc-200/70 animate-pulse" />
          <div className="h-7 w-full rounded bg-zinc-200/50 animate-pulse" />
          <div className="h-7 w-full rounded bg-zinc-200/50 animate-pulse" />
        </div>
      </aside>

      {/* Main Board Skeleton */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-12 px-6 border-b border-[#e6e6e3] flex items-center justify-between">
          <div className="h-4 w-40 rounded bg-zinc-200/80 animate-pulse" />
          <div className="h-7 w-24 rounded bg-zinc-200/80 animate-pulse" />
        </div>
        <div className="h-10 px-6 border-b border-[#e6e6e3] flex items-center gap-5">
          <div className="h-3 w-16 rounded bg-zinc-200/70 animate-pulse" />
          <div className="h-3 w-24 rounded bg-zinc-200/50 animate-pulse" />
          <div className="h-3 w-16 rounded bg-zinc-200/50 animate-pulse" />
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
          {[0, 1, 2, 3].map((col) => (
            <div
              key={col}
              className="rounded-xl bg-[#f4f4f2] p-3 space-y-2.5 h-80"
            >
              <div className="h-4 w-24 rounded bg-zinc-200/80 animate-pulse" />
              <div className="h-24 w-full rounded-lg bg-white border border-[#e6e6e3] animate-pulse" />
              <div className="h-20 w-full rounded-lg bg-white border border-[#e6e6e3] animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
