import React from 'react';

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="vs-card p-5 animate-pulse space-y-3" aria-hidden="true">
    <div className="h-3.5 w-28 rounded bg-slate-200" />
    <div className="h-7 w-20 rounded bg-slate-200" />
    {Array.from({ length: Math.max(0, lines - 2) }).map((_, i) => (
      <div key={i} className="h-3 w-full rounded bg-slate-100" />
    ))}
  </div>
);

export const SkeletonTable: React.FC<{ rows?: number; cols?: number }> = ({ rows = 4, cols = 5 }) => (
  <div className="vs-card overflow-hidden animate-pulse" aria-hidden="true">
    <div className="h-10 bg-navy/15" />
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="px-4 py-3.5 grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <div key={c} className="h-3.5 rounded bg-slate-200" />
          ))}
        </div>
      ))}
    </div>
  </div>
);
