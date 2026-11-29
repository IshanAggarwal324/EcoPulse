import React, { useState, useEffect, useCallback } from 'react';
import { ethers } from 'ethers';
import { autoTradingApi, notificationApi, nodesApi } from '../utils/api';
import { getProvider, EXPECTED_CHAIN_ID } from '../utils/blockchain';
import { useWallet } from '../context/WalletContext';
import { useToast } from '../context/ToastContext';
import { useSocketEvent } from '../context/SocketContext';
import { SOCKET_EVENTS } from '../constants/socketEvents';
import SectionTitle from '../components/ui/SectionTitle';
import { Empty, SkeletonRows } from '../components/kit/States';
import ConfirmDialog from '../components/admin/ConfirmDialog';
import Modal from '../components/kit/Modal';
import Button from '../components/kit/Button';

const MICRO_CC_SCALE = 1_000_000n;
const floor = (n) => Math.max(0, Math.floor(Number(n) || 0));
const toMicroCc = (cc) => {
  if (cc === null || cc === undefined || cc === '') return 0n;
  return BigInt(Math.max(0, Math.round(Number(cc) * Number(MICRO_CC_SCALE))));
};

const formatDate = (value) => (value ? new Date(value).toLocaleString() : '—');

const AutoTrading = () => {
  const [nodes, setNodes] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null); // policyId or 'create' while working
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [enableForm, setEnableForm] = useState(null); // { policy, maxEnergyKwh, maxTotalCc }

  const { account, connect, reconnect, hadPreviousSession, isCorrectNetwork, ensureNetwork } = useWallet();
  const toast = useToast();

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [nodesRes, policiesRes, notifRes] = await Promise.all([
        nodesApi.getAll().catch(() => ({ data: [] })),
        autoTradingApi.listPolicies().catch(() => ({ data: [] })),
        notificationApi.list({ limit: 25 }).catch(() => ({ data: [] })),
      ]);
      setNodes(nodesRes.data || []);
      setPolicies(policiesRes.data || []);
      setNotifications(notifRes.data?.data || []);
      setUnreadCount(notifRes.data?.meta?.unread || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live notifications via socket (user-scoped room).
  useSocketEvent(SOCKET_EVENTS.SERVER.NOTIFICATION, useCallback(() => {
    notificationApi.list({ limit: 25 }).then((res) => {
      setNotifications(res.data?.data || []);
      setUnreadCount(res.data?.meta?.unread || 0);
    }).catch(() => {});
    toast.info('New listing opportunity notification');
  }, [toast]));

  const requireWallet = async () => {
    if (account) return true;
    toast.info(hadPreviousSession ? 'Reconnect your wallet to continue' : 'Connect your wallet to continue');
    try {
      if (hadPreviousSession) await reconnect();
      else await connect();
      return true;
    } catch (err) {
      toast.error(err.message || 'Wallet connection required');
      return false;
    }
  };

  const handleCreate = async (nodeId) => {
    setBusy('create');
    try {
      await autoTradingApi.createPolicy({ nodeId });
      toast.success('Policy created (disabled). Sign to enable auto-listing.');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Failed to create policy');
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (policyId) => {
    setBusy(policyId);
    try {
      await autoTradingApi.deletePolicy(policyId);
      toast.success('Policy deleted');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Failed to delete policy');
    } finally {
      setBusy(null);
    }
  };

  const handleDisable = async (policyId) => {
    setBusy(policyId);
    try {
      await autoTradingApi.disablePolicy(policyId);
      toast.success('Auto-listing disabled');
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Failed to disable');
    } finally {
      setBusy(null);
    }
  };

  /**
   * Enable flow: fetch the canonical EIP-712 domain from the backend, build the
   * message with the SAME encoding the backend will re-derive, sign it in
   * MetaMask, then POST the signature + declared bounds. The backend verifies
   * the signer matches the wallet — nothing secret leaves the browser.
   */
  const handleEnable = async (policy, limits) => {
    if (!(await requireWallet()) || !isCorrectNetwork) {
      if (isCorrectNetwork === false) {
        toast.info('Switch to the expected network in MetaMask');
        try { await ensureNetwork(); } catch (e) { toast.error(e.message); return; }
      }
    }
    setBusy(policy.id);
    try {
      const { data } = await autoTradingApi.getEip712Domain();
      const { domain, types, suggested } = data;

      // Bounds come from the limits form, prefilled with the policy defaults.
      const maxEnergyKwh = floor(limits.maxEnergyKwh ?? 100);
      const maxTotalCc = floor(limits.maxTotalCc ?? 1000);

      const message = {
        policyId: String(policy.id),
        maxEnergyKwh: BigInt(maxEnergyKwh),
        minUnitPriceMicroCc: policy.minUnitPriceCc != null ? toMicroCc(policy.minUnitPriceCc) : 0n,
        maxUnitPriceMicroCc: policy.maxUnitPriceCc != null ? toMicroCc(policy.maxUnitPriceCc) : 0n,
        maxTotalCc: BigInt(maxTotalCc),
        expiresAt: BigInt(suggested.expiresAtUnix),
        nonce: BigInt(suggested.nonce),
      };

      const provider = getProvider();
      if (!provider) throw new Error('No wallet provider');
      const signer = await provider.getSigner();
      toast.info('Sign the listing authorization in MetaMask...');
      const signature = await signer.signTypedData(domain, types, message);

      await autoTradingApi.enablePolicy(policy.id, {
        signature,
        maxEnergyKwh,
        minUnitPriceCc: policy.minUnitPriceCc ?? null,
        maxUnitPriceCc: policy.maxUnitPriceCc ?? null,
        maxTotalCc,
        expiresAtUnix: suggested.expiresAtUnix,
        nonce: suggested.nonce,
      });

      toast.success('Auto-listing enabled. You will be notified of opportunities.');
      await loadAll();
    } catch (err) {
      if (err?.code === 4001 || /user rejected/i.test(err?.message || '')) {
        toast.info('Signing cancelled');
      } else {
        toast.error(err.message || 'Failed to enable auto-listing');
      }
    } finally {
      setBusy(null);
    }
  };

  const markAllRead = async () => {
    try {
      await notificationApi.markAllRead();
      await loadAll();
    } catch (err) {
      toast.error(err.message || 'Failed to mark notifications read');
    }
  };

  const policyForNode = (nodeId) => policies.find((p) => p.nodeId === nodeId);

  const openEnableForm = (policy) =>
    setEnableForm({ policy, maxEnergyKwh: '100', maxTotalCc: String(policy.maxTotalCcPerDay || 1000) });

  const submitEnableForm = (event) => {
    event.preventDefault();
    const { policy, maxEnergyKwh, maxTotalCc } = enableForm;
    setEnableForm(null);
    handleEnable(policy, { maxEnergyKwh, maxTotalCc });
  };

  const setLimit = (key) => (event) => {
    const { value } = event.target;
    setEnableForm((form) => ({ ...form, [key]: value }));
  };

  return (
    <div className="space-y-4 pb-8">
      <SectionTitle
        title="Auto-trading"
        subtitle="Opt in to automatic listing recommendations driven by your forecast surplus."
      />

      {/* Consent / disclaimer copy (guardrail 2.3: clear consent) */}
      <section className="panel panel-pad text-13 text-secondary">
        <h2 className="text-sm font-semibold text-fg mb-2">How this works and your controls</h2>
        <ul className="list-disc pl-4 space-y-1">
          <li><span className="font-medium text-fg">Opt-in only.</span> Disabled by default. Enabling requires a wallet signature authorizing bounded listings.</li>
          <li><span className="font-medium text-fg">Notify-only.</span> EcoPulse never holds your private keys. When an opportunity is found you get a notification and confirm the real listing in MetaMask.</li>
          <li><span className="font-medium text-fg">Bounded.</span> Your signed intent caps energy, unit price and total CC per decision, and expires in 24h.</li>
          <li><span className="font-medium text-fg">Recommendations are not guarantees.</span> The on-chain marketplace contract is the source of truth for executed prices.</li>
        </ul>
      </section>

      {!account && (
        <div className="notice bg-info-soft border-info-line text-info-text">
          <p className="flex-1">Connect your wallet to enable auto-listing for a node.</p>
          <button
            type="button"
            onClick={() => (hadPreviousSession ? reconnect() : connect()).catch((e) => toast.error(e.message))}
            className="btn btn-secondary btn-sm"
          >
            Connect wallet
          </button>
        </div>
      )}

      <section className="panel">
        <h2 className="panel-title px-4 py-3 border-b border-line">Node policies</h2>

        {loading ? (
          <SkeletonRows label="Loading policies" />
        ) : nodes.length === 0 ? (
          <Empty title="No nodes" description="Create a node first to set up auto-trading." />
        ) : (
          <ul className="divide-y divide-line">
            {nodes.map((node) => {
              const policy = policyForNode(node._id);
              return (
                <li key={node._id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-fg font-medium break-words">{node.name}</p>
                      <p className="text-xs text-muted">{node.nodeType}, {node.status}</p>
                    </div>
                    {policy ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`badge ${policy.enabled ? 'badge-success' : 'badge-neutral'}`}>
                          {policy.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                        <span className="text-xs text-muted">{policy.priceStrategy}</span>
                        {policy.enabled ? (
                          <button type="button" onClick={() => handleDisable(policy.id)} disabled={busy === policy.id} className="btn btn-secondary btn-sm">
                            Disable
                          </button>
                        ) : (
                          <button type="button" onClick={() => openEnableForm(policy)} disabled={busy === policy.id || !account} className="btn btn-secondary btn-sm">
                            {busy === policy.id ? 'Signing...' : 'Enable'}
                          </button>
                        )}
                        <button type="button" onClick={() => setDeleteTarget(policy.id)} disabled={busy === policy.id} className="btn btn-ghost btn-sm">
                          Delete
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => handleCreate(node._id)} disabled={busy === 'create'} className="btn btn-secondary btn-sm">
                        {busy === 'create' ? 'Creating...' : 'Create policy'}
                      </button>
                    )}
                  </div>

                  {policy && (
                    <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                      <div><dt className="text-muted">Minimum surplus</dt><dd className="text-fg">{policy.minSurplusKwh} kWh</dd></div>
                      <div><dt className="text-muted">Listings per day</dt><dd className="text-fg">{policy.maxListingsPerDay}</dd></div>
                      <div><dt className="text-muted">Daily cap</dt><dd className="text-fg">{policy.maxTotalCcPerDay} CC</dd></div>
                      <div><dt className="text-muted">Discount</dt><dd className="text-fg">{policy.fixedDiscountPercent}%</dd></div>
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-line">
          <h2 className="panel-title flex items-center gap-2">
            Notifications
            {unreadCount > 0 && <span className="badge badge-info">{unreadCount} new</span>}
          </h2>
          {unreadCount > 0 && (
            <button type="button" onClick={markAllRead} className="btn btn-ghost btn-sm">Mark all read</button>
          )}
        </div>

        {notifications.length === 0 ? (
          <Empty title="No notifications yet" description="Enable auto-trading to receive listing opportunities here." />
        ) : (
          <ul className="divide-y divide-line">
            {notifications.map((n) => {
              const isRecommendation = n.type === 'auto_listing_recommendation';
              const isStale = n.type === 'auto_listing_stale';
              return (
                <li key={n._id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.readAt && <span className="badge badge-info">New</span>}
                    {isStale && <span className="badge badge-warning">Stale</span>}
                    <p className="text-sm font-medium text-fg break-words min-w-0">{n.title}</p>
                  </div>
                  <p className="text-13 text-secondary mt-1">{n.body}</p>
                  {isRecommendation && n.data && (
                    <p className="mt-1 text-xs text-muted tabular-nums">
                      Suggested: {n.data.energyAmount} units at {n.data.unitPriceCc} CC/unit. Confirm on the Trading page.
                    </p>
                  )}
                  <p className="text-xs text-muted mt-1">{formatDate(n.createdAt)}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        destructive
        title="Delete this auto-trading policy?"
        description="This revokes any signed authorization."
        confirmLabel="Delete policy"
        onConfirm={() => {
          const policyId = deleteTarget;
          setDeleteTarget(null);
          handleDelete(policyId);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <Modal
        open={!!enableForm}
        onClose={() => setEnableForm(null)}
        title="Enable auto-listing"
        description="Set the limits you will sign in MetaMask."
        footer={(
          <>
            <Button onClick={() => setEnableForm(null)}>Cancel</Button>
            <Button type="submit" form="enable-policy" variant="primary">Continue to signature</Button>
          </>
        )}
      >
        {enableForm && (
          <form id="enable-policy" onSubmit={submitEnableForm} className="space-y-3">
            <div>
              <label htmlFor="limit-energy" className="field-label">Maximum energy per auto-list (whole units)</label>
              <div className="flex items-center gap-2">
                <input id="limit-energy" type="number" min="0" step="1" value={enableForm.maxEnergyKwh} onChange={setLimit('maxEnergyKwh')} className="input" required />
                <span className="text-13 text-muted">kWh</span>
              </div>
            </div>
            <div>
              <label htmlFor="limit-total" className="field-label">Maximum total per auto-list</label>
              <div className="flex items-center gap-2">
                <input id="limit-total" type="number" min="0" step="any" value={enableForm.maxTotalCc} onChange={setLimit('maxTotalCc')} className="input" required />
                <span className="text-13 text-muted">CC</span>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default AutoTrading;
