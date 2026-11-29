import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyticsApi } from '../../utils/api';
import { useSocketEvent } from '../../context/SocketContext';
import { SOCKET_EVENTS } from '../../constants/socketEvents';
import { StatBlock, StatGrid } from '../kit/StatBlock';
import { Empty, ErrorState, Skeleton } from '../kit/States';

/**
 * Energy / carbon flow Sankey — Module 9.1.
 *
 * Self-contained card: fetches `/analytics/energy-flow`, owns the time-window
 * toggle, and re-fetches on blockchain events (`refreshKey`/socket). Renders a
 * dependency-free SVG Sankey (wallet → wallet flows) so no new chart lib is
 * bundled. Left column = net exporters (producers), middle = hubs, right = net
 * importers (consumers); kWh links use the primary chart colour, carbon-credit links a second one.
 */

const WINDOWS = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
];

const NODE_COLORS = {
  producer: 'var(--chart-1)',
  consumer: 'var(--chart-2)',
  prosumer: 'var(--chart-4)',
};
const LINK_COLORS = { kWh: 'var(--chart-1)', CC: 'var(--chart-5)' };

const shortAddr = (a) => {
  const s = String(a || '');
  return s.length > 10 ? `${s.slice(0, 6)}…${s.slice(-4)}` : s;
};

const fmt = (n, digits = 2) =>
  Number.isFinite(Number(n)) ? Number(n).toLocaleString(undefined, { maximumFractionDigits: digits }) : '0';

/**
 * Pure layout: map abstract nodes/links to SVG geometry. Exported for tests.
 */
export function layoutSankey(nodes, links, geom = {}) {
  const W = geom.width || 960;
  const H = geom.height || 460;
  const padX = geom.padX || 90;
  const padY = geom.padY || 24;
  const barW = geom.barWidth || 14;
  const gap = geom.gap || 10;
  const minBar = geom.minBar || 8;
  const maxThickness = geom.maxThickness || 26;

  const layerX = { 0: padX, 1: W / 2, 2: W - padX };
  const availH = H - padY * 2;

  const byLayer = { 0: [], 1: [], 2: [] };
  for (const n of nodes) {
    const layer = [0, 1, 2].includes(n.layer) ? n.layer : 1;
    byLayer[layer].push(n);
  }

  const totalOf = (n) => (Number(n.outValue) || 0) + (Number(n.inValue) || 0);
  const grandMax = Math.max(1, ...nodes.map(totalOf));

  // Position each node bar within its layer column.
  const pos = new Map();
  for (const layer of [0, 1, 2]) {
    const items = byLayer[layer].sort((a, b) => totalOf(b) - totalOf(a));
    const rawHeights = items.map((n) => Math.max(minBar, (totalOf(n) / grandMax) * availH));
    const sumRaw = rawHeights.reduce((s, h) => s + h, 0) + Math.max(0, items.length - 1) * gap;
    const scale = sumRaw > availH ? availH / sumRaw : 1;
    let y = padY;
    items.forEach((n, i) => {
      const h = Math.max(minBar, rawHeights[i] * scale);
      pos.set(n.id, { x: layerX[layer] - barW / 2, y0: y, y1: y + h, height: h });
      y += h + gap;
    });
  }

  // Max link value → stroke thickness scale.
  const maxLink = Math.max(1, ...links.map((l) => Number(l.value) || 0));

  // Cursors per node for stacking outgoing/incoming endpoints.
  const outCursor = new Map();
  const inCursor = new Map();
  for (const id of pos.keys()) {
    outCursor.set(id, 0);
    inCursor.set(id, 0);
  }

  const positionedLinks = links
    .map((l) => {
      const s = pos.get(l.source);
      const t = pos.get(l.target);
      if (!s || !t) return null;
      const thickness = Math.max(0.8, ((Number(l.value) || 0) / maxLink) * maxThickness);

      const sy = s.y0 + outCursor.get(l.source) + thickness / 2;
      outCursor.set(l.source, outCursor.get(l.source) + thickness);

      const ty = t.y0 + inCursor.get(l.target) + thickness / 2;
      inCursor.set(l.target, inCursor.get(l.target) + thickness);

      const sx = s.x + barW;
      const tx = t.x;
      const cx = sx + (tx - sx) / 2;
      const d = `M ${sx},${sy} C ${cx},${sy} ${cx},${ty} ${tx},${ty}`;
      return { ...l, d, thickness, color: LINK_COLORS[l.unit] || 'var(--chart-3)' };
    })
    .filter(Boolean);

  const positionedNodes = nodes
    .map((n) => {
      const p = pos.get(n.id);
      if (!p) return null;
      return { ...n, ...p };
    })
    .filter(Boolean);

  return { nodes: positionedNodes, links: positionedLinks, width: W, height: H, barW };
}

const FlowTooltip = ({ children }) => <title>{children}</title>;

const LegendDot = ({ color, label }) => (
  <span className="inline-flex items-center gap-2 text-xs text-muted">
    <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: color }} />
    {label}
  </span>
);

const EnergyFlowSankey = ({ refreshKey = 0 }) => {
  const [windowSel, setWindowSel] = useState('7d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (w) => {
    setLoading(true);
    setError(null);
    try {
      const res = await analyticsApi.getEnergyFlow(w);
      setData(res?.data || null);
    } catch (err) {
      setError(err?.message || 'Failed to load energy flow');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(windowSel);
  }, [windowSel, load, refreshKey]);

  // Module 9.6 — refresh on live trade activity. A purchase fires both
  // `tradeExecuted` and `blockchainEvent`, so debounce (rather than bind two
  // eager fetches) to coalesce a burst into a single analytics request. This
  // also caps the request rate if a sync pass emits a flood of events.
  const refreshTimer = useRef(null);
  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      load(windowSel);
    }, 700);
  }, [load, windowSel]);

  useEffect(() => () => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
  }, []);

  useSocketEvent(SOCKET_EVENTS.SERVER.BLOCKCHAIN_EVENT, scheduleRefresh);
  useSocketEvent(SOCKET_EVENTS.SERVER.TRADE_EXECUTED, scheduleRefresh);

  const layout = useMemo(() => {
    if (!data?.nodes?.length || !data?.links?.length) return null;
    return layoutSankey(data.nodes, data.links);
  }, [data]);

  const summary = data?.summary || {};
  const hasData = !!layout && layout.links.length > 0;

  return (
    <section className="panel panel-pad">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="panel-title">Energy flow</h2>
          <p className="panel-desc">Who exported and imported energy and carbon credits between wallets.</p>
        </div>
        <div className="segmented" role="group" aria-label="Time window">
          {WINDOWS.map((w) => (
            <button key={w.value} type="button" className="segment" aria-pressed={windowSel === w.value} onClick={() => setWindowSel(w.value)}>
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {data && (
        <StatGrid className="mb-4">
          <StatBlock label="Energy traded" value={`${fmt(summary.totalEnergyKwh)} kWh`} />
          <StatBlock
            label="Verified"
            value={`${fmt(summary.verifiedEnergyKwh)} kWh`}
            note={summary.totalEnergyKwh > 0 ? `${Math.round((summary.verifiedEnergyKwh / summary.totalEnergyKwh) * 100)}% of traded` : undefined}
          />
          <StatBlock label="Carbon moved" value={`${fmt(summary.totalCarbonCc)} CC`} />
          <StatBlock
            label={data.scope === 'wallet' ? 'Your net generation' : 'Wallets'}
            value={data.scope === 'wallet' ? `${fmt(summary.netGenerationKwh)} kWh` : `${summary.nodeCount || 0}`}
          />
        </StatGrid>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3">
        <LegendDot color={LINK_COLORS.kWh} label="Energy (kWh)" />
        <LegendDot color={LINK_COLORS.CC} label="Carbon credits (CC)" />
        <LegendDot color={NODE_COLORS.producer} label="Producer" />
        <LegendDot color={NODE_COLORS.consumer} label="Consumer" />
        <LegendDot color={NODE_COLORS.prosumer} label="Prosumer" />
      </div>

      {loading && !data ? (
        <Skeleton className="h-48 w-full" />
      ) : error ? (
        <ErrorState title="Could not load energy flow" message={error} onRetry={() => load(windowSel)} />
      ) : hasData ? (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="w-full h-auto"
            style={{ minWidth: 520, maxHeight: 460 }}
            role="img"
            aria-label="Energy and carbon flow diagram"
          >
            {layout.links.map((l, i) => (
              <path
                key={`${l.source}-${l.target}-${l.unit}-${i}`}
                d={l.d}
                fill="none"
                stroke={l.color}
                strokeWidth={l.thickness}
                strokeOpacity={0.32}
              >
                <FlowTooltip>
                  {`${shortAddr(l.source)} → ${shortAddr(l.target)}: ${fmt(l.value, 2)} ${l.unit} (${l.trades || 0} trade${(l.trades || 0) === 1 ? '' : 's'})`}
                </FlowTooltip>
              </path>
            ))}
            {layout.nodes.map((n) => (
              <g key={n.id}>
                <rect
                  x={n.x}
                  y={n.y0}
                  width={layout.barW}
                  height={Math.max(2, n.height)}
                  rx={3}
                  fill={NODE_COLORS[n.type] || 'var(--chart-3)'}
                >
                  <FlowTooltip>
                    {`${n.name} (${n.type}) · out ${fmt(n.outValue)} · in ${fmt(n.inValue)}`}
                  </FlowTooltip>
                </rect>
                <text
                  x={n.layer === 2 ? n.x - 8 : n.x + layout.barW + 8}
                  y={(n.y0 + n.y1) / 2 + 3}
                  textAnchor={n.layer === 2 ? 'end' : 'start'}
                  className="fill-muted"
                  style={{ fontSize: 11, fontFamily: 'ui-monospace, monospace' }}
                >
                  {n.name}
                </text>
              </g>
            ))}
          </svg>
        </div>
      ) : (
        <Empty
          title="No trades in this window"
          description={data?.scope === 'wallet' ? 'List or buy energy to see your flow.' : 'Marketplace trades appear here once they settle.'}
        />
      )}
    </section>
  );
};

export default EnergyFlowSankey;
