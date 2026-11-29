import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  FileText,
  RefreshCw,
  ShieldOff,
  RotateCw,
  Mail,
  MessageSquare,
  Clock,
} from 'lucide-react';
import SectionTitle from '../../components/ui/SectionTitle';
import { Empty } from '../../components/kit/States';
import PageLoader from '../../components/ui/PageLoader';
import Pagination from '../../components/admin/Pagination';
import RetryCard from '../../components/admin/RetryCard';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import {
  StatusPill,
  PERIOD_LABELS,
  SCOPE_LABELS,
  DELIVERY_LABELS,
  formatDateTime,
  timeAgo,
} from '../../utils/adminFormat';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../utils/api';
import { canMutate } from '../../utils/adminNav';

const LIMIT = 20;

const ReportJobs = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const mutate = canMutate(currentUser);

  const [data, setData] = useState({ jobs: [], meta: { page: 1, limit: LIMIT, total: 0, pages: 1 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [retryTarget, setRetryTarget] = useState(null);
  const [retryLoading, setRetryLoading] = useState(false);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const params = { page, limit: LIMIT };
        if (statusFilter) params.status = statusFilter;
        if (deliveryFilter) params.delivery = deliveryFilter;
        if (periodFilter) params.period = periodFilter;
        const res = await adminApi.listReportJobs(params);
        if (!active) return;
        setData({
          jobs: res.data || [],
          meta: res.meta || { page, limit: LIMIT, total: 0, pages: 1 },
        });
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Failed to load report jobs');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [page, statusFilter, deliveryFilter, periodFilter, reloadKey]);

  const handleRetryConfirm = async () => {
    if (!retryTarget) return;
    setRetryLoading(true);
    try {
      const res = await adminApi.retryReportJob(retryTarget._id);
      toast.success(res.data?.message || 'Report email re-sent');
      setRetryTarget(null);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Retry failed');
    } finally {
      setRetryLoading(false);
    }
  };

  const hasFilters = statusFilter || deliveryFilter || periodFilter;
  const clearFilters = () => {
    setStatusFilter('');
    setDeliveryFilter('');
    setPeriodFilter('');
    setPage(1);
  };

  const selectClass = 'input w-auto';
  const meta = data.meta || {};

  return (
    <div className="space-y-6 pb-8 w-full">
      <SectionTitle
        title="Report jobs"
        subtitle="Report generation queue and delivery"
        action={
          <span className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-sunken border border-line text-muted text-xs font-medium">
            <FileText size={14} />
            {meta.total ?? 0} total
          </span>
        }
      />

      {!mutate && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-info-soft border border-info-line text-info-text text-sm">
          <ShieldOff size={16} className="flex-shrink-0" />
          You have read-only access. Retries are restricted to admins.
        </div>
      )}

      <div className="panel panel-pad mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <select aria-label="Filter by status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className={selectClass}>
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
          </select>
          <select aria-label="Filter by delivery" value={deliveryFilter} onChange={(e) => { setDeliveryFilter(e.target.value); setPage(1); }} className={selectClass}>
            <option value="">All delivery</option>
            <option value="chat">Chat</option>
            <option value="email">Email</option>
          </select>
          <select aria-label="Filter by period" value={periodFilter} onChange={(e) => { setPeriodFilter(e.target.value); setPage(1); }} className={selectClass}>
            <option value="">All periods</option>
            {Object.entries(PERIOD_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="btn btn-secondary"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {error && data.jobs.length > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-danger-soft border border-danger-line text-danger-text text-sm">
          <AlertCircle size={16} className="flex-shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <PageLoader message="Loading report jobs…" />
      ) : data.jobs.length === 0 && error ? (
        <RetryCard message={error} onRetry={refresh} />
      ) : data.jobs.length === 0 ? (
        <div className="panel panel-pad">
          <Empty
            title={hasFilters ? 'No matching report jobs' : 'No report jobs yet'}
            description={hasFilters ? 'Try adjusting your filters.' : 'Generated reports will appear here.'}
          />
        </div>
      ) : (
        <div className="panel panel-pad overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col" className="hidden md:table-cell">Report</th>
                  <th scope="col">Delivery</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="hidden lg:table-cell">Sent</th>
                  <th scope="col" className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.jobs.map((j) => {
                  const user = j.userId || {};
                  const canRetry = mutate && j.status === 'failed' && j.delivery === 'email';
                  return (
                    <tr key={j._id}>
                      <td>
                        <div className="min-w-0">
                          <p className="font-medium text-fg truncate">{user.name || 'Unknown user'}</p>
                          <p className="text-xs text-muted truncate">{user.email || '—'}</p>
                        </div>
                      </td>
                      <td className="hidden md:table-cell">
                        <p className="text-secondary text-xs">{PERIOD_LABELS[j.period] || j.period}</p>
                        <p className="text-muted text-xs">{SCOPE_LABELS[j.scope] || j.scope}</p>
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-1 text-xs text-secondary">
                          {j.delivery === 'email' ? <Mail size={14} className="text-muted" /> : <MessageSquare size={14} className="text-muted" />}
                          {DELIVERY_LABELS[j.delivery] || j.delivery}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-col gap-1">
                          <StatusPill value={j.status} />
                          {j.status === 'failed' && j.error && (
                            <span className="text-xs text-danger-text max-w-[180px] truncate" title={j.error}>
                              {j.error}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="hidden lg:table-cell" title={j.sentAt || j.createdAt || undefined}>
                        {j.status === 'sent' && j.sentAt ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock size={14} className="text-muted" />
                            {timeAgo(j.sentAt)}
                          </span>
                        ) : j.status === 'pending' ? (
                          <span className="text-warning-text">Queued</span>
                        ) : (
                          formatDateTime(j.createdAt)
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end">
                          {canRetry ? (
                            <button
                              type="button"
                              onClick={() => setRetryTarget(j)}
                              className="btn btn-ghost btn-sm"
                              title="Retry sending report email"
                            >
                              <RotateCw size={14} /> Retry
                            </button>
                          ) : (
                            <span className="text-xs text-muted">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={meta.page} pages={meta.pages} total={meta.total} loading={loading} onChange={setPage} />
        </div>
      )}

      <ConfirmDialog
        open={!!retryTarget}
        title="Retry report email"
        tone="default"
        message={
          retryTarget
            ? `Re-send the ${PERIOD_LABELS[retryTarget.period] || retryTarget.period} report email to ${retryTarget.userId?.email || 'this user'}?`
            : ''
        }
        confirmLabel="Re-send email"
        loading={retryLoading}
        onClose={() => setRetryTarget(null)}
        onConfirm={handleRetryConfirm}
      />
    </div>
  );
};

export default ReportJobs;
