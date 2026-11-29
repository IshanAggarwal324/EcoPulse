import React, { memo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useSocketApi, useSocketStatus } from '../../context/SocketContext';

const STATUS_STYLES = {
  connected: { badge: 'badge-success', dot: 'bg-success', label: 'Connected' },
  reconnecting: { badge: 'badge-warning', dot: 'bg-warning', label: 'Reconnecting' },
  disconnected: { badge: 'badge-neutral', dot: 'bg-muted', label: 'Offline' },
  failed: { badge: 'badge-danger', dot: 'bg-danger', label: 'Connection failed' },
};

const formatTime = (date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const SocketStatusBadge = memo(function SocketStatusBadge({ className = '' }) {
  const { reconnect } = useSocketApi();
  const {
    status,
    reconnecting,
    reconnectAttempt,
    lastError,
  } = useSocketStatus();

  // When a live connection drops, label the data on screen as stale from then.
  const [seen, setSeen] = useState({ status, staleSince: null });
  if (seen.status !== status) {
    let { staleSince } = seen;
    if (status === 'connected') staleSince = null;
    else if (seen.status === 'connected') staleSince = new Date();
    setSeen({ status, staleSince });
  }

  const styles = STATUS_STYLES[status] || STATUS_STYLES.disconnected;
  const showRetry = status === 'failed' || status === 'disconnected';

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className={`badge ${styles.badge}`} role="status">
        <span className={`size-2 rounded-full shrink-0 ${styles.dot}`} aria-hidden="true" />
        {styles.label}
        {reconnecting && reconnectAttempt > 0 && <span>({reconnectAttempt})</span>}
      </span>
      {seen.staleSince && <span className="text-xs text-muted">Stale since {formatTime(seen.staleSince)}</span>}
      {showRetry && (
        <button type="button" onClick={reconnect} className="btn btn-ghost btn-sm" title={lastError || 'Retry connection'}>
          <RefreshCw size={14} />
          Retry
        </button>
      )}
    </div>
  );
});

export default SocketStatusBadge;
