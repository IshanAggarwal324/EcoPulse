import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Ban,
  ShieldCheck,
  Trash2,
  Loader2,
  AlertCircle,
  Users as UsersIcon,
  ShieldOff,
  Copy,
  Check,
} from 'lucide-react';
import SectionTitle from '../../components/ui/SectionTitle';
import { Empty } from '../../components/kit/States';
import PageLoader from '../../components/ui/PageLoader';
import RoleBadge from '../../components/admin/RoleBadge';
import BanUserModal from '../../components/admin/BanUserModal';
import ConfirmDialog from '../../components/admin/ConfirmDialog';
import Pagination from '../../components/admin/Pagination';
import RetryCard from '../../components/admin/RetryCard';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../utils/api';
import { canMutate } from '../../utils/adminNav';
import { shortWallet, formatDate } from '../../utils/adminFormat';

const LIMIT = 20;
const ROLE_OPTIONS = [
  { value: 'consumer', label: 'Consumer' },
  { value: 'prosumer', label: 'Prosumer' },
  { value: 'grid_operator', label: 'Grid Operator' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'admin', label: 'Admin' },
];

const Users = () => {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const mutate = canMutate(currentUser);

  const [data, setData] = useState({ users: [], meta: { page: 1, limit: LIMIT, total: 0, pages: 1 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [bannedFilter, setBannedFilter] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [banTarget, setBanTarget] = useState(null);
  const [banLoading, setBanLoading] = useState(false);
  const [unbanTarget, setUnbanTarget] = useState(null);
  const [unbanLoading, setUnbanLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [roleBusyId, setRoleBusyId] = useState('');
  const [roleTarget, setRoleTarget] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  const copyWallet = async (u) => {
    if (!u.walletAddress) return;
    try {
      await navigator.clipboard.writeText(u.walletAddress);
      setCopiedId(u._id);
      toast.success('Wallet address copied');
      setTimeout(() => setCopiedId(''), 1500);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const params = { page, limit: LIMIT };
        if (search) params.search = search;
        if (roleFilter) params.role = roleFilter;
        if (bannedFilter) params.isBanned = bannedFilter;
        const res = await adminApi.listUsers(params);
        if (!active) return;
        const pages = res.meta?.pages || 1;
        setData({
          users: res.data || [],
          meta: res.meta || { page, limit: LIMIT, total: 0, pages: 1 },
        });
        if (page > pages) setPage(Math.max(1, pages));
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Failed to load users');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [page, search, roleFilter, bannedFilter, reloadKey]);

  const isSelf = (u) => !!currentUser && u._id === currentUser._id;

  const applyRoleChange = async (u, role) => {
    setRoleBusyId(u._id);
    try {
      await adminApi.setUserRole(u._id, role);
      toast.success(`Role updated to "${role}"`);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Failed to update role');
    } finally {
      setRoleBusyId('');
    }
  };

  // Admin grant/revoke is high-impact: confirm before applying. Routine
  // user <-> moderator changes apply immediately.
  const requestRoleChange = (u, nextRole) => {
    if (nextRole === u.role) return;
    if (nextRole === 'admin' || u.role === 'admin') {
      setRoleTarget({ user: u, nextRole });
    } else {
      applyRoleChange(u, nextRole);
    }
  };

  const handleRoleConfirm = async () => {
    if (!roleTarget) return;
    const { user, nextRole } = roleTarget;
    setRoleTarget(null);
    await applyRoleChange(user, nextRole);
  };

  const handleBanConfirm = async (reason) => {
    if (!banTarget) return;
    setBanLoading(true);
    try {
      await adminApi.banUser(banTarget._id, reason);
      toast.success('User has been banned');
      setBanTarget(null);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Failed to ban user');
    } finally {
      setBanLoading(false);
    }
  };

  const handleUnbanConfirm = async () => {
    if (!unbanTarget) return;
    setUnbanLoading(true);
    try {
      await adminApi.unbanUser(unbanTarget._id);
      toast.success('User has been unbanned');
      setUnbanTarget(null);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Failed to unban user');
    } finally {
      setUnbanLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      await adminApi.deleteUser(deleteTarget._id);
      toast.success('User has been deactivated');
      setDeleteTarget(null);
      refresh();
    } catch (err) {
      toast.error(err.message || 'Failed to deactivate user');
    } finally {
      setDeleteLoading(false);
    }
  };

  const clearFilters = () => {
    setSearchInput('');
    setRoleFilter('');
    setBannedFilter('');
    setPage(1);
  };

  const hasFilters = search || roleFilter || bannedFilter;
  const meta = data.meta || {};

  return (
    <div className="space-y-6 pb-8 w-full">
      <SectionTitle
        title="Users"
        subtitle="Manage accounts, roles, and access"
        action={
          <span className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-sunken border border-line text-muted text-xs font-medium">
            <UsersIcon size={14} />
            {meta.total ?? 0} total
          </span>
        }
      />

      <p className="text-xs text-warning-text -mt-2 mb-4">
        Always verify a wallet address before sending funds — clipboard malware can silently swap copied addresses.
      </p>

      {!mutate && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-info-soft border border-info-line text-info-text text-sm">
          <ShieldOff size={16} className="flex-shrink-0" />
          You have read-only access. Mutation actions are restricted to admins.
        </div>
      )}

      <div className="panel panel-pad mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              type="text"
              aria-label="Search users by name or email"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name or email…"
              className="input w-full pl-8"
            />
          </div>
          <div className="flex gap-3">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="input"
            >
              <option value="">All roles</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={bannedFilter}
              onChange={(e) => {
                setBannedFilter(e.target.value);
                setPage(1);
              }}
              className="input"
            >
              <option value="">All status</option>
              <option value="false">Active</option>
              <option value="true">Banned</option>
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
      </div>

      {error && data.users.length > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-danger-soft border border-danger-line text-danger-text text-sm">
          <AlertCircle size={16} className="flex-shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <PageLoader message="Loading users…" />
      ) : data.users.length === 0 && error ? (
        <RetryCard message={error} onRetry={refresh} />
      ) : data.users.length === 0 ? (
        <div className="panel panel-pad">
          <Empty
            title={hasFilters ? 'No matching users' : 'No users yet'}
            description={
              hasFilters
                ? 'Try adjusting your search or filters.'
                : 'Registered users will appear here.'
            }
          />
        </div>
      ) : (
        <div className="panel panel-pad overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col" className="hidden lg:table-cell">Wallet</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="hidden md:table-cell">Created</th>
                  <th scope="col" className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((u) => {
                  const self = isSelf(u);
                  const roleChanging = roleBusyId === u._id;
                  return (
                    <tr
                      key={u._id}
                    >
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-sunken flex items-center justify-center text-secondary font-semibold text-sm flex-shrink-0">
                            {(u.name || '?').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-fg truncate flex items-center gap-2">
                              {u.name || 'Unnamed'}
                              {self && (
                                <span className="text-xs px-2 py-1 rounded-sm bg-sunken text-muted font-medium">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-muted truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        {mutate && !self ? (
                          <div className="relative inline-flex items-center">
                            <select
                              aria-label={`Change role for ${u.name || u.email}`}
                              value={u.role}
                              onChange={(e) => requestRoleChange(u, e.target.value)}
                              disabled={roleChanging}
                              className="input pr-6"
                            >
                              {ROLE_OPTIONS.map((r) => (
                                <option key={r.value} value={r.value}>{r.label}</option>
                              ))}
                            </select>
                            {roleChanging && (
                              <Loader2 size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted animate-spin pointer-events-none" />
                            )}
                          </div>
                        ) : (
                          <RoleBadge role={u.role} />
                        )}
                      </td>
                      <td className="hidden lg:table-cell">
                        {u.walletAddress ? (
                          <button
                            type="button"
                            onClick={() => copyWallet(u)}
                            className="inline-flex items-center gap-2 font-mono text-xs text-muted hover:text-fg transition-colors group"
                            title="Copy wallet address"
                          >
                            {shortWallet(u.walletAddress)}
                            {copiedId === u._id ? (
                              <Check size={14} className="text-success-text" />
                            ) : (
                              <Copy size={14} className="opacity-0 group-hover:opacity-100" />
                            )}
                          </button>
                        ) : (
                          <span className="font-mono text-xs text-muted">{shortWallet(null)}</span>
                        )}
                      </td>
                      <td>
                        {u.isBanned ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-danger-soft border border-danger-line text-danger-text text-xs font-semibold"
                            title={u.bannedReason || 'Banned'}
                          >
                            <Ban size={14} /> Banned
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-success-soft border border-success-line text-success-text text-xs font-semibold">
                            <ShieldCheck size={14} /> Active
                          </span>
                        )}
                      </td>
                      <td className="hidden md:table-cell">
                        {formatDate(u.createdAt)}
                      </td>
                      <td>
                        {mutate ? (
                          <div className="flex items-center justify-end gap-2">
                            {u.isBanned ? (
                              <button
                                type="button"
                                onClick={() => setUnbanTarget(u)}
                                disabled={self}
                                className="btn btn-ghost btn-sm"
                                title={self ? 'You cannot unban yourself' : 'Unban user'}
                              >
                                Unban
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setBanTarget(u)}
                                disabled={self}
                                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-danger-text hover:text-danger-text hover:bg-danger-soft rounded-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                title={self ? 'You cannot ban yourself' : 'Ban user'}
                              >
                                <Ban size={14} /> Ban
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(u)}
                              disabled={self}
                              className="p-2 text-muted hover:text-danger-text hover:bg-danger-soft rounded-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                              title={self ? 'You cannot deactivate yourself' : 'Deactivate user'}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ) : (
                          <span className="block text-right text-xs text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={meta.page}
            pages={meta.pages}
            total={meta.total}
            loading={loading}
            onChange={setPage}
          />
        </div>
      )}

      <BanUserModal
        open={!!banTarget}
        user={banTarget}
        loading={banLoading}
        onClose={() => setBanTarget(null)}
        onConfirm={handleBanConfirm}
      />

      <ConfirmDialog
        open={!!roleTarget}
        title="Change role"
        tone="default"
        message={
          roleTarget
            ? `Change ${roleTarget.user.name}'s role from "${roleTarget.user.role}" to "${roleTarget.nextRole}"?`
            : ''
        }
        confirmLabel="Change role"
        loading={!!roleTarget && roleBusyId === roleTarget.user._id}
        onClose={() => setRoleTarget(null)}
        onConfirm={handleRoleConfirm}
      />

      <ConfirmDialog
        open={!!unbanTarget}
        title="Unban user"
        tone="default"
        message={
          unbanTarget
            ? `Restore access for ${unbanTarget.name} (${unbanTarget.email})? They will be able to sign in again.`
            : ''
        }
        confirmLabel="Unban"
        loading={unbanLoading}
        onClose={() => setUnbanTarget(null)}
        onConfirm={handleUnbanConfirm}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title="Deactivate user"
        tone="danger"
        message={
          deleteTarget
            ? `Deactivate ${deleteTarget.name} (${deleteTarget.email})? This soft-deletes the account. The user will no longer be able to sign in.`
            : ''
        }
        confirmLabel="Deactivate"
        loading={deleteLoading}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
};

export default Users;
