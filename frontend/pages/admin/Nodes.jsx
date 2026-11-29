import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  Server as ServerIcon,
  ShieldOff,
  Check,
} from 'lucide-react';
import SectionTitle from '../../components/ui/SectionTitle';
import { Empty } from '../../components/kit/States';
import PageLoader from '../../components/ui/PageLoader';
import NodeFormModal from '../../components/admin/NodeFormModal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import Pagination from '../../components/admin/Pagination';
import RetryCard from '../../components/admin/RetryCard';
import { StatusPill } from '../../utils/adminFormat';
import { NODE_TYPE_LABELS, SOURCE_TYPE_LABELS } from '../../utils/adminFormat';
import { timeAgo, formatDate } from '../../utils/adminFormat';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../utils/api';
import { canMutate } from '../../utils/adminNav';

const LIMIT = 20;
const STATUS_OPTIONS = [
  ['active', 'Active'],
  ['inactive', 'Inactive'],
  ['maintenance', 'Maintenance'],
  ['failed', 'Failed'],
];

const Nodes = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const mutate = canMutate(currentUser);

  const [data, setData] = useState({ nodes: [], meta: { page: 1, limit: LIMIT, total: 0, pages: 1 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formLoading, setFormLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [cascade, setCascade] = useState(false);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const params = { page, limit: LIMIT };
        if (statusFilter) params.status = statusFilter;
        if (sourceFilter) params.sourceType = sourceFilter;
        if (typeFilter) params.nodeType = typeFilter;
        const res = await adminApi.listNodes(params);
        if (!active) return;
        const pages = res.meta?.pages || 1;
        setData({
          nodes: res.data || [],
          meta: res.meta || { page, limit: LIMIT, total: 0, pages: 1 },
        });
        if (page > pages) setPage(Math.max(1, pages));
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Failed to load nodes');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [page, statusFilter, sourceFilter, typeFilter, reloadKey]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (node) => {
    setEditing(node);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload) => {
    setFormLoading(true);
    try {
      if (editing) {
        await adminApi.updateNode(editing._id, payload);
        toast.success('Node updated');
      } else {
        await adminApi.createNode(payload);
        toast.success('Node created');
      }
      setFormOpen(false);
      setEditing(null);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Failed to save node');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await adminApi.deleteNode(deleteTarget._id, cascade ? { cascade: 'true' } : {});
      toast.success(cascade ? 'Node and readings deleted' : 'Node deleted');
      setDeleteTarget(null);
      setCascade(false);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Failed to delete node');
    } finally {
      setDeleteLoading(false);
    }
  };

  const hasFilters = statusFilter || sourceFilter || typeFilter;
  const clearFilters = () => {
    setStatusFilter('');
    setSourceFilter('');
    setTypeFilter('');
    setPage(1);
  };

  const selectClass = 'input w-auto';
  const meta = data.meta || {};

  return (
    <div className="space-y-6 pb-8 w-full">
      <SectionTitle
        title="Nodes"
        subtitle="Energy node inventory and status"
        action={
          mutate ? (
            <button
              type="button"
              onClick={openCreate}
              className="btn btn-primary"
            >
              <Plus size={16} /> New node
            </button>
          ) : null
        }
      />

      {!mutate && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-info-soft border border-info-line text-info-text text-sm">
          <ShieldOff size={16} className="flex-shrink-0" />
          You have read-only access. Node mutations are restricted to admins.
        </div>
      )}

      <div className="panel panel-pad mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <select aria-label="Filter by node type" value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className={selectClass}>
            <option value="">All node types</option>
            {Object.entries(NODE_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select aria-label="Filter by source" value={sourceFilter} onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }} className={selectClass}>
            <option value="">All sources</option>
            {Object.entries(SOURCE_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select aria-label="Filter by status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className={selectClass}>
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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

      {error && data.nodes.length > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-danger-soft border border-danger-line text-danger-text text-sm">
          <AlertCircle size={16} className="flex-shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <PageLoader message="Loading nodes…" />
      ) : data.nodes.length === 0 && error ? (
        <RetryCard message={error} onRetry={refresh} />
      ) : data.nodes.length === 0 ? (
        <div className="panel panel-pad">
          <Empty
            title={hasFilters ? 'No matching nodes' : 'No nodes yet'}
            description={hasFilters ? 'Try adjusting your filters.' : 'Create your first energy node to get started.'}
          />
          {mutate && !hasFilters && (
            <div className="flex justify-center pb-4">
              <button
                type="button"
                onClick={openCreate}
                className="btn btn-secondary"
              >
                <Plus size={16} /> New node
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="panel panel-pad overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Node</th>
                  <th scope="col">Type</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="hidden md:table-cell">Owner</th>
                  <th scope="col" className="hidden lg:table-cell">Last reading</th>
                  <th scope="col" className="hidden lg:table-cell">Created</th>
                  <th scope="col" className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.nodes.map((n) => (
                  <tr key={n._id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-sm bg-sunken flex items-center justify-center text-muted flex-shrink-0">
                          <ServerIcon size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-fg truncate">{n.name}</p>
                          {n.location && <p className="text-xs text-muted truncate">{n.location}</p>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="text-secondary text-xs font-medium">{NODE_TYPE_LABELS[n.nodeType] || n.nodeType}</p>
                      <p className="text-muted text-xs">{SOURCE_TYPE_LABELS[n.sourceType] || n.sourceType}</p>
                    </td>
                    <td>
                      <StatusPill value={n.status} />
                    </td>
                    <td className="hidden md:table-cell">
                      {n.ownerEmail ? (
                        <div className="min-w-0">
                          <p className="text-secondary text-xs truncate">{n.ownerName || '—'}</p>
                          <p className="text-muted text-xs truncate">{n.ownerEmail}</p>
                        </div>
                      ) : (
                        <span className="text-muted text-xs">Unassigned</span>
                      )}
                    </td>
                    <td className="hidden lg:table-cell" title={n.lastReadingAt || undefined}>
                      {n.lastReadingAt ? (
                        <span className="inline-flex items-center gap-1">
                          <Check size={14} className="text-success-text" />
                          {timeAgo(n.lastReadingAt)}
                        </span>
                      ) : (
                        'Never'
                      )}
                    </td>
                    <td className="hidden lg:table-cell">{formatDate(n.createdAt)}</td>
                    <td>
                      {mutate ? (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(n)}
                            className="p-2 text-muted hover:text-accent-text hover:bg-success-soft rounded-sm transition-colors"
                            title="Edit node"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(n)}
                            className="p-2 text-muted hover:text-danger-text hover:bg-danger-soft rounded-sm transition-colors"
                            title="Delete node"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      ) : (
                        <span className="block text-right text-xs text-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={meta.page} pages={meta.pages} total={meta.total} loading={loading} onChange={setPage} />
        </div>
      )}

      <NodeFormModal
        open={formOpen}
        node={editing}
        loading={formLoading}
        onClose={() => { setFormOpen(false); setEditing(null); }}
        onSubmit={handleFormSubmit}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete node"
        tone="danger"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleteLoading}
        onClose={() => { setDeleteTarget(null); setCascade(false); }}
        onConfirm={handleDeleteConfirm}
      >
        <label className="flex items-center gap-3 mt-3 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={cascade}
            onChange={(e) => setCascade(e.target.checked)}
            disabled={deleteLoading}
            className="check w-4"
          />
          <span className="text-sm text-secondary">Also delete this node's energy readings</span>
        </label>
      </ConfirmDialog>
    </div>
  );
};

export default Nodes;
