import { useCallback, useEffect, useRef, useState } from 'react';
import { tradesApi } from '../../utils/api';
import { useSocketEvent } from '../../context/SocketContext';
import { SOCKET_EVENTS } from '../../constants/socketEvents';

/**
 * Module 9.4 — Live trade ticker.
 *
 * Seeds from GET /trades/recent (anonymized global feed), then prepends each
 * inbound `tradeExecuted` socket event. Defensive on every boundary:
 *  - normalizeItem() drops/repairs malformed payloads (never trust the wire)
 *  - hard buffer cap (MAX_ITEMS) prevents unbounded memory growth from a flood
 *  - dedup by stable `id` so a reconnect/replay never doubles a trade
 *  - all values are text-rendered (React escapes) — no innerHTML, no XSS vector
 */
const MAX_ITEMS = 50;

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fmt = (n, d = 2) => num(n).toLocaleString(undefined, {
  minimumFractionDigits: 0,
  maximumFractionDigits: d,
});

const fmtTime = (ts) => {
  const d = new Date(ts);
  return Number.isFinite(d.getTime()) ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
};

const normalizeItem = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : null;
  if (!id) return null;
  return {
    id,
    listingId: raw.listingId ?? null,
    seller: typeof raw.seller === 'string' && raw.seller ? raw.seller : '0x…',
    buyer: typeof raw.buyer === 'string' && raw.buyer ? raw.buyer : '0x…',
    kwh: num(raw.kwh),
    price: num(raw.price),
    pricePerKwh: num(raw.pricePerKwh),
    ts: typeof raw.ts === 'string' ? raw.ts : new Date().toISOString(),
  };
};

const TickerChip = ({ item }) => (
  <div
    className="shrink-0 flex items-center gap-2 px-3 py-1 rounded-sm bg-sunken text-13 tabular-nums"
    title={`Listing #${item.listingId ?? '—'}, ${item.seller} to ${item.buyer}`}
  >
    <span className="text-fg font-medium">{fmt(item.kwh)} kWh</span>
    <span className="text-secondary">{fmt(item.price, 4)} CC</span>
    <span className="text-muted text-xs">({fmt(item.pricePerKwh, 4)}/kWh)</span>
    <span className="text-muted text-xs font-mono">{item.seller} → {item.buyer}</span>
    <span className="text-muted text-xs">{fmtTime(item.ts)}</span>
  </div>
);

const LiveTradeTicker = () => {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | empty | error
  const idsRef = useRef(new Set());

  useEffect(() => {
    let active = true;
    tradesApi
      .getRecent({ limit: MAX_ITEMS })
      .then((res) => {
        if (!active) return;
        const shaped = Array.isArray(res?.data) ? res.data.map(normalizeItem).filter(Boolean) : [];
        idsRef.current = new Set(shaped.map((i) => i.id));
        setItems(shaped);
        setStatus(shaped.length ? 'ready' : 'empty');
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTrade = useCallback((raw) => {
    const item = normalizeItem(raw);
    if (!item) return;
    if (idsRef.current.has(item.id)) return;
    idsRef.current.add(item.id);
    setItems((prev) => [item, ...prev].slice(0, MAX_ITEMS));
    setStatus('ready');
  }, []);

  useSocketEvent(SOCKET_EVENTS.SERVER.TRADE_EXECUTED, handleTrade);

  return (
    <section aria-label="Live trade ticker" className="panel px-4 py-2 flex flex-wrap items-center gap-3 min-w-0">
      <h2 className="text-sm font-semibold text-fg shrink-0">Recent trades</h2>

      <div className="flex flex-1 min-w-0 gap-2 overflow-x-auto" tabIndex={items.length ? 0 : undefined}>
        {status === 'loading' && <p className="text-muted text-13">Loading recent trades...</p>}
        {status === 'error' && <p className="text-danger-text text-13">Could not load recent trades.</p>}
        {status !== 'loading' && status !== 'error' && items.length === 0 && (
          <p className="text-muted text-13">No trades yet. New trades appear here as they happen.</p>
        )}
        {items.map((item) => (
          <TickerChip key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
};

export default LiveTradeTicker;
