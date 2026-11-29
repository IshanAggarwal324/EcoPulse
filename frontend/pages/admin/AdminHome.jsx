import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Users as UsersIcon,
  Server,
  ArrowRightLeft,
  FileText,
  RefreshCw,
  ScrollText,
  Activity,
  CheckCircle2,
  XCircle,
  Loader2,
  Gauge,
  Database,
} from 'lucide-react';
import SectionTitle from '../../components/ui/SectionTitle';
import RoleBadge from '../../components/admin/RoleBadge';
import { useAuth } from '../../context/AuthContext';
import { adminApi } from '../../utils/api';
import { canMutate } from '../../utils/adminNav';

const MODULE_CARDS = [
  {
    to: '/admin/users',
    label: 'Users',
    description: 'Roles, bans, and account management',
    icon: UsersIcon,
  },
  {
    to: '/admin/nodes',
    label: 'Nodes',
    description: 'Energy node inventory and status',
    icon: Server,
  },
  {
    to: '/admin/trades',
    label: 'Trades',
    description: 'On-chain trade history and explorer links',
    icon: ArrowRightLeft,
  },
  {
    to: '/admin/report-jobs',
    label: 'Report jobs',
    description: 'Report generation queue and retries',
    icon: FileText,
  },
  {
    to: '/admin/sync',
    label: 'Sync status',
    description: 'Blockchain indexer health and force sync',
    icon: RefreshCw,
  },
  {
    to: '/admin/simulator',
    label: 'Simulator',
    description: 'Grid profiles, schedules, and failure modes',
    icon: Gauge,
  },
  {
    to: '/admin/ingestion',
    label: 'Ingestion',
    description: 'Mode, telemetry sources, and backfill',
    icon: Database,
  },
  {
    to: '/admin/audit-logs',
    label: 'Audit logs',
    description: 'Immutable operational trail',
    icon: ScrollText,
  },
  {
    to: '/admin/health',
    label: 'System health',
    description: 'AI, GenAI, MongoDB & Sepolia probes',
    icon: Activity,
  },
];

const SyncBadge = ({ status }) => {
  if (status === 'loading') {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-muted">
        <Loader2 size={14} className="animate-spin" /> Checking…
      </span>
    );
  }
  if (status === 'ok') {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-success-text">
        <CheckCircle2 size={14} /> Connected
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-2 text-xs text-danger-text">
        <XCircle size={14} /> Unreachable
      </span>
    );
  }
  return null;
};

const AdminHome = () => {
  const { user } = useAuth();
  const [syncState, setSyncState] = useState('loading');
  const [syncData, setSyncData] = useState(null);
  const mounted = useRef(true);

  const checkSync = useCallback(async () => {
    setSyncState('loading');
    try {
      const res = await adminApi.getSyncStatus();
      if (!mounted.current) return;
      setSyncData(res.data);
      setSyncState('ok');
    } catch {
      if (!mounted.current) return;
      setSyncData(null);
      setSyncState('error');
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    checkSync();
    return () => {
      mounted.current = false;
    };
  }, [checkSync]);

  const mutate = canMutate(user);

  return (
    <div className="space-y-6 pb-8 w-full">
      <SectionTitle
        title="Admin overview"
        subtitle="Operations for EcoPulse"
        action={<RoleBadge role={user?.role} />}
      />

      <p className="text-13 text-muted break-all">
        Signed in as {user?.email}. {mutate ? 'Full access.' : 'Read-only access.'}
      </p>

      <section className="panel panel-pad">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-secondary flex items-center gap-2">
            <RefreshCw size={16} className="text-muted" /> Blockchain sync
          </h2>
          <SyncBadge status={syncState} />
        </div>
        {syncState === 'ok' && syncData ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Metric label="Chain" value={syncData.chainName || syncData.chainId || '—'} />
            <Metric label="Block" value={syncData.blockNumber ?? '—'} />
            <Metric label="Last synced" value={syncData.lastSyncedBlock ?? '—'} />
            <Metric
              label="Lag"
              value={syncData.syncLagBlocks != null ? `${syncData.syncLagBlocks} blocks` : '—'}
            />
          </div>
        ) : (
          <p className="text-sm text-muted">
            {syncState === 'error'
              ? 'Unable to reach the sync service. The backend may be offline.'
              : 'Reading indexer status…'}
          </p>
        )}
        <button
          type="button"
          onClick={checkSync}
          disabled={syncState === 'loading'}
          className="btn btn-secondary btn-sm mt-3"
        >
          Refresh
        </button>
      </section>

      <ul className="panel divide-y divide-line">
        {MODULE_CARDS.map(({ to, label, description, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex items-center gap-3 px-4 py-3 hover:bg-sunken transition-colors">
              <Icon className="text-muted shrink-0" size={16} />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-fg">{label}</span>
                <span className="block text-13 text-muted">{description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Metric = ({ label, value }) => (
  <div>
    <p className="text-xs text-muted mb-1">{label}</p>
    <p className="text-sm font-semibold text-fg truncate">{value}</p>
  </div>
);

export default AdminHome;
