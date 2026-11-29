import React from 'react';
import { cn } from './cn';

// A plain number, its unit and a label. `note` is optional neutral context.
export const StatBlock = ({ label, value, note, tone, loading = false }) => (
  <div className="min-w-0 bg-surface p-4">
    <p className="text-13 text-muted">{label}</p>
    {loading ? (
      <div className="skeleton mt-2 h-7 w-24" />
    ) : (
      <p
        className={cn(
          'mt-1 text-2xl font-semibold tabular-nums break-words',
          tone === 'success' && 'text-success-text',
          tone === 'danger' && 'text-danger-text',
          tone === 'warning' && 'text-warning-text',
          !tone && 'text-fg',
        )}
      >
        {value}
      </p>
    )}
    {note && <p className="mt-1 text-xs text-muted">{note}</p>}
  </div>
);

// One bordered strip with hairline dividers, rather than a wall of cards.
export const StatGrid = ({ children, className }) => (
  <div className={cn('flex flex-wrap gap-px bg-line border border-line rounded-md overflow-hidden [&>*]:grow [&>*]:basis-36', className)}>
    {children}
  </div>
);
