import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  RefreshCw,
  Zap,
  Boxes,
  Link2,
  Link2Off,
  Gauge,
  Hash,
  Activity,
  Clock,
  ShieldOff,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import { StatBlock } from '../../components/kit/StatBlock';
import SectionTitle from '../../components/ui/SectionTitle';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../utils/api';
import { canMutate } from '../../utils/adminNav';
import { useVisibilityPolling } from '../../hooks/useVisibilityPolling';
import { timeAgo, formatDateTime } from '../../utils/adminFormat';

const POLL_MS = 25000;

const SyncStatus = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const mutate = canMutate(currentUser);

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [forceLoading, setForceLoading] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const mounted = useRef(true);

  const loadStatus = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await adminApi.getSyncStatus();
      if (!mounted.current) return;
      setStatus(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      if (!mounted.current) return;
      setStatus({ connected: false, error: err.message });
    } finally {
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadStatus();
    return () => {
      mounted.current = false;
    };
  }, [loadStatus]);

  useVisibilityPolling(loadStatus, POLL_MS, autoRefresh);

  const handleForceSync = async () => {
    setForceLoading(true);
    try {
      const res = await adminApi.forceSync();
      const result = res.data || {};
      toast.success(`Sync complete — ${result.indexed ?? 0} event(s) indexed`);
      await loadStatus();
    } catch (err) {
      toast.error(err.message || 'Force sync failed');
    } finally {
      setForceLoading(false);
    }
  };

  const connected = status?.connected;
  const healthy = status?.isSyncHealthy;
  const lag = status?.syncLagBlocks;
  const syncHealth = status?.syncHealth;

  // Human-readable cause of a degraded sync. `syncReason` is produced by
  // blockchainSyncService.getChainStatus() so the UI no longer has to guess
  // between "RPC unreachable" and "indexer not keeping up".
  const SYNC_REASON_LABELS = {
    ok: 'Indexer is keeping up with the chain head.',
    lagging: 'Indexer is running but falling behind the chain head.',
    stalled: 'Background sync job is failing or has not completed recently.',
    never_synced: 'No blocks have been indexed yet (first run or reset cursor).',
    rpc_error: 'RPC provider is unreachable or erroring.',
    not_configured: 'ENERGY_TRADING_ADDRESS is not configured on the backend.',
  };
  const reasonLabel = status?.syncReason
    ? SYNC_REASON_LABELS[status.syncReason] || status.syncReason
    : null;

  const overallTone = !connected
    ? { label: 'Disconnected', cls: 'text-danger-text bg-danger-soft border-danger-line' }
    : healthy
      ? { label: 'Healthy', cls: 'text-success-text bg-success-soft border-success-line' }
      : { label: 'Degraded', cls: 'text-warning-text bg-warning-soft border-warning-line' };

  return (
    <div className="space-y-6 pb-8 w-full">
      <SectionTitle
        title="Sync status"
        subtitle="Blockchain indexer health and control"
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
              onClick={loadStatus}
              disabled={refreshing}
              className="btn btn-secondary btn-sm"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        }
      />

      {!mutate && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-info-soft border border-info-line text-info-text text-sm">
          <ShieldOff size={16} className="flex-shrink-0" />
          You have read-only access. Force sync is restricted to admins.
        </div>
      )}

      {/* Overall status banner */}
      <div className={`flex items-center justify-between gap-3 p-4 rounded-md border ${overallTone.cls}`}>
        <div className="flex items-center gap-3">
          {connected ? <Link2 size={16} /> : <Link2Off size={16} />}
          <div>
            <p className="text-sm font-semibold">{overallTone.label}</p>
            <p className="text-xs opacity-80">
              {connected
                ? `${status.chainName || 'Blockchain'} · chainId ${status.chainId ?? '—'}`
                : status?.error || 'Unable to reach the blockchain provider.'}
            </p>
            {!healthy && reasonLabel && (
              <p className="text-xs opacity-90 mt-1">
                Reason: <span className="font-semibold">{status.syncReason}</span> — {reasonLabel}
              </p>
            )}
          </div>
        </div>
        {mutate && (
          <button
            type="button"
            onClick={handleForceSync}
            disabled={forceLoading || !connected}
            className="btn btn-primary"
          >
            {forceLoading ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
            Force sync
          </button>
        )}
      </div>

      {/* Stat cards */}
      {loading && !status ? null : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
          <StatCard icon={Boxes} label="Head block" value={connected ? (status.blockNumber?.toLocaleString() ?? '—') : '—'} />
          <StatCard
            icon={Hash}
            label="Last synced"
            value={connected ? (status.lastSyncedBlock?.toLocaleString() ?? '0') : '—'}
          />
          <StatCard
            icon={Gauge}
            label="Sync lag"
            value={lag != null ? `${lag.toLocaleString()} blocks` : '—'}
            tone={lag != null && lag > 50 ? 'warn' : 'default'}
          />
          <StatCard icon={TrendingUp} label="Trades indexed" value={connected ? (status.tradeCount?.toLocaleString() ?? '0') : '—'} />
          <StatCard icon={Hash} label="Next listing ID" value={connected ? (status.nextListingId?.toLocaleString() ?? '—') : '—'} />
          <StatCard
            icon={Clock}
            label="Last sync run"
            value={status?.lastSync?.at ? timeAgo(status.lastSync.at) : 'Never'}
            sub={status?.lastSync?.status ? `Status: ${status.lastSync.status}` : undefined}
          />
          <StatCard
            icon={Zap}
            label="Last sync indexed"
            value={status?.lastSync?.indexed != null ? String(status.lastSync.indexed) : '—'}
          />
        </div>
      )}

      {/* Last sync detail */}
      {status?.lastSync && (
        <div className="panel panel-pad">
          <h2 className="text-sm font-semibold text-fg mb-4 flex items-center gap-2">
            <Activity size={16} className="text-muted" /> Last sync details
          </h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
            <DetailRow label="Status" value={status.lastSync.status || '—'} />
            <DetailRow label="Message" value={status.lastSync.message || '—'} />
            <DetailRow label="Events indexed" value={String(status.lastSync.indexed ?? 0)} />
            <DetailRow label="Synced to block" value={String(status.lastSync.lastSyncedBlock ?? 0)} />
            <DetailRow label="Completed at" value={status.lastSync.at ? formatDateTime(status.lastSync.at) : '—'} />
            {syncHealth && (
              <>
                <DetailRow
                  label="Consecutive failures"
                  value={String(syncHealth.consecutiveFailures ?? 0)}
                />
                <DetailRow
                  label="Last successful run"
                  value={syncHealth.lastSuccessAt ? formatDateTime(syncHealth.lastSuccessAt) : 'Never'}
                />
                <DetailRow
                  label="Last failure"
                  value={syncHealth.lastFailureAt ? formatDateTime(syncHealth.lastFailureAt) : '—'}
                />
                <DetailRow label="Last failure message" value={syncHealth.lastFailureMessage || '—'} />
              </>
            )}
          </dl>
        </div>
      )}

      {lastUpdated && (
        <p className="text-xs text-muted mt-4 text-center">
          Last updated {timeAgo(lastUpdated)}{autoRefresh ? ' · auto-refreshing every 15s' : ''}
        </p>
      )}
    </div>
  );
};

const StatCard = ({ label, value, sub, tone = 'default' }) => (
  <div className="panel">
    <StatBlock label={label} value={value} note={sub} tone={tone === 'warn' ? 'warning' : undefined} />
  </div>
);

const DetailRow = ({ label, value }) => (
  <div className="flex items-center justify-between gap-4 py-2 border-b border-line last:border-0">
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="text-sm text-fg font-medium text-right truncate max-w-[60%]" title={value}>{value}</dd>
  </div>
);

export default SyncStatus;
