import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';

export const Empty = ({ title, description, actionTo, actionLabel, action }) => (
  <div className="flex flex-col items-center justify-center gap-1 px-4 py-8 text-center">
    <p className="text-sm font-medium text-fg">{title}</p>
    {description && <p className="max-w-sm text-13 text-muted">{description}</p>}
    {actionTo && actionLabel && (
      <Link to={actionTo} className="btn btn-secondary mt-3">{actionLabel}</Link>
    )}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

export const ErrorState = ({ title = 'Could not load data', message, onRetry }) => (
  <div role="alert" className="notice bg-danger-soft border-danger-line text-danger-text">
    <AlertCircle size={16} aria-hidden="true" className="shrink-0" />
    <div className="min-w-0 flex-1">
      <p className="font-medium">{title}</p>
      {message && <p className="text-13 break-words">{message}</p>}
    </div>
    {onRetry && (
      <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>Try again</button>
    )}
  </div>
);

export const Skeleton = ({ className = 'h-4 w-full' }) => <div className={`skeleton ${className}`} aria-hidden="true" />;

// Placeholder that matches a table or list while it loads.
export const SkeletonRows = ({ rows = 5, label = 'Loading' }) => (
  <div role="status" aria-label={label} className="space-y-2 p-4">
    {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-8 w-full" />)}
  </div>
);
