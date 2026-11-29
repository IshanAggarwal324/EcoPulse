import React, { memo } from 'react';

// Page header: title, optional one-line description, primary action on the right.
const SectionTitle = memo(function SectionTitle({ title, subtitle, action }) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold text-fg break-words">{title}</h1>
        {subtitle && <p className="mt-1 text-13 text-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
    </header>
  );
});

export default SectionTitle;
