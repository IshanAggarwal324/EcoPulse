import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Copy, AlertTriangle } from 'lucide-react';
import SectionTitle from '../components/ui/SectionTitle';
import { StatBlock, StatGrid } from '../components/kit/StatBlock';
import { Empty, SkeletonRows } from '../components/kit/States';
import ConfirmDialog from '../components/admin/ConfirmDialog';
import FormField from '../components/ui/FormField';
import TransactionSummary from '../components/ui/TransactionSummary';
import TransactionFilters from '../components/ui/TransactionFilters';
import {
  applyDirectionFilter,
  buildHistoryParams,
  classifyTrade,
  getDisplaySummary,
  parseAmount,
} from '../utils/transactionUtils';
import { useToast } from '../context/ToastContext';
import { useWallet } from '../context/WalletContext';
import {
  getMarketplaceAllowance,
  mintDevTokens,
  retireCredits,
  subscribeCarbonCreditTransfers,
  transferCarbonCredits,
  DEV_MINT_ENABLED,
} from '../utils/blockchain';
import { analyticsApi, tradesApi, carbonApi } from '../utils/api';
import { validateWalletAddress, isAddressChecksumAmbiguous } from '../utils/validation';

const formatAddress = (address) => {
  if (!address) return '—';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};

const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString();
};

const CarbonTransactions = () => {
  const [history, setHistory] = useState([]);
  const [apiSummary, setApiSummary] = useState(null);
  const [allowance, setAllowance] = useState('0');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [transferLoading, setTransferLoading] = useState(false);
  const [filter, setFilter] = useState('all');
  const [periodDays, setPeriodDays] = useState('');
  const [listingId, setListingId] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);

  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState('');
  const [recipientPasted, setRecipientPasted] = useState(false);
  const [pendingTransfer, setPendingTransfer] = useState(null);

  // Module 5.3.8 — retirement flow.
  const [retireAmount, setRetireAmount] = useState('');
  const [retireUri, setRetireUri] = useState('');
  const [retireError, setRetireError] = useState('');
  const [retiring, setRetiring] = useState(false);
  const [retirements, setRetirements] = useState([]);
  const [retirementsLoading, setRetirementsLoading] = useState(false);

  const {
    account,
    balance,
    connect,
    reconnect,
    connecting,
    hadPreviousSession,
    isCorrectNetwork,
    refreshBalance,
    ensureNetwork,
  } = useWallet();
  const toast = useToast();

  const loadAllowance = useCallback(async (wallet) => {
    if (!wallet) {
      setAllowance('0');
      return;
    }
    const value = await getMarketplaceAllowance(wallet);
    setAllowance(value);
  }, []);

  const loadHistory = useCallback(async (wallet, syncFirst = false) => {
    setHistoryLoading(true);
    try {
      const params = buildHistoryParams({
        wallet,
        filterId: filter,
        periodDays,
        listingId,
        minPrice,
        maxPrice,
        limit: 100,
      });

      const response = syncFirst
        ? await tradesApi.syncHistory(params)
        : await tradesApi.getHistory(params);

      setHistory(response.data?.trades || []);
      setApiSummary(response.data?.summary || null);
    } catch (err) {
      toast.error(err.message || 'Failed to load transaction history');
    } finally {
      setHistoryLoading(false);
    }
  }, [filter, periodDays, listingId, minPrice, maxPrice, toast]);

  const loadRetirements = useCallback(async (wallet) => {
    setRetirementsLoading(true);
    try {
      const params = wallet ? { wallet } : {};
      const res = await carbonApi.getRetirements({ ...params, limit: 50 });
      setRetirements(res.data?.data || []);
    } catch (err) {
      // Non-fatal — retirements are supplementary context.
    } finally {
      setRetirementsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async (syncFirst = false) => {
    await Promise.all([
      refreshBalance(),
      loadAllowance(account),
      loadHistory(account, syncFirst),
      loadRetirements(account),
    ]);
  }, [account, refreshBalance, loadAllowance, loadHistory, loadRetirements]);

  useEffect(() => {
    refreshAll(Boolean(account));
  }, [account, refreshAll, filter, periodDays, listingId, minPrice, maxPrice]);

  useEffect(() => {
    if (!account) return undefined;

    const unsubscribe = subscribeCarbonCreditTransfers(account, () => {
      refreshBalance();
      loadAllowance(account);
    });

    return unsubscribe;
  }, [account, refreshBalance, loadAllowance]);

  const filteredHistory = useMemo(
    () => applyDirectionFilter(history, filter, account),
    [history, filter, account],
  );

  const displaySummary = useMemo(
    () => getDisplaySummary(filteredHistory, account, apiSummary, filter),
    [filteredHistory, account, apiSummary, filter],
  );

  const clearFilters = () => {
    setFilter('all');
    setPeriodDays('');
    setListingId('');
    setMinPrice('');
    setMaxPrice('');
  };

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

  const handleTransfer = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!(await requireWallet()) || !(await requireCorrectNetwork())) return;

    const transferAmount = parseAmount(amount);
    if (transferAmount <= 0) {
      setFormError('Enter a valid amount greater than zero');
      return;
    }
    if (transferAmount > parseAmount(balance)) {
      setFormError('Amount exceeds your CC balance');
      return;
    }

    const trimmedRecipient = recipient.trim();
    const addressError = validateWalletAddress(trimmedRecipient, true);
    if (addressError) {
      setFormError(addressError);
      return;
    }

    // Don't call the blockchain yet — open a confirmation modal so the user
    // can verify the full recipient address (clipboard/address-poisoning defense).
    setPendingTransfer({ recipient: trimmedRecipient, amount: transferAmount });
  };

  const confirmTransfer = async () => {
    const { recipient: target, amount: transferAmount } = pendingTransfer;
    setPendingTransfer(null);
    setTransferLoading(true);
    toast.info('Confirm transfer in MetaMask...');

    try {
      const receipt = await transferCarbonCredits(target, transferAmount);
      toast.success('Carbon credits transferred');
      setRecipient('');
      setAmount('');
      setRecipientPasted(false);
      await refreshAll(true);
      if (receipt?.hash) {
        toast.info(`Tx: ${receipt.hash.slice(0, 10)}...`);
      }
    } catch (err) {
      toast.error(err.message || 'Transfer failed');
    } finally {
      setTransferLoading(false);
    }
  };

  const handleSync = async () => {
    try {
      await analyticsApi.syncBlockchain();
      await refreshAll(true);
      toast.success('Blockchain data synced');
    } catch (err) {
      toast.error(err.message || 'Sync failed');
    }
  };

  const handleRetire = async (e) => {
    e.preventDefault();
    setRetireError('');
    if (!(await requireWallet()) || !(await requireCorrectNetwork())) return;

    const retireAmt = parseAmount(retireAmount);
    if (retireAmt <= 0) {
      setRetireError('Enter a valid amount greater than zero');
      return;
    }
    if (retireAmt > parseAmount(balance)) {
      setRetireError('Amount exceeds your CC balance');
      return;
    }

    setRetiring(true);
    toast.info('Confirm retirement in MetaMask...');
    try {
      const receipt = await retireCredits(retireAmt, retireUri.trim());
      if (receipt?.hash) {
        toast.info(`Retired on chain — indexing ${receipt.hash.slice(0, 10)}...`);
        try {
          await carbonApi.indexRetirement(receipt.hash);
        } catch (indexErr) {
          toast.error(indexErr.message || 'Retired on chain, but indexing failed — it will appear after the next sync');
        }
      }
      toast.success(`${retireAmt.toFixed(2)} CC retired`);
      setRetireAmount('');
      setRetireUri('');
      await refreshAll(true);
    } catch (err) {
      toast.error(err.message || 'Retirement failed');
      setRetireError(err.message || 'Retirement failed');
    } finally {
      setRetiring(false);
    }
  };

  const copyTxHash = async (hash) => {
    try {
      await navigator.clipboard.writeText(hash);
      toast.success('Transaction hash copied');
    } catch {
      toast.error('Could not copy hash');
    }
  };

  const available = `Available: ${parseAmount(balance).toFixed(2)} CC`;
  const addressWarning = pendingTransfer && (recipientPasted || isAddressChecksumAmbiguous(pendingTransfer.recipient));

  return (
    <div className="space-y-4 pb-8">
      <SectionTitle
        title="Transactions"
        subtitle="Send carbon credits, retire them, and review your on-chain credit activity."
        action={
          <button type="button" onClick={() => refreshAll(true)} disabled={historyLoading} className="btn btn-secondary">
            <RefreshCw size={16} className={historyLoading ? 'animate-spin' : ''} />
            {historyLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        }
      />

      {!account && (
        <div className="notice bg-info-soft border-info-line text-info-text">
          <p className="flex-1">Connect your wallet to send credits and view your personal ledger.</p>
          <button type="button" onClick={() => (hadPreviousSession ? reconnect() : connect()).catch(() => {})} disabled={connecting} className="btn btn-secondary btn-sm">
            {connecting ? 'Connecting...' : 'Connect wallet'}
          </button>
        </div>
      )}

      {account && !isCorrectNetwork && (
        <div className="notice bg-warning-soft border-warning-line text-warning-text">
          <p className="flex-1">Switch to the expected network before sending credits.</p>
          <button type="button" onClick={() => ensureNetwork().catch((e) => toast.error(e.message))} className="btn btn-secondary btn-sm">
            Switch network
          </button>
        </div>
      )}

      <StatGrid>
        <StatBlock label="Wallet balance" value={`${parseAmount(balance).toFixed(2)} CC`} note={account ? formatAddress(account) : 'Not connected'} />
        <StatBlock label="Credits received" value={`${(displaySummary.creditsReceived || 0).toFixed(2)} CC`} note="Filtered total" />
        <StatBlock label="Credits spent" value={`${(displaySummary.creditsSpent || 0).toFixed(2)} CC`} note={`${displaySummary.listed || 0} listings`} />
        <StatBlock label="Net flow" value={`${(displaySummary.netFlow || 0).toFixed(2)} CC`} note={`${displaySummary.showing ?? 0} transactions`} />
      </StatGrid>

      <div className="grid grid-cols-1 2xl:grid-cols-[18rem_minmax(0,1fr)] gap-4 items-start">
        <section className="panel panel-pad space-y-4 min-w-0 w-full max-w-xl 2xl:max-w-none">
          <div>
            <h2 className="panel-title">Send credits</h2>
            <p className="panel-desc">Transfer CC directly to another wallet address.</p>
          </div>

          <form onSubmit={handleTransfer} className="space-y-3">
            <FormField
              id="recipient"
              label="Recipient address"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              onPaste={() => setRecipientPasted(true)}
              placeholder="0x..."
              required
              disabled={!account || !isCorrectNetwork || transferLoading}
            />
            {recipient.trim() && (recipientPasted || isAddressChecksumAmbiguous(recipient)) && (
              <p className="text-xs flex items-start gap-2 text-warning-text">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                {recipientPasted
                  ? 'This address was pasted. Verify every character; clipboard malware can silently swap addresses.'
                  : 'This address has no mixed-case checksum and cannot be visually verified. Confirm it is correct.'}
              </p>
            )}
            <FormField
              id="amount"
              label="Amount"
              unit="CC"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 25"
              required
              disabled={!account || !isCorrectNetwork || transferLoading}
              error={formError}
              hint={available}
            />
            <button type="submit" disabled={transferLoading || !account || !isCorrectNetwork} className="btn btn-primary w-full">
              {transferLoading ? 'Sending...' : 'Send credits'}
            </button>
          </form>

          <div className="pt-4 border-t border-line">
            <h3 className="text-sm font-semibold text-fg">Retire credits</h3>
            <p className="panel-desc mb-3">Permanently burn CC to claim a retirement certificate. This cannot be undone.</p>
            <form onSubmit={handleRetire} className="space-y-3">
              <FormField
                id="retireAmount"
                label="Amount to retire"
                unit="CC"
                type="number"
                value={retireAmount}
                onChange={(e) => setRetireAmount(e.target.value)}
                placeholder="e.g. 10"
                required
                disabled={!account || !isCorrectNetwork || retiring}
                error={retireError}
                hint={available}
              />
              <FormField
                id="retireUri"
                label="Certificate URI (optional)"
                value={retireUri}
                onChange={(e) => setRetireUri(e.target.value)}
                placeholder="ipfs://… or https://…"
                disabled={!account || !isCorrectNetwork || retiring}
              />
              <button type="submit" disabled={retiring || !account || !isCorrectNetwork} className="btn btn-secondary w-full">
                {retiring ? 'Retiring...' : 'Retire credits'}
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-line space-y-2">
            <div className="text-sm">
              <p className="text-13 text-muted">Marketplace allowance</p>
              <p className="text-fg font-semibold tabular-nums">{parseAmount(allowance).toFixed(2)} CC</p>
              <p className="text-xs text-muted">Approved for the energy trading contract to settle purchases.</p>
            </div>
            <Link to="/trading" className="btn btn-ghost btn-sm w-full">Open trading</Link>
            <button type="button" onClick={handleSync} className="btn btn-secondary btn-sm w-full">Sync blockchain ledger</button>
            {DEV_MINT_ENABLED && (
              <div>
                <p className="text-xs text-muted mb-1">Dev tools</p>
                <button
                  type="button"
                  onClick={() =>
                    mintDevTokens(100)
                      .then(() => {
                        toast.success('Minted 100 CC');
                        refreshAll();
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
          </div>
        </section>

        <section className="panel min-w-0">
          <div className="px-4 py-3 border-b border-line">
            <h2 className="panel-title">Credit ledger</h2>
            <p className="panel-desc">Indexed marketplace settlements mapped to carbon credit flows.</p>
          </div>

          <div className="p-4 space-y-3">
            <TransactionFilters
              filterId={filter}
              onFilterChange={setFilter}
              periodDays={periodDays}
              onPeriodChange={setPeriodDays}
              listingId={listingId}
              onListingIdChange={setListingId}
              minPrice={minPrice}
              onMinPriceChange={setMinPrice}
              maxPrice={maxPrice}
              onMaxPriceChange={setMaxPrice}
              onClear={clearFilters}
            />
            <TransactionSummary summary={displaySummary} wallet={account} />
          </div>

          {historyLoading && filteredHistory.length === 0 ? (
            <SkeletonRows label="Loading transactions" />
          ) : filteredHistory.length === 0 ? (
            <Empty
              title="No credit activity yet"
              description="Complete an energy trade or sync from chain to fill your ledger."
              actionTo="/trading"
              actionLabel="Open trading"
            />
          ) : (
            <div className="table-wrap max-h-[32rem] overflow-y-auto border-t border-line">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Activity</th>
                    <th scope="col" className="num">CC impact</th>
                    <th scope="col">Counterparty</th>
                    <th scope="col">Listing</th>
                    <th scope="col">Transaction</th>
                    <th scope="col">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredHistory.map((trade) => {
                    const info = classifyTrade(trade, account);
                    const counterparty =
                      info.direction === 'sent'
                        ? trade.seller
                        : info.direction === 'received'
                          ? trade.buyer
                          : trade.buyer || trade.seller;

                    return (
                      <tr key={`${trade.txHash}-${trade.logIndex}`} onClick={() => setSelectedTx(trade)} className="cursor-pointer">
                        <td>
                          <button
                            type="button"
                            className={`badge cursor-pointer ${
                              info.direction === 'received' ? 'badge-success' : info.direction === 'sent' ? 'badge-info' : 'badge-neutral'
                            }`}
                            aria-label={`${info.label}: show details for listing ${trade.listingId}`}
                          >
                            {info.label}
                          </button>
                        </td>
                        <td className="num">
                          {info.direction === 'received' && info.amount > 0 && <span className="text-success-text">+{info.amount.toFixed(2)} CC</span>}
                          {info.direction === 'sent' && info.amount > 0 && <span className="text-fg">-{info.amount.toFixed(2)} CC</span>}
                          {info.direction === 'marketplace' && (
                            <span className="text-muted">{info.amount > 0 ? `${info.amount.toFixed(2)} CC listed` : '—'}</span>
                          )}
                        </td>
                        <td className="font-mono text-13" title={counterparty}>{formatAddress(counterparty)}</td>
                        <td className="font-mono">#{trade.listingId}</td>
                        <td>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyTxHash(trade.txHash);
                            }}
                            className="btn btn-ghost btn-sm font-mono"
                            title={trade.txHash}
                            aria-label={`Copy transaction hash ${trade.txHash}`}
                          >
                            {formatAddress(trade.txHash)}
                            <Copy size={14} />
                          </button>
                        </td>
                        <td className="whitespace-nowrap">{formatDate(trade.blockTimestamp)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {selectedTx && (
        <section className="panel panel-pad">
          <div className="flex items-start justify-between gap-4 mb-3">
            <div className="min-w-0">
              <h2 className="panel-title">Transaction details</h2>
              <p className="text-13 text-muted font-mono break-all">{selectedTx.txHash}</p>
            </div>
            <button type="button" onClick={() => setSelectedTx(null)} className="btn btn-ghost btn-sm">Close</button>
          </div>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm tabular-nums">
            <div><dt className="text-13 text-muted">Event</dt><dd className="text-fg capitalize">{selectedTx.eventType}</dd></div>
            <div><dt className="text-13 text-muted">Energy</dt><dd className="text-fg">{selectedTx.energyAmount || '—'}</dd></div>
            <div><dt className="text-13 text-muted">Price</dt><dd className="text-fg">{selectedTx.price || '—'} CC</dd></div>
            <div><dt className="text-13 text-muted">Block</dt><dd className="text-fg font-mono">{selectedTx.blockNumber ?? '—'}</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => copyTxHash(selectedTx.txHash)} className="btn btn-secondary btn-sm">
              <Copy size={14} />
              Copy hash
            </button>
            <Link to="/trading" className="btn btn-ghost btn-sm">Open trading</Link>
          </div>
        </section>
      )}

      {retirements.length > 0 && (
        <section className="panel">
          <div className="px-4 py-3 border-b border-line">
            <h2 className="panel-title">Retirement certificates</h2>
            <p className="panel-desc">Credits you have permanently retired, indexed from chain.</p>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col" className="num">Amount (CC)</th>
                  <th scope="col">Certificate</th>
                  <th scope="col">Transaction</th>
                  <th scope="col">Time</th>
                </tr>
              </thead>
              <tbody>
                {retirements.map((r) => (
                  <tr key={`${r.retirementId}`}>
                    <td className="font-mono">#{r.retirementId}</td>
                    <td className="num">{parseAmount(r.amountEther ?? r.amount).toFixed(2)}</td>
                    <td className="max-w-56 truncate" title={r.certificateUri}>{r.certificateUri || '—'}</td>
                    <td>
                      <button type="button" onClick={() => copyTxHash(r.txHash)} className="btn btn-ghost btn-sm font-mono" title={r.txHash} aria-label={`Copy transaction hash ${r.txHash}`}>
                        {formatAddress(r.txHash)}
                        <Copy size={14} />
                      </button>
                    </td>
                    <td className="whitespace-nowrap">{formatDate(r.blockTimestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={!!pendingTransfer}
        title="Confirm transfer"
        confirmLabel="Confirm transfer"
        onConfirm={confirmTransfer}
        onCancel={() => setPendingTransfer(null)}
      >
        {pendingTransfer && (
          <div className="space-y-3 text-sm">
            {addressWarning && (
              <div className="notice bg-warning-soft border-warning-line text-warning-text text-xs">
                {recipientPasted
                  ? 'You pasted this address. Clipboard malware can silently swap addresses. Confirm every character below before sending.'
                  : 'This address has no mixed-case checksum and cannot be visually verified. Make sure it is exactly right.'}
              </div>
            )}
            <div>
              <p className="text-13 text-muted">Sending</p>
              <p className="text-fg font-semibold tabular-nums text-xl">{pendingTransfer.amount.toFixed(2)} CC</p>
            </div>
            <div>
              <p className="text-13 text-muted">To recipient</p>
              <p className="text-fg font-mono break-all">{pendingTransfer.recipient}</p>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
};

export default CarbonTransactions;
