import React, { memo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const Pagination = memo(function Pagination({ page, pages, total, onChange, loading }) {
  if (!pages || pages <= 1) return null;

  const safePage = page || 1;

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-line">
      <button
        type="button"
        onClick={() => onChange(Math.max(1, safePage - 1))}
        disabled={safePage <= 1 || loading}
        className="btn btn-secondary btn-sm"
      >
        <ChevronLeft size={16} /> Prev
      </button>
      <p className="text-xs text-muted tabular-nums text-center">
        {total != null && (
          <>
            {total} {total === 1 ? 'item' : 'items'},{' '}
          </>
        )}
        page {safePage} of {pages}
      </p>
      <button
        type="button"
        onClick={() => onChange(Math.min(pages, safePage + 1))}
        disabled={safePage >= pages || loading}
        className="btn btn-secondary btn-sm"
      >
        Next <ChevronRight size={16} />
      </button>
    </div>
  );
});

export default Pagination;
