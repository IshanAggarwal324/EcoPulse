import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchAllListings,
  listEnergy,
  purchaseEnergy,
  cancelListing,
  approveTokensIfNeeded,
  mintDevTokens,
  DEV_MINT_ENABLED,
  createEscrow,
} from '../utils/blockchain';
import { marketplaceApi, tradesApi, analyticsApi, nodesApi, pricingApi, escrowApi } from '../utils/api';
import { useSocketEvent, useSocketReconnect } from '../context/SocketContext';
import { SOCKET_EVENTS } from '../constants/socketEvents';
import SectionTitle from '../components/ui/SectionTitle';
import { StatBlock, StatGrid } from '../components/kit/StatBlock';
import { Empty, SkeletonRows } from '../components/kit/States';
import ConfirmDialog from '../components/admin/ConfirmDialog';
import Address from '../components/kit/Address';
import MarketplaceOrderCard from '../components/ui/MarketplaceOrderCard';
import RatingModal from '../components/ui/RatingModal';
import SettlementStatusTimeline from '../components/settlement/SettlementStatusTimeline';
import EnergyFlowSankey from '../components/trading/EnergyFlowSankey';
import LiveTradeTicker from '../components/trading/LiveTradeTicker';
import MyEscrowsPanel from '../components/trading/MyEscrowsPanel';
import TransactionSummary from '../components/ui/TransactionSummary';
import TransactionFilters from '../components/ui/TransactionFilters';
import {
  applyDirectionFilter,
  buildHistoryParams,
  getDisplaySummary,
  EVENT_LABELS,
} from '../utils/transactionUtils';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { Loader2, Star } from 'lucide-react';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'energy_desc', label: 'Energy: high to low' },
  { value: 'unit_price_asc', label: 'Unit price: low to high' },
];

// Module 9.6 — minimum gap between notification toasts on this page so a burst
// can't spam the UI.
const NOTIFICATION_THROTTLE_MS = 2000;

const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString();
};

const DepthSide = ({ title, levels, barClass, textClass, valueKey }) => {
  const safe = Array.isArray(levels) ? levels : [];
  const maxEnergy = safe.reduce((m, l) => Math.max(m, Number(l.energyKw) || 0), 0) || 1;
  return (
    <div className="tabular-nums">
      <div className="flex flex-wrap justify-between gap-x-2 text-muted mb-1">
        <span className="font-medium">{title}</span>
        <span>price (CC/kWh), energy (kWh)</span>
      </div>
      <div className="space-y-1">
        {safe.length === 0 ? (
          <p className="text-muted">No levels</p>
        ) : (
          safe.map((lvl, i) => {
            const widthPct = Math.max(4, Math.round(((Number(lvl.energyKw) || 0) / maxEnergy) * 100));
            return (
              <div key={`${valueKey}-${i}`} className="relative">
                <div className={`absolute inset-y-0 right-0 ${barClass} rounded-sm`} style={{ width: `${widthPct}%` }} />
                <div className="relative flex justify-between px-2 py-1">
                  <span className={`font-medium ${textClass}`}>{Number(lvl[valueKey]).toFixed(4)}</span>
                  <span className="text-secondary">{(Number(lvl.energyKw) || 0).toFixed(2)}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const Trading = () => {
  const [orders, setOrders] = useState([]);
  const [orderSummary, setOrderSummary] = useState(null);
  const [depth, setDepth] = useState(null);
  const [depthLoading, setDepthLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [apiSummary, setApiSummary] = useState(null);
  const [txFilter, setTxFilter] = useState('all');
  const [txPeriodDays, setTxPeriodDays] = useState('');
  const [txListingId, setTxListingId] = useState('');
  const [txMinPrice, setTxMinPrice] = useState('');
  const [txMaxPrice, setTxMaxPrice] = useState('');
  const [listingsLoading, setListingsLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState('market');
  const [sort, setSort] = useState('newest');

  const [amount, setAmount] = useState('');
  const [price, setPrice] = useState('');
  // Order awaiting the user's confirmation: { kind: 'list' | 'buy' | 'escrow', order }.
  const [pending, setPending] = useState(null);

  // Sub-module 2.2 — forecast-derived listing suggestion.
  const [nodes, setNodes] = useState([]);
  const [listNodeId, setListNodeId] = useState('');
  const [recommendation, setRecommendation] = useState(null);
  const [recommendationLoading, setRecommendationLoading] = useState(false);

  const {
    account,
    connect,
    reconnect,
    connecting,
    hadPreviousSession,
    isCorrectNetwork,
    refreshBalance,
    ensureNetwork,
  } = useWallet();
  const toast = useToast();
  const [ratingTarget, setRatingTarget] = useState(null);
  const [settlementTarget, setSettlementTarget] = useState(null);
  const [escrowRefreshKey, setEscrowRefreshKey] = useState(0);
  const [ratedTrades, setRatedTrades] = useState(() => new Set());

  const handleSubmitRating = async (body) => {
    const res = await marketplaceApi.submitRating(body);
    setRatedTrades((prev) => {
      const next = new Set(prev);
      next.add(body.tradeTxHash);
      return next;
    });
    toast.success('Rating submitted. Thank you!');
    return res;
  };

  const loadOrders = useCallback(async () => {
    setListingsLoading(true);

    const params = { sort, limit: 100 };
    if (view === 'mine' && account) {
      params.seller = account;
    }

    const mapFallback = (fallback) => {
      let mapped = fallback.map((listing) => {
        const energyAmount = Number(listing.energyAmount) || 0;
        const priceNum = Number(listing.price) || 0;
        return {
          listingId: listing.id,
          seller: listing.seller,
          energyAmount,
          price: priceNum,
          unitPrice: energyAmount > 0 ? priceNum / energyAmount : 0,
          status: 'active',
          createdAt: listing.createdAt
            ? new Date(listing.createdAt * 1000).toISOString()
            : null,
        };
      });

      if (view === 'mine' && account) {
        mapped = mapped.filter(
          (o) => o.seller.toLowerCase() === account.toLowerCase()
        );
      }

      return mapped;
    };

    const applyMapped = (mapped) => {
      setOrders(mapped);
      setOrderSummary({
        totalActive: mapped.length,
        totalEnergy: mapped.reduce((s, o) => s + o.energyAmount, 0),
        totalVolumeCc: mapped.reduce((s, o) => s + o.price, 0),
        avgUnitPrice:
          mapped.length > 0
            ? mapped.reduce((s, o) => s + o.unitPrice, 0) / mapped.length
            : 0,
      });
    };

    const applyApiSnapshot = (payload) => {
      setOrders(payload?.orders || []);
      setOrderSummary(payload?.summary || null);
    };

    try {
      try {
        const response = await marketplaceApi.getOrders(params);
        const apiOrders = response?.data?.orders;
        if (Array.isArray(apiOrders) && apiOrders.length > 0) {
          applyApiSnapshot(response.data);
          return;
        }

        if (Array.isArray(apiOrders) && apiOrders.length === 0) {
          // If backend returns empty while chain has fresh listings, use wallet RPC snapshot.
          // This keeps UI responsive when backend indexing lags right after deploy/tx.
          try {
            const walletOrders = await fetchAllListings().then(mapFallback);
            if (walletOrders.length > 0) {
              applyMapped(walletOrders);
              return;
            }
          } catch {
            // Ignore and fall back to API snapshot below.
          }

          applyApiSnapshot(response.data);
          return;
        }
      } catch {
        // Fall back to wallet RPC below.
      }

      try {
        const walletOrders = await fetchAllListings().then(mapFallback);
        applyMapped(walletOrders);
      } catch {
        setOrders([]);
        setOrderSummary(null);
      }
    } finally {
      setListingsLoading(false);
    }
  }, [account, sort, view]);

  // Order-book depth ladder (Sub-module 6.1). Refreshed on mount and on the
  // orderbookUpdate socket push (debounced — the sync pass can fire bursts).
  const depthRefreshTimer = useRef(null);
  const loadDepth = useCallback(async () => {
    setDepthLoading(true);
    try {
      const response = await marketplaceApi.getOrderBookDepth({ buckets: 20 });
      setDepth(response?.data || null);
    } catch {
      setDepth(null);
    } finally {
      setDepthLoading(false);
    }
  }, []);

  const scheduleDepthRefresh = useCallback(() => {
    if (depthRefreshTimer.current) clearTimeout(depthRefreshTimer.current);
    depthRefreshTimer.current = setTimeout(() => {
      loadDepth();
    }, 600);
  }, [loadDepth]);

  useEffect(() => {
    loadDepth();
  }, [loadDepth]);

  const loadHistory = useCallback(async (wallet, syncFirst = false) => {
    setHistoryLoading(true);
    const params = buildHistoryParams({
      wallet,
      filterId: txFilter,
      periodDays: txPeriodDays,
      listingId: txListingId,
      minPrice: txMinPrice,
      maxPrice: txMaxPrice,
      limit: 100,
    });

    try {
      if (syncFirst) {
        const response = await tradesApi.syncHistory(params);
        const sync = response.data?.sync;

        if (sync?.skipped && sync?.message === 'Sync already in progress') {
          const fallback = await tradesApi.getHistory(params);
          setHistory(fallback.data?.trades || []);
          setApiSummary(fallback.data?.summary || null);
          return;
        }

        setHistory(response?.data?.trades || []);
        setApiSummary(response?.data?.summary || null);
        if (sync?.skipped && sync?.message) {
          toast.error(sync.message);
        }
      } else {
        const response = await tradesApi.getHistory(params);
        setHistory(response.data?.trades || []);
        setApiSummary(response.data?.summary || null);
      }
    } catch (err) {
      if (!syncFirst) {
        try {
          const fallback = await tradesApi.getHistory({
            limit: 25,
            ...(wallet ? { wallet } : {}),
          });
          setHistory(fallback.data?.trades || []);
        } catch {
          toast.error(err.message || 'Failed to load transaction history');
        }
      } else {
        try {
          const fallback = await tradesApi.getHistory(params);
          setHistory(fallback.data?.trades || []);
          setApiSummary(fallback.data?.summary || null);
        } catch {
          toast.error(err.message || 'Failed to sync transaction history');
        }
      }
    } finally {
      setHistoryLoading(false);
    }
  }, [txFilter, txPeriodDays, txListingId, txMinPrice, txMaxPrice, toast]);

  const filteredHistory = React.useMemo(
    () => applyDirectionFilter(history, txFilter, account),
    [history, txFilter, account],
  );

  const txDisplaySummary = React.useMemo(
    () => getDisplaySummary(filteredHistory, account, apiSummary, txFilter),
    [filteredHistory, account, apiSummary, txFilter],
  );

  const clearTxFilters = () => {
    setTxFilter('all');
    setTxPeriodDays('');
    setTxListingId('');
    setTxMinPrice('');
    setTxMaxPrice('');
  };

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    loadHistory(account, false);
  }, [account, loadHistory]);

  // Load owned nodes for the suggestion picker (Sub-module 2.2).
  useEffect(() => {
    let cancelled = false;
    const loadNodes = async () => {
      try {
        const res = await nodesApi.getAll();
        if (cancelled) return;
        const list = res.data || [];
        setNodes(list);
        if (list.length > 0) setListNodeId(list[0]._id);
      } catch {
        if (!cancelled) setNodes([]);
      }
    };
    loadNodes();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch a surplus listing recommendation whenever the selected node changes.
  useEffect(() => {
    if (!listNodeId) {
      setRecommendation(null);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setRecommendationLoading(true);
      try {
        const res = await pricingApi.getRecommendation({ nodeId: listNodeId });
        if (!cancelled) setRecommendation(res.data || null);
      } catch {
        if (!cancelled) setRecommendation(null);
      } finally {
        if (!cancelled) setRecommendationLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [listNodeId]);

  useSocketReconnect(() => {
    loadOrders();
    if (account) {
      loadHistory(account, true);
    }
    toast.info('Live connection restored — marketplace synced');
  });

  useSocketEvent(SOCKET_EVENTS.SERVER.BLOCKCHAIN_EVENT, (data) => {
    loadOrders();
    refreshBalance();
    // The backend already syncs to MongoDB before broadcasting this event, so a
    // plain (non-syncing) history fetch is enough — no extra re-sync needed.
    if (account) {
      loadHistory(account, false);
    }

    if (data.eventType === 'listed') {
      toast.info(`New marketplace order listed: #${data.listingId}`);
    } else if (data.eventType === 'purchased') {
      toast.success(`Order #${data.listingId} filled on-chain!`);
    } else if (data.eventType === 'cancelled') {
      toast.info(`Order #${data.listingId} cancelled`);
    }
  });

  useSocketEvent(SOCKET_EVENTS.SERVER.ORDERBOOK_UPDATE, () => {
    // Compact diff signal (Sub-module 6.1.4) — refetch the visible book + depth.
    loadOrders();
    scheduleDepthRefresh();
  });

  // Module 9.6 — surface user-scoped notifications as toasts here too, but
  // throttle so a backfill/burst can't flood the UI with toasts.
  const lastNotificationAt = useRef(0);
  useSocketEvent(SOCKET_EVENTS.SERVER.NOTIFICATION, (data) => {
    if (!data || typeof data.title !== 'string') return;
    const now = Date.now();
    if (now - lastNotificationAt.current < NOTIFICATION_THROTTLE_MS) return;
    lastNotificationAt.current = now;
    toast.info(data.title);
  });

  const requireWallet = async () => {
    if (account) return true;
    toast.info(
      hadPreviousSession ? 'Reconnect your wallet to continue' : 'Connect your wallet to continue'
    );
    try {
      if (hadPreviousSession) await reconnect();
      else await connect();
      return true;
    } catch (err) {
      toast.error(err.message || 'Wallet connection required');
      return false;
    }
  };

  const requireCorrectNetwork = async () => {
    if (isCorrectNetwork) return true;
    toast.info('Switch to the expected network in MetaMask');
    try {
      await ensureNetwork();
      return true;
    } catch (err) {
      toast.error(err.message || 'Please switch to the correct network');
      return false;
    }
  };

  const afterChainTx = async (receipt) => {
    await Promise.all([loadOrders(), refreshBalance()]);
    // Trigger exactly one chain sync. loadHistory(syncFirst) already calls the
    // sync endpoint, so we avoid stacking a second full re-sync here (stacked
    // syncs compete for the same rate-limited RPC and slow everything down).
    if (account) {
      loadHistory(account, true).catch(() => {});
    } else {
      analyticsApi.syncBlockchain().catch(() => {});
    }
    if (receipt?.hash) {
      toast.info(`Tx: ${receipt.hash.slice(0, 10)}...`);
    }
  };

  const handleListEnergy = async (e) => {
    e.preventDefault();
    if (!(await requireWallet()) || !(await requireCorrectNetwork())) return;
    if (!amount || !price) return;

    setLoading(true);
    toast.info('Confirm listing in MetaMask...');

    try {
      const receipt = await listEnergy(amount, price);
      toast.success('Marketplace order created!');
      setAmount('');
      setPrice('');
      await afterChainTx(receipt);
    } catch (err) {
      toast.error(err.message || 'Failed to create listing');
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async (id, priceStr) => {
    if (!(await requireWallet()) || !(await requireCorrectNetwork())) return;

    setLoading(true);
    try {
      const approvalReceipt = await approveTokensIfNeeded(priceStr);
      if (approvalReceipt) {
        toast.info('Step 1/2: Approval confirmed. Confirm purchase in MetaMask...');
      } else {
        toast.info('Confirm purchase in MetaMask...');
      }

      const receipt = await purchaseEnergy(id);
      toast.success('Order purchased successfully!');
      await afterChainTx(receipt);
      setSettlementTarget({ txHash: receipt?.hash, listingId: id });
    } catch (err) {
      toast.error(err.message || 'Purchase failed');
    } finally {
      setLoading(false);
    }
  };

  // Module 5.1 — conditional settlement: lock funds in escrow instead of an
  // instant transfer. The buyer can later release, dispute, or claim a refund
  // from the "My escrows" panel.
  const handlePurchaseViaEscrow = async (order) => {
    if (!(await requireWallet()) || !(await requireCorrectNetwork())) return;

    setLoading(true);
    try {
      toast.info('Confirm escrow funding in MetaMask (approval + deposit)...');
      const receipt = await createEscrow(order.listingId, order.seller, order.price);
      toast.success('Funds locked in escrow. Manage it under "My escrows" below.');
      // Index the escrow right away so the panel and the order book reflect it
      // without waiting for the background sync.
      if (receipt?.hash) {
        await escrowApi.indexTx(receipt.hash).catch(() => {});
      }
      await afterChainTx(receipt);
      setEscrowRefreshKey((key) => key + 1);
      setTimeout(() => {
        document.getElementById('my-escrows')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      }, 150);
    } catch (err) {
      toast.error(err.shortMessage || err.message || 'Escrow purchase failed');
    } finally {
      setLoading(false);
    }
  };

  // Seller closes an order that was paid through escrow (the marketplace
  // contract does not know about escrows, so the order stays open until closed).
  const handleCloseListing = async (listingId) => {
    await handleCancel(listingId);
    setEscrowRefreshKey((key) => key + 1);
  };

  const handleCancel = async (id) => {
    if (!(await requireWallet()) || !(await requireCorrectNetwork())) return;

    setLoading(true);
    try {
      toast.info('Confirm cancellation in MetaMask...');
      const receipt = await cancelListing(id);
      toast.success('Order cancelled');
      await afterChainTx(receipt);
    } catch (err) {
      toast.error(err.message || 'Cancellation failed');
    } finally {
      setLoading(false);
    }
  };

  const unitPricePreview =
    amount && price && Number(amount) > 0
      ? (Number(price) / Number(amount)).toFixed(4)
      : null;

  const recommendationExpired =
    recommendation?.expiresAt && new Date(recommendation.expiresAt).getTime() <= Date.now();

  const applySuggestion = () => {
    if (!recommendation || !recommendation.eligible || recommendationExpired) return;
    setAmount(String(recommendation.energyAmount));
    setPrice(String(recommendation.totalPriceCc));
    toast.info('Suggested amount and price applied from forecast');
  };

  // Nothing is sent until the user confirms quantity, price and total. The
  // handlers below receive exactly the arguments they did before.
  const reviewListing = (e) => {
    e.preventDefault();
    if (!amount || !price) return;
    setPending({ kind: 'list' });
  };

  const confirmPending = (e) => {
    const request = pending;
    setPending(null);
    if (request.kind === 'list') handleListEnergy(e);
    else if (request.kind === 'buy') handlePurchase(request.order.listingId, request.order.price);
    else handlePurchaseViaEscrow(request.order);
  };

  const review = pending && (pending.kind === 'list'
    ? { quantity: amount, unitPrice: unitPricePreview, total: price }
    : {
        quantity: pending.order.energyAmount,
        unitPrice: pending.order.unitPrice > 0 ? pending.order.unitPrice.toFixed(4) : null,
        total: pending.order.price,
      });

  const REVIEW_COPY = {
    list: { title: 'Confirm listing', confirm: 'List on marketplace', note: 'MetaMask will ask you to sign the listing next.' },
    buy: { title: `Buy order #${pending?.order?.listingId}`, confirm: 'Buy order', note: 'MetaMask will ask you to approve and sign the purchase next.' },
    escrow: { title: `Buy order #${pending?.order?.listingId} via escrow`, confirm: 'Lock funds in escrow', note: 'Funds stay in escrow until you release them after delivery, or dispute.' },
  };

  return (
    <div className="space-y-4 pb-8">
      <SectionTitle title="Trading" subtitle="List energy orders and trade peer-to-peer using carbon credits." />

      <LiveTradeTicker />

      {!account && (
        <div className="notice bg-info-soft border-info-line text-info-text">
          <p className="flex-1">
            {hadPreviousSession
              ? 'Reconnect your wallet to list orders or buy energy.'
              : 'Connect your wallet to list orders or buy energy.'}
          </p>
          <button
            type="button"
            onClick={() => (hadPreviousSession ? reconnect() : connect()).catch(() => {})}
            disabled={connecting}
            className="btn btn-secondary btn-sm"
          >
            {connecting ? 'Connecting...' : 'Connect wallet'}
          </button>
        </div>
      )}

      {account && !isCorrectNetwork && (
        <div className="notice bg-warning-soft border-warning-line text-warning-text">
          <p className="flex-1">Your wallet is on the wrong network. Switch before listing or buying.</p>
          <button type="button" onClick={() => ensureNetwork().catch((e) => toast.error(e.message))} className="btn btn-secondary btn-sm">
            Switch network
          </button>
        </div>
      )}

      <StatGrid className="grid-cols-1 sm:grid-cols-3">
        <StatBlock
          label="Active orders"
          value={(orderSummary?.totalActive ?? orders.length).toLocaleString()}
          note={view === 'mine' ? 'Your listings' : 'Marketplace'}
          loading={listingsLoading}
        />
        <StatBlock label="Energy listed" value={`${(orderSummary?.totalEnergy ?? 0).toLocaleString()} units`} loading={listingsLoading} />
        <StatBlock
          label="Order volume"
          value={`${(orderSummary?.totalVolumeCc ?? 0).toFixed(2)} CC`}
          note={`Average ${(orderSummary?.avgUnitPrice ?? 0).toFixed(4)} CC/unit`}
          loading={listingsLoading}
        />
      </StatGrid>

      <div className="grid grid-cols-1 xl:grid-cols-[18rem_minmax(0,1fr)] gap-4 items-start">
        <section className="panel panel-pad min-w-0">
          <h2 className="panel-title">Create order</h2>
          <p className="panel-desc mb-4">Post energy for sale. Buyers pay in CC when they fill your order.</p>
          <form onSubmit={reviewListing} className="space-y-3">
            {nodes.length > 0 && (
              <div>
                <label htmlFor="list-node" className="field-label">Source node (for suggestion)</label>
                <select id="list-node" value={listNodeId} onChange={(e) => setListNodeId(e.target.value)} className="input">
                  {nodes.map((node) => (
                    <option key={node._id} value={node._id}>
                      {node.name} ({node.nodeType})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {listNodeId && (
              <div className="rounded-sm bg-sunken p-3">
                {recommendationLoading ? (
                  <p className="text-xs text-muted flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> Calculating forecast suggestion...
                  </p>
                ) : recommendation ? (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-fg">Forecast suggestion</span>
                      {recommendation.eligible && !recommendationExpired && (
                        <button type="button" onClick={applySuggestion} className="btn btn-secondary btn-sm">
                          Use suggestion
                        </button>
                      )}
                    </div>
                    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-xs tabular-nums">
                      <dt className="text-muted">Surplus</dt><dd className="text-fg">{recommendation.surplus.totalSurplusKwh} kWh</dd>
                      <dt className="text-muted">Unit price</dt><dd className="text-fg">{recommendation.unitPriceCc} CC/kWh</dd>
                      <dt className="text-muted">Total</dt><dd className="text-fg">{recommendation.totalPriceCc} CC</dd>
                      <dt className="text-muted">Valid until</dt><dd className="text-fg">{recommendationExpired ? 'expired' : new Date(recommendation.expiresAt).toLocaleTimeString()}</dd>
                    </dl>
                    {!recommendation.eligible && (
                      <p className="mt-2 text-xs text-warning-text">{recommendation.reasons.join('; ')}</p>
                    )}
                    <p className="mt-2 text-xs text-muted">{recommendation.disclaimer}</p>
                  </>
                ) : (
                  <p className="text-xs text-muted">No suggestion available for this node.</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="list-amount" className="field-label">Energy amount</label>
              <div className="flex items-center gap-2">
                <input id="list-amount" type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="input" placeholder="e.g. 100" required />
                <span className="text-13 text-muted shrink-0">units</span>
              </div>
            </div>
            <div>
              <label htmlFor="list-price" className="field-label">Total price</label>
              <div className="flex items-center gap-2">
                <input id="list-price" type="number" min="0.0001" step="any" value={price} onChange={(e) => setPrice(e.target.value)} className="input" placeholder="e.g. 10" required />
                <span className="text-13 text-muted shrink-0">CC</span>
              </div>
              {unitPricePreview && <p className="field-hint">Unit price: {unitPricePreview} CC per energy unit</p>}
            </div>
            <button type="submit" disabled={loading || !account || !isCorrectNetwork} className="btn btn-primary w-full">
              {loading ? 'Processing...' : 'Review listing'}
            </button>
          </form>

          {DEV_MINT_ENABLED && (
            <div className="mt-6 pt-4 border-t border-line">
              <p className="text-xs text-muted mb-2">Dev tools (Hardhat local only)</p>
              <button
                type="button"
                onClick={() =>
                  mintDevTokens(100)
                    .then(() => {
                      toast.success('Minted 100 CC!');
                      refreshBalance();
                    })
                    .catch((e) => toast.error(e.message))
                }
                disabled={!account || !isCorrectNetwork}
                className="btn btn-secondary btn-sm w-full"
              >
                Mint 100 CC to self
              </button>
            </div>
          )}
        </section>

        <section className="panel min-w-0">
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-line">
            <h2 className="panel-title mr-auto">Order book</h2>
            <div className="segmented" role="group" aria-label="Show">
              <button type="button" className="segment" aria-pressed={view === 'market'} onClick={() => setView('market')}>
                All orders
              </button>
              <button type="button" className="segment disabled:opacity-50" aria-pressed={view === 'mine'} onClick={() => setView('mine')} disabled={!account}>
                My listings
              </button>
            </div>
            <select aria-label="Sort orders" value={sort} onChange={(e) => setSort(e.target.value)} className="input w-auto">
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                loadOrders();
                toast.info('Orders refreshed');
              }}
              disabled={listingsLoading}
              className="btn btn-ghost btn-sm"
            >
              Refresh
            </button>
          </div>

          {depth && view === 'market' && (
            <div className="px-4 py-3 border-b border-line">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h3 className="text-sm font-semibold text-fg">Market depth</h3>
                <dl className="flex flex-wrap gap-x-4 text-xs tabular-nums">
                  {[
                    ['Mid', depth.midUnitPriceCc ? depth.midUnitPriceCc.toFixed(4) : '—'],
                    ['Spread', depth.spreadCc != null ? depth.spreadCc.toFixed(4) : '—'],
                    ['Best ask', depth.asks?.bestAskUnitPriceCc ? depth.asks.bestAskUnitPriceCc.toFixed(4) : '—'],
                    ['Best bid', depth.bids?.bestBidUnitPriceCc ? depth.bids.bestBidUnitPriceCc.toFixed(4) : '—'],
                  ].map(([label, value]) => (
                    <div key={label} className="flex gap-1">
                      <dt className="text-muted">{label}</dt>
                      <dd className="text-fg font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <DepthSide title="Asks (sell)" levels={(depth.asks?.levels || []).slice().reverse().slice(0, 8)} barClass="bg-danger-soft" textClass="text-danger-text" valueKey="unitPriceCc" />
                <DepthSide title="Bids (buy)" levels={(depth.bids?.levels || []).slice(0, 8)} barClass="bg-success-soft" textClass="text-success-text" valueKey="unitPriceCc" />
              </div>
              {depthLoading && <p className="text-xs text-muted mt-2">Refreshing depth...</p>}
            </div>
          )}

          {listingsLoading ? (
            <SkeletonRows label="Loading marketplace orders" />
          ) : orders.length === 0 ? (
            <Empty
              title={view === 'mine' ? 'No active listings' : 'No open orders'}
              description={view === 'mine' ? 'Create an order to list energy for sale.' : 'Be the first to list energy on the marketplace.'}
            />
          ) : (
            <div className="table-wrap max-h-[32rem] overflow-y-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col">Seller</th>
                    <th scope="col" className="num">Energy (units)</th>
                    <th scope="col" className="num">Unit price (CC)</th>
                    <th scope="col" className="num">Total (CC)</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <MarketplaceOrderCard
                      key={order.listingId}
                      order={order}
                      account={account}
                      loading={loading}
                      isCorrectNetwork={isCorrectNetwork}
                      onPurchase={() => setPending({ kind: 'buy', order })}
                      onPurchaseEscrow={() => setPending({ kind: 'escrow', order })}
                      onCancel={handleCancel}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <div id="my-escrows">
        <MyEscrowsPanel
          refreshKey={escrowRefreshKey}
          activeListingIds={orders
            .filter((o) => account && o.seller?.toLowerCase() === account.toLowerCase())
            .map((o) => Number(o.listingId))}
          onChanged={() => {
            loadOrders();
            refreshBalance();
          }}
          onCloseListing={handleCloseListing}
        />
      </div>

      <section className="panel min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line">
          <div>
            <h2 className="panel-title">Transaction history</h2>
            <p className="panel-desc">{account ? 'Your indexed marketplace activity' : 'All indexed transactions'}</p>
          </div>
          <button type="button" onClick={() => loadHistory(account, true)} disabled={historyLoading} className="btn btn-secondary btn-sm">
            {historyLoading ? 'Syncing...' : 'Sync from chain'}
          </button>
        </div>

        <div className="p-4 space-y-3">
          <TransactionFilters
            filterId={txFilter}
            onFilterChange={setTxFilter}
            periodDays={txPeriodDays}
            onPeriodChange={setTxPeriodDays}
            listingId={txListingId}
            onListingIdChange={setTxListingId}
            minPrice={txMinPrice}
            onMinPriceChange={setTxMinPrice}
            maxPrice={txMaxPrice}
            onMaxPriceChange={setTxMaxPrice}
            onClear={clearTxFilters}
          />
          <TransactionSummary summary={txDisplaySummary} wallet={account} compact />
        </div>

        {historyLoading && filteredHistory.length === 0 ? (
          <SkeletonRows label="Loading transaction history" />
        ) : filteredHistory.length === 0 ? (
          <Empty title="No transactions match these filters" description="Adjust the filters or sync from chain to load more activity." />
        ) : (
          <div className="table-wrap max-h-[32rem] overflow-y-auto border-t border-line">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col">Order</th>
                  <th scope="col" className="num">Energy (units)</th>
                  <th scope="col" className="num">Price (CC)</th>
                  <th scope="col">Parties</th>
                  <th scope="col" className="num">Block</th>
                  <th scope="col">Time</th>
                  <th scope="col">Rating</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((trade) => (
                  <tr key={`${trade.txHash}-${trade.logIndex}`}>
                    <td>
                      <span
                        className={`badge ${
                          trade.eventType === 'purchased'
                            ? 'badge-success'
                            : trade.eventType === 'cancelled'
                              ? 'badge-neutral'
                              : 'badge-info'
                        }`}
                      >
                        {EVENT_LABELS[trade.eventType] || trade.eventType}
                      </span>
                    </td>
                    <td className="font-mono">#{trade.listingId}</td>
                    <td className="num">{trade.energyAmount || '—'}</td>
                    <td className="num">{trade.price !== '0' ? trade.price : '—'}</td>
                    <td className="text-xs">
                      <div className="flex items-center gap-1">Seller <Address value={trade.seller} /></div>
                      {trade.buyer && <div className="flex items-center gap-1">Buyer <Address value={trade.buyer} /></div>}
                    </td>
                    <td className="num">{trade.blockNumber ?? '—'}</td>
                    <td className="whitespace-nowrap">{formatDate(trade.blockTimestamp)}</td>
                    <td>
                      {trade.eventType === 'purchased' &&
                      trade.buyer &&
                      account &&
                      trade.buyer.toLowerCase() === account.toLowerCase() ? (
                        ratedTrades.has(trade.txHash) ? (
                          <span className="badge badge-neutral"><Star size={14} /> Rated</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setRatingTarget({
                                tradeTxHash: trade.txHash,
                                ratedWallet: trade.seller,
                                listingId: trade.listingId,
                              })
                            }
                            className="btn btn-secondary btn-sm"
                          >
                            Rate seller
                          </button>
                        )
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={!!pending}
        title={pending ? REVIEW_COPY[pending.kind].title : ''}
        description={pending ? REVIEW_COPY[pending.kind].note : ''}
        confirmLabel={pending ? REVIEW_COPY[pending.kind].confirm : 'Confirm'}
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      >
        {review && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm tabular-nums">
            <dt className="text-muted">Quantity</dt>
            <dd className="text-fg text-right break-all">{review.quantity} energy units</dd>
            <dt className="text-muted">Unit price</dt>
            <dd className="text-fg text-right break-all">{review.unitPrice ? `${review.unitPrice} CC / unit` : '—'}</dd>
            <dt className="text-muted">Total</dt>
            <dd className="text-fg text-right font-semibold break-all">{review.total} CC</dd>
          </dl>
        )}
      </ConfirmDialog>

      <RatingModal
        open={!!ratingTarget}
        onClose={() => setRatingTarget(null)}
        onSubmit={handleSubmitRating}
        tradeTxHash={ratingTarget?.tradeTxHash}
        ratedWallet={ratingTarget?.ratedWallet}
        listingId={ratingTarget?.listingId}
      />

      <EnergyFlowSankey />

      {settlementTarget && (
        <SettlementStatusTimeline
          txHash={settlementTarget.txHash}
          listingId={settlementTarget.listingId}
          onClose={() => setSettlementTarget(null)}
        />
      )}
    </div>
  );
};

export default Trading;
