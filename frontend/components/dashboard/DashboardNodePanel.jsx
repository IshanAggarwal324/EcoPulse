import React, { memo, lazy, Suspense, useState, useCallback } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { Empty, Skeleton } from '../kit/States';
import { useNodeForecasts, useNodeForecast, summarizeForecast } from '../../hooks/useNodeForecast';

// Lazy-load recharts only when a node is expanded (keeps the dashboard light).
const ForecastChart = lazy(() => import('../ui/ForecastChart'));

const fmt = (n, d = 2) => (Number.isFinite(Number(n)) ? Number(n).toFixed(d) : '—');

/** Compact inline SVG sparkline — no chart lib. */
const Sparkline = memo(function Sparkline({ values, color = 'var(--chart-1)', width = 80, height = 24 }) {
  const pts = Array.isArray(values) ? values.filter((v) => Number.isFinite(Number(v))) : [];
  if (pts.length < 2) return <div style={{ width, height }} aria-hidden="true" />;
  const nums = pts.map(Number);
  const max = Math.max(...nums);
  const min = Math.min(...nums);
  const range = max - min || 1;
  const stepX = width / (nums.length - 1);
  const coords = nums
    .map((v, i) => `${(i * stepX).toFixed(2)},${(height - ((v - min) / range) * (height - 4) - 2).toFixed(2)}`)
    .join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Forecast trend">
      <polyline points={coords} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
});

/** Expandable full forecast chart. Hooks-safe (one instance per expanded node). */
const NodeForecastDetail = memo(function NodeForecastDetail({ nodeId, horizon }) {
  const { predictions, loading, error } = useNodeForecast({ nodeId, horizon });

  if (loading) return <Skeleton className="h-40 w-full" />;
  if (error) return <p className="text-xs text-danger-text py-2">Forecast unavailable: {error}</p>;
  return <ForecastChart predictions={predictions} compact bandIdPrefix={`dash-${nodeId}`} />;
});

const NodeRow = memo(function NodeRow({ node, forecast, horizon, expanded, onToggle }) {
  const summary = summarizeForecast(forecast);

  return (
    <li>
      <button
        type="button"
        onClick={() => onToggle(node.id)}
        aria-expanded={expanded}
        className="w-full text-left px-4 py-3 flex items-center gap-3 cursor-pointer hover:bg-sunken transition-colors"
      >
        <span className="text-muted shrink-0">{node.icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-fg truncate">{node.name}</span>
          <span className="block text-xs text-muted">{node.type}</span>
        </span>
        <span className="hidden 2xl:block">
          <Sparkline values={summary.generationSeries} />
        </span>
        <span className={`badge capitalize ${node.status === 'Active' ? 'badge-success' : node.status === 'failed' ? 'badge-danger' : 'badge-warning'}`}>
          {node.status}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-muted transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      <p className="px-4 pb-2 flex flex-wrap gap-x-3 text-xs text-muted tabular-nums">
        {summary.pointCount > 0 ? (
          <>
            <span>Average generation {fmt(summary.avgGeneration)} kW</span>
            <span>Peak {fmt(summary.peakGeneration)} kW</span>
            <span>Confidence {fmt(summary.avgConfidence, 0)}%</span>
          </>
        ) : (
          <span>No forecast for this node</span>
        )}
      </p>

      {expanded && (
        <div className="px-4 pb-3">
          <p className="text-13 font-medium text-secondary mb-1">7-day forecast</p>
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <NodeForecastDetail nodeId={node.id} horizon={horizon} />
          </Suspense>
        </div>
      )}
    </li>
  );
});

const DashboardNodePanel = memo(function DashboardNodePanel({ nodeStatus, horizon = 7 }) {
  const { byNodeId, loading, error } = useNodeForecasts({
    horizon,
    enabled: nodeStatus.length > 0,
  });
  const [expandedId, setExpandedId] = useState(null);

  const handleToggle = useCallback((id) => {
    setExpandedId((cur) => (cur === id ? null : id));
  }, []);

  return (
    <section className="panel min-w-0">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-line">
        <h2 className="panel-title">Nodes</h2>
        <span className="badge badge-neutral">{nodeStatus.length}</span>
        {loading && <Loader2 size={14} className="animate-spin text-muted" />}
      </div>

      {nodeStatus.length === 0 ? (
        <Empty title="No nodes registered" description="Create nodes through the API or the simulator." />
      ) : error ? (
        <p className="text-13 text-warning-text p-4">Forecasts unavailable: {error}</p>
      ) : (
        <ul className="divide-y divide-line">
          {nodeStatus.map((node) => (
            <NodeRow
              key={node.id || node.name}
              node={node}
              forecast={node.id ? byNodeId[node.id] : undefined}
              horizon={horizon}
              expanded={expandedId === node.id}
              onToggle={handleToggle}
            />
          ))}
        </ul>
      )}
    </section>
  );
});

export default DashboardNodePanel;
