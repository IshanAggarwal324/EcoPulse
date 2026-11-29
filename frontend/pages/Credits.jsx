import React, { lazy, Suspense, useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import SectionTitle from '../components/ui/SectionTitle';
import { StatBlock, StatGrid } from '../components/kit/StatBlock';
import { ErrorState, Skeleton } from '../components/kit/States';
import Button from '../components/kit/Button';
const CarbonBalanceChart = lazy(() => import('../components/ui/CarbonBalanceChart'));
import { analyticsApi, carbonApi, ApiError } from '../utils/api';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';

const PERIOD_OPTIONS = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

const parseAmount = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const Credits = () => {
  const [carbon, setCarbon] = useState(null);
  const [trades, setTrades] = useState(null);
  const [balanceAnalytics, setBalanceAnalytics] = useState(null);
  const [carbonTotals, setCarbonTotals] = useState(null);
  const [periodDays, setPeriodDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState(null);
  const { account, balance: liveBalance, refreshBalance } = useWallet();
  const toast = useToast();

  const loadCredits = useCallback(async () => {
    try {
      setError(null);
      const params = { days: String(periodDays) };
      if (account) params.wallet = account;

      const [summaryRes, balanceRes, totalsRes] = await Promise.all([
        analyticsApi.getSummary(account ? { wallet: account } : {}),
        analyticsApi.getCarbonBalance(params),
        carbonApi.getTotals().catch(() => null),
      ]);

      setCarbon(summaryRes.data.carbon);
      setTrades(summaryRes.data.trades);
      setBalanceAnalytics(balanceRes.data);
      setCarbonTotals(totalsRes?.data || null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load carbon statistics');
    } finally {
      setLoading(false);
    }
  }, [account, periodDays]);

  const handleSync = async () => {
    try {
      setSyncing(true);
      setError(null);
      const res = await analyticsApi.syncBlockchain();
      setCarbon(res.data.summary.carbon);
      setTrades(res.data.summary.trades);
      setBalanceAnalytics(res.data.summary.carbon?.balanceAnalytics || null);
      await refreshBalance();
      await loadCredits();
      toast.success('Blockchain data synced');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Blockchain sync failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadCredits();
  }, [loadCredits]);

  const wallet = balanceAnalytics?.wallet;
  const platform = balanceAnalytics?.platform;
  const displayBalance = wallet?.balance ?? liveBalance ?? carbon?.walletBalance;

  const number = (value) => parseAmount(value).toLocaleString(undefined, { maximumFractionDigits: 0 });
  const cards = account
    ? [
        { label: 'Wallet balance', value: `${parseAmount(displayBalance).toFixed(2)} CC` },
        { label: 'Credits received', value: `${(wallet?.creditsReceived || 0).toFixed(2)} CC`, note: `${wallet?.saleCount || 0} sales` },
        { label: 'Credits spent', value: `${(wallet?.creditsSpent || 0).toFixed(2)} CC`, note: `${wallet?.purchaseCount || 0} purchases` },
        { label: 'Net flow', value: `${(wallet?.netFlow || 0).toFixed(2)} CC`, note: `Last ${periodDays} days` },
      ]
    : [
        { label: 'Credits traded', value: `${(platform?.totalCreditsTraded ?? carbon?.totalCreditsTraded ?? 0).toFixed(2)} CC` },
        { label: 'Total supply', value: platform?.totalSupply ? `${number(platform.totalSupply)} CC` : '—' },
        { label: 'Active traders', value: (platform?.uniqueTraders || 0).toLocaleString(), note: `${trades?.completedTrades || 0} completed trades` },
        { label: 'Grid credit estimate', value: `${(carbon?.estimatedGridCredits || 0).toLocaleString()} CC`, note: 'Platform total' },
        {
          label: 'Credits retired',
          value: carbonTotals?.totalRetired ? `${number(carbonTotals.totalRetired)} CC` : '—',
          note: carbonTotals?.totalRetirements != null ? `${carbonTotals.totalRetirements} retirements` : undefined,
        },
      ];

  const ledger = [
    ['Listings indexed', trades?.totalListings || 0],
    ['Credits traded', `${(platform?.totalCreditsTraded ?? carbon?.totalCreditsTraded ?? 0).toFixed(4)} CC`],
    ['Completed trades', platform?.completedTrades ?? trades?.completedTrades ?? 0],
    ['Energy traded', `${(trades?.totalEnergyTraded || 0).toLocaleString()} kWh`],
  ];

  return (
    <div className="space-y-4 pb-8">
      <SectionTitle
        title="Credits"
        subtitle="Carbon credit balances and flows, synced from chain."
        action={
          <Button variant="primary" loading={syncing} onClick={handleSync}>
            <RefreshCw size={16} />
            Sync blockchain
          </Button>
        }
      />

      <div className="segmented" role="group" aria-label="Time range">
        {PERIOD_OPTIONS.map((option) => (
          <button key={option.days} type="button" className="segment" aria-pressed={periodDays === option.days} onClick={() => setPeriodDays(option.days)}>
            {option.label}
          </button>
        ))}
      </div>

      {error && <ErrorState title="Could not load carbon statistics" message={error} onRetry={loadCredits} />}

      {!account && (
        <p className="notice bg-info-soft border-info-line text-info-text">
          <span>
            Connect your wallet on the <Link to="/" className="underline">Dashboard</Link> to see your own balance.
            Platform totals are shown below.
          </span>
        </p>
      )}

      {loading ? (
        <div role="status" aria-label="Loading carbon credit analytics" className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <>
          <StatGrid>
            {cards.map((card) => <StatBlock key={card.label} {...card} />)}
          </StatGrid>

          <section className="panel panel-pad">
            <h2 className="panel-title">{account ? 'Your credit flow' : 'Platform credit volume'}</h2>
            <p className="panel-desc mb-3">
              {account
                ? 'Daily credits received and spent, with the cumulative net change.'
                : 'Daily CC volume settled through marketplace purchases.'}
            </p>
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <CarbonBalanceChart
                mode={account ? 'wallet' : 'platform'}
                walletHistory={wallet?.history || []}
                platformVolume={platform?.volumeByDay || []}
              />
            </Suspense>
          </section>

          {account && wallet && (
            <section className="space-y-2">
              <h2 className="panel-title">Balance breakdown</h2>
              <StatGrid>
                <StatBlock label="Current balance" value={`${parseAmount(displayBalance).toFixed(2)} CC`} />
                <StatBlock label="Allowance" value={`${parseAmount(wallet.allowance).toFixed(2)} CC`} />
                <StatBlock label="Unapproved" value={`${parseAmount(wallet.unapprovedBalance).toFixed(2)} CC`} />
                <StatBlock label="Net flow" value={`${(wallet.netFlow || 0) >= 0 ? '+' : ''}${(wallet.netFlow || 0).toFixed(2)} CC`} />
              </StatGrid>
            </section>
          )}

          <section className="space-y-2">
            <h2 className="panel-title">Ledger summary</h2>
            <StatGrid>
              {ledger.map(([label, value]) => <StatBlock key={label} label={label} value={value} />)}
            </StatGrid>
            <Link to="/transactions" className="link text-13">View transaction ledger</Link>
          </section>
        </>
      )}
    </div>
  );
};

export default Credits;
