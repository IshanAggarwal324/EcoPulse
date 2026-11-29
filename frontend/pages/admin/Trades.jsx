import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  AlertCircle,
  ArrowRightLeft,
  ExternalLink,
  Copy,
  Check,
  ArrowRight,
} from 'lucide-react';
import SectionTitle from '../../components/ui/SectionTitle';
import { Empty } from '../../components/kit/States';
import PageLoader from '../../components/ui/PageLoader';
import Pagination from '../../components/admin/Pagination';
import RetryCard from '../../components/admin/RetryCard';
import { StatusPill, shortWallet, formatDateTime } from '../../utils/adminFormat';
import { explorerTxUrl, explorerAddressUrl } from '../../utils/adminFormat';
import { useToast } from '../../context/ToastContext';
import { adminApi } from '../../utils/api';

const LIMIT = 25;
const EVENT_OPTIONS = [
  ['listed', 'Listed'],
  ['purchased', 'Purchased'],
  ['cancelled', 'Cancelled'],
];

const WalletCell = ({ address, chainId, copied, onCopy }) => {
  if (!address) return <span className="text-muted text-xs">—</span>;
  const explorer = explorerAddressUrl(chainId, address);
  return (
    <div className="flex items-center gap-1">
      {explorer ? (
        <a
          href={explorer}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-info-text hover:text-info-text transition-colors"
          title={address}
        >
          {shortWallet(address)}
        </a>
      ) : (
        <span className="font-mono text-xs text-muted" title={address}>{shortWallet(address)}</span>
      )}
      <button
        type="button"
        onClick={() => onCopy(address, address)}
        className="text-muted hover:text-secondary transition-colors"
        title="Copy address"
      >
        {copied === address ? <Check size={14} className="text-success-text" /> : <Copy size={14} />}
      </button>
    </div>
  );
};

const Trades = () => {
  const toast = useToast();

  const [data, setData] = useState({ trades: [], meta: { page: 1, limit: LIMIT, total: 0, pages: 1 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const [eventFilter, setEventFilter] = useState('');
  const [walletInput, setWalletInput] = useState('');
  const [wallet, setWallet] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState('');

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    const t = setTimeout(() => {
      setWallet(walletInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [walletInput]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const params = { page, limit: LIMIT };
        if (eventFilter) params.eventType = eventFilter;
        if (wallet) params.wallet = wallet;
        const res = await adminApi.listTrades(params);
        if (!active) return;
        const pages = res.meta?.pages || 1;
        setData({
          trades: res.data || [],
          meta: res.meta || { page, limit: LIMIT, total: 0, pages: 1 },
        });
        if (page > pages) setPage(Math.max(1, pages));
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Failed to load trades');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [page, eventFilter, wallet, reloadKey]);

  const copyText = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      toast.success('Copied');
      setTimeout(() => setCopied(''), 1500);
    } catch {
      toast.error('Could not copy');
    }
  };

  const hasFilters = eventFilter || wallet;
  const clearFilters = () => {
    setEventFilter('');
    setWalletInput('');
    setPage(1);
  };
  const selectClass = 'input w-auto';
  const meta = data.meta || {};

  return (
    <div className="space-y-6 pb-8 w-full">
      <SectionTitle
        title="Trades"
        subtitle="On-chain energy trade history"
        action={
          <span className="inline-flex items-center gap-2 px-3 py-2 rounded-sm bg-sunken border border-line text-muted text-xs font-medium">
            <ArrowRightLeft size={14} />
            {meta.total ?? 0} total
          </span>
        }
      />

      <p className="text-xs text-warning-text -mt-2 mb-4">
        Always verify a wallet address before sending funds — clipboard malware can silently swap copied addresses.
      </p>

      <div className="panel panel-pad mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              type="text"
              aria-label="Filter by wallet address"
              value={walletInput}
              onChange={(e) => setWalletInput(e.target.value)}
              placeholder="Filter by wallet address (seller or buyer)…"
              className="input w-full font-mono pl-8"
            />
          </div>
          <select aria-label="Filter by event type" value={eventFilter} onChange={(e) => { setEventFilter(e.target.value); setPage(1); }} className={selectClass}>
            <option value="">All events</option>
            {EVENT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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

      {error && data.trades.length > 0 && (
        <div className="flex items-center gap-2 p-3 rounded-md mb-4 bg-danger-soft border border-danger-line text-danger-text text-sm">
          <AlertCircle size={16} className="flex-shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <PageLoader message="Loading trades…" />
      ) : data.trades.length === 0 && error ? (
        <RetryCard message={error} onRetry={refresh} />
      ) : data.trades.length === 0 ? (
        <div className="panel panel-pad">
          <Empty
            title={hasFilters ? 'No matching trades' : 'No trades yet'}
            description={hasFilters ? 'Try adjusting your filters.' : 'Indexed blockchain trades will appear here.'}
          />
        </div>
      ) : (
        <div className="panel panel-pad overflow-hidden">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Listing</th>
                  <th scope="col">Seller</th>
                  <th scope="col">Buyer</th>
                  <th scope="col" className="hidden md:table-cell">Amount / Price</th>
                  <th scope="col">Tx Hash</th>
                  <th scope="col" className="hidden lg:table-cell">Time</th>
                </tr>
              </thead>
              <tbody>
                {data.trades.map((t) => {
                  const txUrl = explorerTxUrl(t.chainId, t.txHash);
                  return (
                    <tr key={`${t.txHash}-${t.logIndex}`}>
                      <td><StatusPill value={t.eventType} /></td>
                      <td className="font-mono">#{t.listingId}</td>
                      <td><WalletCell address={t.seller} chainId={t.chainId} copied={copied} onCopy={copyText} /></td>
                      <td>
                        {t.buyer ? (
                          <div className="flex items-center gap-2">
                            <ArrowRight size={14} className="text-muted" />
                            <WalletCell address={t.buyer} chainId={t.chainId} copied={copied} onCopy={copyText} />
                          </div>
                        ) : (
                          <span className="text-muted text-xs">—</span>
                        )}
                      </td>
                      <td className="hidden md:table-cell">
                        <p className="text-fg text-xs font-medium">{Number(t.energyAmount || 0).toLocaleString()} kWh</p>
                        <p className="text-muted text-xs">{Number(t.price || 0).toLocaleString()} ETH</p>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          {txUrl ? (
                            <a
                              href={txUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono text-xs text-info-text hover:text-info-text transition-colors"
                              title={t.txHash}
                            >
                              {shortWallet(t.txHash)}
                              <ExternalLink size={14} />
                            </a>
                          ) : (
                            <span className="font-mono text-xs text-muted" title={t.txHash}>{shortWallet(t.txHash)}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => copyText(t.txHash, t.txHash)}
                            className="text-muted hover:text-secondary transition-colors"
                            title="Copy tx hash"
                          >
                            {copied === t.txHash ? <Check size={14} className="text-success-text" /> : <Copy size={14} />}
                          </button>
                        </div>
                      </td>
                      <td className="hidden lg:table-cell" title={t.blockTimestamp || undefined}>
                        {formatDateTime(t.blockTimestamp)}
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
    </div>
  );
};

export default Trades;
