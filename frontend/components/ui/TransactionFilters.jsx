import React from 'react';
import { X } from 'lucide-react';
import { DIRECTION_FILTERS, PERIOD_FILTERS } from '../../utils/transactionUtils';

const TransactionFilters = ({
  filterId,
  onFilterChange,
  periodDays,
  onPeriodChange,
  listingId,
  onListingIdChange,
  minPrice,
  onMinPriceChange,
  maxPrice,
  onMaxPriceChange,
  onClear,
}) => {
  const hasAdvanced =
    listingId || minPrice || maxPrice || periodDays;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="segmented" role="group" aria-label="Transaction type">
          {DIRECTION_FILTERS.map((option) => (
            <button key={option.id} type="button" className="segment" aria-pressed={filterId === option.id} onClick={() => onFilterChange(option.id)}>
              {option.label}
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Time range">
          {PERIOD_FILTERS.map((option) => (
            <button key={option.label} type="button" className="segment" aria-pressed={periodDays === option.days} onClick={() => onPeriodChange(option.days)}>
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="min-w-0">
          <span className="field-label">Order or listing ID</span>
          <input type="number" min="0" value={listingId} onChange={(e) => onListingIdChange(e.target.value)} placeholder="e.g. 3" className="input" />
        </label>
        <label className="min-w-0">
          <span className="field-label">Minimum price (CC)</span>
          <input type="number" min="0" step="any" value={minPrice} onChange={(e) => onMinPriceChange(e.target.value)} placeholder="0" className="input" />
        </label>
        <label className="min-w-0">
          <span className="field-label">Maximum price (CC)</span>
          <input type="number" min="0" step="any" value={maxPrice} onChange={(e) => onMaxPriceChange(e.target.value)} placeholder="Any" className="input" />
        </label>
      </div>

      {hasAdvanced && (
        <button type="button" onClick={onClear} className="btn btn-ghost btn-sm">
          <X size={14} />
          Clear filters
        </button>
      )}
    </div>
  );
};

export default TransactionFilters;
