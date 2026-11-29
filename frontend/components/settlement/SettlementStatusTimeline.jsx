import React from 'react';
import { useSettlementStatus } from '../../hooks/useSettlementStatus';

/**
 * SettlementStatusTimeline — Module 6.4.4
 *
 * Renders the unified settlement lifecycle for a just-completed purchase:
 * submits the tx for verification and shows the derived timeline until a
 * terminal state (released / mismatch / disputed / refunded) is reached.
 */

const STEP_STYLE = {
  completed: { dot: 'bg-success', text: 'text-success-text' },
  active: { dot: 'bg-info animate-pulse', text: 'text-info-text' },
  pending: { dot: 'bg-line-strong', text: 'text-muted' },
  failed: { dot: 'bg-danger', text: 'text-danger-text' },
};

const CURRENT_BADGE = {
  pending: 'badge-neutral',
  on_chain_confirmed: 'badge-info',
  readings_verified: 'badge-success',
  released: 'badge-success',
  disputed: 'badge-warning',
  mismatch: 'badge-warning',
  refunded: 'badge-danger',
};

const CURRENT_LABEL = {
  pending: 'Awaiting on-chain confirmation',
  on_chain_confirmed: 'On-chain confirmed',
  readings_verified: 'Readings verified',
  released: 'Funds released',
  disputed: 'Disputed',
  mismatch: 'Delivery mismatch',
  refunded: 'Refunded',
};

export default function SettlementStatusTimeline({ txHash, listingId, onClose }) {
  const { loading, error, current, timeline, settlement, reset } = useSettlementStatus({
    txHash,
    listingId,
    enabled: true,
  });

  return (
    <div className="panel panel-pad space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-fg">Settlement status</h3>
          {current && (
            <span
              className={`badge ${
                CURRENT_BADGE[current] || CURRENT_BADGE.pending
              }`}
            >
              {CURRENT_LABEL[current] || current}
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-sm"
          >
            Close
          </button>
        )}
      </div>

      {txHash && (
        <div className="text-xs text-muted font-mono truncate">
          Tx {txHash.slice(0, 10)}…{txHash.slice(-6)}
        </div>
      )}

      {loading && !current && <div className="text-xs text-muted">Verifying on-chain receipt…</div>}

      {error && (
        <div className="text-xs text-danger-text">
          Couldn&apos;t verify settlement: {error.message || 'unknown error'}.
          <button type="button" onClick={reset} className="ml-2 underline">
            Retry
          </button>
        </div>
      )}

      {timeline && (
        <ol className="space-y-2">
          {timeline.map((s) => {
            const st = STEP_STYLE[s.status] || STEP_STYLE.pending;
            return (
              <li key={s.key} className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${st.dot}`} />
                <span className={`text-xs ${st.text}`}>
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {settlement?.mismatchFlags?.length > 0 && (
        <div className="text-xs text-warning-text">Flags: {settlement.mismatchFlags.join(', ')}</div>
      )}
    </div>
  );
}
