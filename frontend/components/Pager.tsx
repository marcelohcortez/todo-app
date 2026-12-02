interface PagerProps {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}

// Previous and Next buttons with the current page, as in the design's list footers.
export function Pager({ page, pageCount, onChange }: PagerProps) {
  const total = Math.max(1, pageCount);
  return (
    <div className="flex items-center justify-between pt-1">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="min-h-[44px] md:min-h-[36px] px-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#111318] text-xs font-medium text-[#363D54] dark:text-[#D5D8E2] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
      >
        Previous
      </button>
      <span className="font-mono text-xs tabular-nums text-[#646B7D] dark:text-[#788096]">
        Page {Math.min(page, total)} of {total}
      </span>
      <button
        type="button"
        disabled={page >= total}
        onClick={() => onChange(page + 1)}
        className="min-h-[44px] md:min-h-[36px] px-4 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#111318] text-xs font-medium text-[#363D54] dark:text-[#D5D8E2] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap"
      >
        Next
      </button>
    </div>
  );
}
