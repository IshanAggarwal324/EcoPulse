import React, { lazy, Suspense, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import SectionTitle from '../components/ui/SectionTitle';
import { forecastSummary } from '../utils/forecastSummary';

const ForecastChart = lazy(() => import('../components/ui/ForecastChart'));
import { Cpu, Globe, Loader2 } from 'lucide-react';
import { StatBlock, StatGrid } from '../components/kit/StatBlock';
import { Empty, ErrorState, Skeleton } from '../components/kit/States';
import { forecastApi, nodesApi, pricingApi, ApiError } from '../utils/api';
import { useToast } from '../context/ToastContext';

const VIEW_MODES = {
  AGGREGATE: 'aggregate',
  SINGLE: 'single',
  COMPARE: 'compare',
};

// Module 4.3.8 — native multi-horizon toggle (single forward pass per horizon).
const HORIZON_OPTIONS = [7, 14, 30];

const ForecastSummaryCards = ({ predictions }) => {
  const { avgGeneration, avgConsumption, avgConfidence } = forecastSummary(predictions);

  return (
    <StatGrid className="grid-cols-1 sm:grid-cols-3">
      <StatBlock label="Average predicted generation" value={`${avgGeneration.toFixed(2)} kW`} />
      <StatBlock label="Average predicted consumption" value={`${avgConsumption.toFixed(2)} kW`} />
      <StatBlock label="Average confidence" value={`${avgConfidence.toFixed(0)}%`} />
    </StatGrid>
  );
};

const ModelScopeBadge = ({ scope }) => (
  <span
    className="badge badge-neutral"
    title={scope === 'per_node' ? 'Forecast served by a dedicated per-node model' : 'Forecast served by the shared global model'}
  >
    {scope === 'per_node' ? <Cpu size={14} /> : <Globe size={14} />}
    {scope === 'per_node' ? 'Per-node model' : 'Global model'}
  </span>
);

const VIEW_OPTIONS = [
  [VIEW_MODES.AGGREGATE, 'Aggregate'],
  [VIEW_MODES.SINGLE, 'Single node'],
  [VIEW_MODES.COMPARE, 'Compare all'],
];

const chartSkeleton = <Skeleton className="h-72 w-full" />;

const Forecasts = () => {
  const [nodes, setNodes] = useState([]);
  const [viewMode, setViewMode] = useState(VIEW_MODES.AGGREGATE);
  const [selectedNodeId, setSelectedNodeId] = useState('');
  const [horizon, setHorizon] = useState(7);
  const [forecastData, setForecastData] = useState([]);
  const [nodeForecasts, setNodeForecasts] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Sub-module 2.2 — surplus listing recommendation (single-node view).
  const [surplusRec, setSurplusRec] = useState(null);
  const [surplusLoading, setSurplusLoading] = useState(false);
  const toast = useToast();
  const fallbackNotifiedRef = React.useRef(false);

  useEffect(() => {
    const loadNodes = async () => {
      try {
        const res = await nodesApi.getAll();
        const list = res.data || [];
        setNodes(list);
        if (list.length > 0) {
          setSelectedNodeId(list[0]._id);
        }
      } catch {
        setNodes([]);
      }
    };
    loadNodes();
  }, []);

  const fetchForecasts = useCallback(async () => {
    const fetchWithModelFallback = async (options = {}) => {
      try {
        return await forecastApi.get(horizon, { ...options, horizon });
      } catch (err) {
        if (err instanceof ApiError) {
          const detailsText = JSON.stringify(err.details || {});
          // Rate limiting / 4xx client errors are not model-unavailable — don't
          // retry (a 429 retry only doubles load on an already-throttled path).
          const isClientError = err.status === 429 || (err.status >= 400 && err.status < 500);
          const shouldFallback =
            !isClientError &&
            (err.code === 'MODEL_UNAVAILABLE'
            || detailsText.includes('MODEL_UNAVAILABLE')
            || (err.status === 503 && /error communicating with ai service/i.test(err.message || '')));

          if (shouldFallback) {
            const fallbackData = await forecastApi.get(horizon, { ...options, useDummy: true, horizon });
            if (!fallbackNotifiedRef.current) {
              toast.info('AI model unavailable — showing forecast from fallback mode');
              fallbackNotifiedRef.current = true;
            }
            return fallbackData;
          }
        }
        throw err;
      }
    };

    try {
      setLoading(true);
      setError(null);
      setForecastData([]);
      setNodeForecasts([]);

      if (viewMode === VIEW_MODES.COMPARE) {
        if (nodes.length === 0) {
          setError('No energy nodes found. Add nodes to compare forecasts.');
          return;
        }
        const data = await fetchWithModelFallback({ allNodes: true });
        setNodeForecasts(data.forecasts || []);
        setMeta(data.meta || null);
        return;
      }

      if (viewMode === VIEW_MODES.SINGLE) {
        if (!selectedNodeId) {
          setError('Select a node to view its forecast.');
          return;
        }
        const data = await fetchWithModelFallback({ nodeId: selectedNodeId });
        setForecastData(data.predictions || []);
        setMeta(data.meta || null);
        return;
      }

      const data = await fetchWithModelFallback();
      setForecastData(data.predictions || []);
      setMeta(data.meta || null);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to fetch forecasts';
      setError(msg);
      toast.error(msg);
      setForecastData([]);
      setNodeForecasts([]);
    } finally {
      setLoading(false);
    }
  }, [viewMode, selectedNodeId, nodes.length, horizon, toast]);

  useEffect(() => {
    fetchForecasts();
  }, [fetchForecasts]);

  // Fetch a surplus listing recommendation for the selected node (2.2.5).
  useEffect(() => {
    if (viewMode !== VIEW_MODES.SINGLE || !selectedNodeId) {
      setSurplusRec(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setSurplusLoading(true);
      try {
        const res = await pricingApi.getRecommendation({ nodeId: selectedNodeId });
        if (!cancelled) setSurplusRec(res.data || null);
      } catch {
        if (!cancelled) setSurplusRec(null);
      } finally {
        if (!cancelled) setSurplusLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [viewMode, selectedNodeId]);

  const chartTitle =
    viewMode === VIEW_MODES.COMPARE
      ? 'Per-node forecast comparison'
      : viewMode === VIEW_MODES.SINGLE
        ? meta?.nodeName
          ? `${meta.nodeName} forecast`
          : 'Node forecast'
        : 'Network aggregate forecast';

  return (
    <div className="space-y-4 pb-8">
      <SectionTitle
        title="Forecasts"
        subtitle={`Predicted generation and consumption for the next ${horizon} days. Shaded areas show the uncertainty range.`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="segmented" role="group" aria-label="View">
          {VIEW_OPTIONS.map(([mode, label]) => (
            <button key={mode} type="button" className="segment" aria-pressed={viewMode === mode} onClick={() => setViewMode(mode)}>
              {label}
            </button>
          ))}
        </div>

        {viewMode === VIEW_MODES.SINGLE && (
          <select
            aria-label="Node"
            value={selectedNodeId}
            onChange={(e) => setSelectedNodeId(e.target.value)}
            className="input w-auto max-w-full"
            disabled={nodes.length === 0}
          >
            {nodes.length === 0 ? (
              <option value="">No nodes available</option>
            ) : (
              nodes.map((node) => (
                <option key={node._id} value={node._id}>
                  {node.name} ({node.nodeType})
                </option>
              ))
            )}
          </select>
        )}

        {/* Module 4.3.8 — native multi-horizon toggle (7 / 14 / 30 days) */}
        <div className="segmented" role="group" aria-label="Time range">
          {HORIZON_OPTIONS.map((h) => (
            <button key={h} type="button" className="segment" aria-pressed={horizon === h} onClick={() => setHorizon(h)}>
              {h} days
            </button>
          ))}
        </div>
      </div>

      <section className="panel panel-pad space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="panel-title mr-1">{chartTitle}</h2>
          {meta?.modelScope && <ModelScopeBadge scope={meta.modelScope} />}
          {meta && (
            <span className={`badge ${meta.useDummyData ? 'badge-warning' : 'badge-neutral'}`}>
              {meta.useDummyData ? 'Demo data' : 'Live data'}
            </span>
          )}
        </div>

        {loading ? (
          <div role="status" aria-label="Generating predictions">{chartSkeleton}</div>
        ) : error ? (
          <ErrorState title="Forecast unavailable" message={error} onRetry={fetchForecasts} />
        ) : viewMode === VIEW_MODES.COMPARE ? (
          nodeForecasts.length === 0 ? (
            <Empty title="No forecast data available" description="Add energy nodes to the system to generate per-node forecasts." />
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {nodeForecasts.map((entry) => (
                <div key={entry.nodeId} className="min-w-0 space-y-3">
                  <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-fg">
                    {entry.nodeName}
                    {entry.modelScope && <ModelScopeBadge scope={entry.modelScope} />}
                  </h3>
                  <Suspense fallback={chartSkeleton}>
                    <ForecastChart predictions={entry.predictions} compact bandIdPrefix={`node-${entry.nodeId}`} />
                  </Suspense>
                  <ForecastSummaryCards predictions={entry.predictions} />
                </div>
              ))}
            </div>
          )
        ) : forecastData.length === 0 ? (
          <Empty title="No forecast data available" description="The forecasting service needs energy readings to generate predictions." />
        ) : (
          <>
            <Suspense fallback={chartSkeleton}>
              <ForecastChart predictions={forecastData} bandIdPrefix="main" />
            </Suspense>
            <ForecastSummaryCards predictions={forecastData} />
          </>
        )}
      </section>

      {!loading && !error && viewMode === VIEW_MODES.SINGLE && selectedNodeId && forecastData.length > 0 && (
        <section className="panel panel-pad">
          {surplusLoading ? (
            <p className="text-sm text-muted flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" /> Checking forecast surplus...
            </p>
          ) : surplusRec ? (
            <div className="space-y-3">
              <h2 className="panel-title">Listing suggestion</h2>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm tabular-nums">
                <div><dt className="text-13 text-muted">Forecast surplus</dt><dd className="text-fg">{surplusRec.surplus.totalSurplusKwh} kWh</dd></div>
                <div><dt className="text-13 text-muted">Peak surplus</dt><dd className="text-fg">{surplusRec.surplus.peakSurplusKw} kW</dd></div>
                <div><dt className="text-13 text-muted">Suggested unit price</dt><dd className="text-fg">{surplusRec.unitPriceCc} CC/kWh</dd></div>
                <div><dt className="text-13 text-muted">Suggested total</dt><dd className="text-fg">{surplusRec.totalPriceCc} CC</dd></div>
              </dl>
              {surplusRec.eligible ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Link to="/trading" className="btn btn-primary">List this surplus</Link>
                  <span className="text-xs text-muted">{surplusRec.disclaimer}</span>
                </div>
              ) : (
                <p className="text-13 text-warning-text">Not recommended right now: {surplusRec.reasons.join('; ')}</p>
              )}
            </div>
          ) : (
            <p className="text-13 text-muted">No surplus recommendation available for this node.</p>
          )}
        </section>
      )}
    </div>
  );
};

export default Forecasts;
