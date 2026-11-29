import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Activity,
  RefreshCw,
  Database,
  BrainCircuit,
  Sparkles,
  Boxes,
  Server,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Timer,
  Gauge,
} from 'lucide-react';
import SectionTitle from '../../components/ui/SectionTitle';
import PageLoader from '../../components/ui/PageLoader';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../utils/api';
import { useVisibilityPolling } from '../../hooks/useVisibilityPolling';
import { timeAgo, formatDateTime } from '../../utils/adminFormat';

const POLL_MS = 45000;

const STATUS_TONE = {
  up: {
    pill: 'bg-success-soft border-success-line text-success-text',
    icon: 'bg-success-soft text-success-text',
    dot: 'bg-success',
    label: 'Operational',
  },
  degraded: {
    pill: 'bg-warning-soft border-warning-line text-warning-text',
    icon: 'bg-warning-soft text-warning-text',
    dot: 'bg-warning',
    label: 'Degraded',
  },
  down: {
    pill: 'bg-danger-soft border-danger-line text-danger-text',
    icon: 'bg-danger-soft text-danger-text',
    dot: 'bg-danger',
    label: 'Down',
  },
};

const OVERALL_TONE = {
  healthy: {
    cls: 'text-success-text bg-success-soft border-success-line',
    label: 'All systems operational',
    Icon: CheckCircle2,
  },
  degraded: {
    cls: 'text-warning-text bg-warning-soft border-warning-line',
    label: 'Degraded performance',
    Icon: AlertTriangle,
  },
  down: {
    cls: 'text-danger-text bg-danger-soft border-danger-line',
    label: 'Critical outage',
    Icon: XCircle,
  },
};

const COMPONENTS = [
  { key: 'mongodb', label: 'MongoDB', icon: Database },
  { key: 'aiService', label: 'AI Service', icon: BrainCircuit },
  { key: 'genaiService', label: 'GenAI Service', icon: Sparkles },
  { key: 'blockchain', label: 'Blockchain', icon: Boxes },
  { key: 'backend', label: 'Backend', icon: Server },
  { key: 'simulator', label: 'Simulator', icon: Gauge },
];

const tone = (status) => STATUS_TONE[status] || STATUS_TONE.down;

const latencyLabel = (ms) => (ms != null && ms > 0 ? `${Math.round(ms)}ms` : null);

const componentSub = (key, probe) => {
  const d = probe?.details || {};
  if (key === 'mongodb') {
    return [d.host, d.name].filter(Boolean).join(' · ') || 'Connected';
  }
  if (key === 'aiService' || key === 'genaiService') {
    const bits = [d.url, d.model_loaded != null ? `model: ${d.model_loaded}` : null, d.gemini_status ? `gemini: ${d.gemini_status}` : null];
    return bits.filter(Boolean).join(' · ') || 'Reachable';
  }
  if (key === 'blockchain') {
    return [d.chainName, d.syncLagBlocks != null ? `${d.syncLagBlocks} blocks behind` : null]
      .filter(Boolean)
      .join(' · ') || (probe?.status === 'down' ? 'Unreachable' : 'Synced');
  }
  if (key === 'backend') {
    return d.uptimeLabel ? `Uptime ${d.uptimeLabel}` : 'Running';
  }
  if (key === 'simulator') {
    if (!d.embedded) return 'CLI mode (not embedded)';
    if (!d.enabled) return 'Disabled by config';
    if (d.running) {
      return `${d.nodes ?? 0} nodes · ${d.ticks ?? 0} ticks`;
    }
    return 'Not running';
  }
  return '—';
};

const Health = () => {
  const toast = useToast();

  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const mounted = useRef(true);

  const loadHealth = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await adminApi.getSystemHealth();
      if (!mounted.current) return;
      setHealth(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      if (!mounted.current) return;
      setHealth({ overall: 'down', error: err.message });
      toast.error(err.message || 'Failed to load system health');
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [toast]);

  useEffect(() => {
    mounted.current = true;
    loadHealth();
    return () => {
      mounted.current = false;
    };
  }, [loadHealth]);

  useVisibilityPolling(loadHealth, POLL_MS, autoRefresh);

  if (loading && !health) {
    return (
      <div className="space-y-6 pb-8 w-full">
        <SectionTitle title="System health" subtitle="Unified service probes" />
        <PageLoader message="Probing services…" />
      </div>
    );
  }

  const overall = health?.overall || 'down';
  const overallCfg = OVERALL_TONE[overall] || OVERALL_TONE.down;
  const components = health?.components || {};
  const blockchain = components.blockchain?.details || {};
  const backend = components.backend?.details || {};
  const lastSync = blockchain.lastSync || {};

  return (
    <div className="space-y-6 pb-8 w-full">
      <SectionTitle
        title="System health"
        subtitle="Unified probes for MongoDB, AI, GenAI, blockchain sync, and backend"
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className="btn btn-secondary btn-sm"
              aria-pressed={autoRefresh}
              title="Toggle auto-refresh"
            >
              <Activity size={14} />
              {autoRefresh ? 'Live' : 'Paused'}
            </button>
            <button
              type="button"
              onClick={loadHealth}
              disabled={refreshing}
              className="btn btn-secondary btn-sm"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        }
      />

      {/* Overall status banner */}
      <div className={`flex items-center gap-3 p-4 rounded-md border ${overallCfg.cls}`}>
        <overallCfg.Icon size={16} className="flex-shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{overallCfg.label}</p>
          <p className="text-xs opacity-80 truncate">
            {health?.error
              ? health.error
              : `Checked ${health?.checkedAt ? formatDateTime(health.checkedAt) : '—'}`}
          </p>
        </div>
      </div>

      {/* Component grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {COMPONENTS.map(({ key, label, icon: Icon }) => {
          const probe = components[key] || { status: 'down' };
          const t = tone(probe.status);
          const lat = latencyLabel(probe.latencyMs);
          const sub = componentSub(key, probe);
          return (
            <div key={key} className="panel panel-pad">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2 rounded-sm flex-shrink-0 ${t.icon}`}>
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-fg truncate">{label}</p>
                    <p className="text-xs text-muted truncate">{sub}</p>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-semibold border flex-shrink-0 ${t.pill}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${t.dot}`} />
                  {t.label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                {lat ? (
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <Timer size={14} /> {lat}
                  </span>
                ) : (
                  <span />
                )}
                {probe.error && (
                  <span className="text-xs text-danger-text truncate text-right" title={probe.error}>
                    {probe.error}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Blockchain detail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel panel-pad">
          <h2 className="text-sm font-semibold text-fg mb-4 flex items-center gap-2">
            <Boxes size={16} className="text-muted" /> Blockchain sync
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
            <DetailRow label="Chain" value={blockchain.chainName || '—'} />
            <DetailRow label="Chain ID" value={blockchain.chainId != null ? String(blockchain.chainId) : '—'} />
            <DetailRow label="Head block" value={blockchain.blockNumber?.toLocaleString() ?? '—'} />
            <DetailRow label="Last synced" value={blockchain.lastSyncedBlock?.toLocaleString() ?? '—'} />
            <DetailRow
              label="Sync lag"
              value={blockchain.syncLagBlocks != null ? `${blockchain.syncLagBlocks.toLocaleString()} blocks` : '—'}
              tone={blockchain.syncLagBlocks > 50 ? 'warn' : 'default'}
            />
            <DetailRow label="Trades indexed" value={blockchain.tradeCount?.toLocaleString() ?? '—'} />
            <DetailRow label="RPC host" value={blockchain.rpcHost || '—'} />
            <DetailRow label="Last sync run" value={lastSync.at ? timeAgo(lastSync.at) : 'Never'} />
          </dl>
        </div>

        {/* Backend detail */}
        <div className="panel panel-pad">
          <h2 className="text-sm font-semibold text-fg mb-4 flex items-center gap-2">
            <Server size={16} className="text-muted" /> Backend process
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
            <DetailRow label="Uptime" value={backend.uptimeLabel || '—'} />
            <DetailRow label="Node version" value={backend.nodeVersion || '—'} />
            <DetailRow
              label="RSS memory"
              value={backend.memory ? `${backend.memory.rssMb} MB` : '—'}
            />
            <DetailRow
              label="Heap used"
              value={backend.memory ? `${backend.memory.heapUsedMb} / ${backend.memory.heapTotalMb} MB` : '—'}
            />
            <DetailRow label="Platform" value={backend.platform || '—'} />
            <DetailRow label="PID" value={backend.pid != null ? String(backend.pid) : '—'} />
            <DetailRow
              label="External mem"
              value={backend.memory ? `${backend.memory.externalMb} MB` : '—'}
            />
            <DetailRow label="Last checked" value={components.backend?.checkedAt ? timeAgo(components.backend.checkedAt) : '—'} />
          </dl>
        </div>
      </div>

      {/* Legend + last updated */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-6">
        <div className="flex items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-success" /> Operational</span>
          <span className="inline-flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-warning" /> Degraded</span>
          <span className="inline-flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-danger" /> Down</span>
        </div>
        {lastUpdated && (
          <p className="text-xs text-muted">
            Last updated {timeAgo(lastUpdated)}{autoRefresh ? ' · auto-refreshing every 30s' : ''}
          </p>
        )}
      </div>
    </div>
  );
};

const DetailRow = ({ label, value, tone: rowTone = 'default' }) => (
  <div className="flex items-center justify-between gap-4 py-2 border-b border-line last:border-0">
    <dt className="text-xs text-muted">{label}</dt>
    <dd
      className={`text-sm font-medium text-right truncate max-w-[60%] ${
        rowTone === 'warn' ? 'text-warning-text' : 'text-fg'
      }`}
      title={value}
    >
      {value}
    </dd>
  </div>
);

export default Health;
