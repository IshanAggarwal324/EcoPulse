import React from 'react';

// Chart styling shared by every Recharts view. Values are CSS variables so
// charts follow the theme.
export const CHART = {
  primary: 'var(--chart-1)',
  neutral: 'var(--chart-2)',
  faint: 'var(--chart-3)',
  series4: 'var(--chart-4)',
  series5: 'var(--chart-5)',
  grid: 'var(--chart-grid)',
  axis: 'var(--muted)',
};

export const axisProps = {
  stroke: CHART.axis,
  tick: { fill: CHART.axis, fontSize: 12 },
  tickLine: false,
  axisLine: false,
};

export const gridProps = { stroke: CHART.grid, vertical: false };

export const ChartTooltip = ({ active, payload, label, unit = '' }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-raised border border-line rounded-sm shadow-raised px-3 py-2 text-xs tabular-nums">
      <p className="text-muted mb-1">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey ?? entry.name} className="flex items-center gap-2 text-fg">
          <span className="inline-block w-3 h-0.5" style={{ backgroundColor: entry.color }} />
          <span className="text-secondary">{entry.name}</span>
          <span className="font-medium">
            {Array.isArray(entry.value) ? entry.value.join(' – ') : entry.value}{unit ? ` ${unit}` : ''}
          </span>
        </p>
      ))}
    </div>
  );
};

// Legend labels stay in text colour; the series colour is carried by the marker.
export const legendProps = {
  wrapperStyle: { fontSize: 12 },
  formatter: (value) => <span style={{ color: 'var(--secondary)' }}>{value}</span>,
};
