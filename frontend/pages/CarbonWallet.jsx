import { lazy, Suspense, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import SectionTitle from '../components/ui/SectionTitle';
import { StatBlock, StatGrid } from '../components/kit/StatBlock';
import { Empty, ErrorState, Skeleton } from '../components/kit/States';
import Address from '../components/kit/Address';
import Button from '../components/kit/Button';
import PageLoader from '../components/ui/PageLoader';
import { analyticsApi, carbonApi, settlementsApi, ApiError } from '../utils/api';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import { useSocketEvent } from '../context/SocketContext';
import { SOCKET_EVENTS } from '../constants/socketEvents';

const CarbonBalanceChart = lazy(() => import('../components/ui/CarbonBalanceChart'));

const PERIOD_OPTIONS = [
  { days: 7, label: '7d' },
  { days: 30, label: '30d' },
  { days: 90, label: '90d' },
];

const num = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const LIFECYCLE_LABEL = {
  pending: 'Pending',
  on_chain_confirmed: 'On-chain confirmed',
  readings_verified: 'Readings verified',
  released: 'Released',
  mismatch: 'Delivery mismatch',
  disputed: 'Disputed',
  refunded: 'Refunded',
};

const CarbonWallet = () => {
  const toast = useToast();
  const { account, balance, connecting, isCorrectNetwork, expectedChainId, connect, refreshBalance } = useWallet();

  const [periodDays, setPeriodDays] = useState(30);
  const [balanceAnalytics, setBalanceAnalytics] = useState(null);
  const [carbonTotals, setCarbonTotals] = useState(null);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);

  const [reloadKey, setReloadKey] = useState(0);

  // Trigger a re-fetch from event handlers / socket events without calling
  // setState synchronously inside an effect (keeps the linter + React happy).
  const reload = useCallback((silent = false) => {
    setError(null);
    if (!silent) setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const me = account ? account.toLowerCase() : null;
    const params = { days: String(periodDays) };
    if (account) params.wallet = account;

    (async () => {
      try {
        const [balanceRes, totalsRes, pendingRes] = await Promise.all([
          analyticsApi.getCarbonBalance(params),
          carbonApi.getTotals().catch(() => null),
          me
            ? settlementsApi.listMine({ verificationStatus: 'pending', limit: 10 })
            : Promise.resolve({ data: [] }),
        ]);
        if (!active) return;
        setBalanceAnalytics(balanceRes.data);
        setCarbonTotals(totalsRes?.data || null);
        setPending(Array.isArray(pendingRes?.data) ? pendingRes.data : []);
      } catch (err) {
        if (active) setError(err instanceof ApiError ? err.message : 'Failed to load wallet data');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [account, periodDays, reloadKey]);

  // Module 9.6 — silently refresh pending settlements when one resolves live.
  const onSettlementEvent = useCallback(() => reload(true), [reload]);
  useSocketEvent(SOCKET_EVENTS.SERVER.SETTLEMENT_VERIFIED, onSettlementEvent);
  useSocketEvent(SOCKET_EVENTS.SERVER.SETTLEMENT_MISMATCH, onSettlementEvent);

  const handleSync = async () => {
    try {
      setSyncing(true);
      setError(null);
      await refreshBalance();
      reload();
      toast.success('Wallet data refreshed');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Refresh failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setSyncing(false);
    }
  };

  const walletAnalytics = balanceAnalytics?.wallet;
  const displayBalance = num(walletAnalytics?.balance ?? balance);

  const me = account ? account.toLowerCase() : null;

  const walletError = error && <ErrorState title="Could not load wallet data" message={error} onRetry={() => reload()} />;

  return (
    <div className="space-y-4 pb-8">
      <SectionTitle
        title="Carbon wallet"
        subtitle="Your on-chain carbon credit balance, flows and pending settlements."
        action={account && (
          <Button variant="primary" loading={syncing} onClick={handleSync}>
            <RefreshCw size={16} />
            Refresh
          </Button>
        )}
      />

      {!account && (
        <section className="panel">
          <Empty
            title="Connect your wallet"
            description="Connect MetaMask to see your carbon credit balance, settlement status and trading activity."
            action={(
              <Button variant="primary" loading={connecting} onClick={() => connect().catch((e) => toast.error(e.message))}>
                Connect wallet
              </Button>
            )}
          />
        </section>
      )}

      {account && !isCorrectNetwork && (
        <div className="notice bg-warning-soft border-warning-line text-warning-text">
          Your wallet is on the wrong network (expected chain {expectedChainId}). Switch to view correct balances.
        </div>
      )}

      {walletError}

      {account && (
        <>
          <div className="segmented" role="group" aria-label="Time range">
            {PERIOD_OPTIONS.map((option) => (
              <button key={option.days} type="button" className="segment" aria-pressed={periodDays === option.days} onClick={() => setPeriodDays(option.days)}>
                {option.label}
              </button>
            ))}
          </div>

          <StatGrid>
            <StatBlock label="Wallet balance" value={`${displayBalance.toFixed(2)} CC`} loading={loading} />
            <StatBlock label="Credits received" value={`${num(walletAnalytics?.creditsReceived).toFixed(2)} CC`} note={`${walletAnalytics?.saleCount || 0} sales`} loading={loading} />
            <StatBlock label="Credits spent" value={`${num(walletAnalytics?.creditsSpent).toFixed(2)} CC`} note={`${walletAnalytics?.purchaseCount || 0} purchases`} loading={loading} />
            <StatBlock label="Net flow" value={`${num(walletAnalytics?.netFlow).toFixed(2)} CC`} note={`Last ${periodDays} days`} loading={loading} />
            <StatBlock
              label="Retired"
              value={carbonTotals?.totalRetired ? `${num(carbonTotals.totalRetired).toLocaleString(undefined, { maximumFractionDigits: 0 })} CC` : '—'}
              note={carbonTotals?.totalRetirements != null ? `${carbonTotals.totalRetirements} retirements` : undefined}
              loading={loading}
            />
          </StatGrid>

          <section className="panel panel-pad">
            <h2 className="panel-title mb-3">Balance history</h2>
            {loading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <CarbonBalanceChart walletHistory={walletAnalytics?.history || []} mode="wallet" />
              </Suspense>
            )}
          </section>

          <section className="panel">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-line">
              <h2 className="panel-title">Pending settlements</h2>
              <span className="badge badge-neutral">{pending.length}</span>
            </div>

            {pending.length === 0 ? (
              <Empty title="No pending settlements" description="Deliveries are verified automatically." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Side</th>
                      <th scope="col">Counterparty</th>
                      <th scope="col">Listing</th>
                      <th scope="col" className="num">Energy (kWh)</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((s) => {
                      const role = me && s.seller === me ? 'Selling' : 'Buying';
                      const counterparty = me && s.seller === me ? s.buyer : s.seller;
                      const current = s?.lifecycle?.current || s.verificationStatus || 'pending';
                      return (
                        <tr key={s._id || s.listingId}>
                          <td>{role}</td>
                          <td><Address value={counterparty} /></td>
                          <td className="font-mono">#{s.listingId ?? '—'}</td>
                          <td className="num">{num(s.onChainEnergy).toFixed(2)}</td>
                          <td><span className="badge badge-warning">{LIFECYCLE_LABEL[current] || current}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <nav aria-label="Credit actions" className="flex flex-wrap gap-2">
            <Link to="/transactions" className="btn btn-secondary">Send or retire credits</Link>
            <Link to="/credits" className="btn btn-ghost">Credit analytics</Link>
          </nav>
        </>
      )}
    </div>
  );
};

export default CarbonWallet;
