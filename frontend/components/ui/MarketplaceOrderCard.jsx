import React from 'react';
import ReputationBadge from './ReputationBadge';
import Address from '../kit/Address';

const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString();
};

const MarketplaceOrderCard = ({
  order,
  account,
  loading,
  isCorrectNetwork,
  onPurchase,
  onPurchaseEscrow,
  onCancel,
}) => {
  const isOwner =
    account && order.seller?.toLowerCase() === account.toLowerCase();

  return (
    <tr className={isOwner ? 'bg-accent-soft' : undefined}>
      <td>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-fg">#{order.listingId}</span>
          {order.escrowCompleted ? (
            <span className="badge badge-success" title="The buyer released the escrow and the seller was paid">Completed</span>
          ) : order.inEscrow ? (
            <span className="badge badge-warning" title="A buyer has locked funds in escrow for this order">In escrow</span>
          ) : (
            <span className="badge badge-neutral">Active</span>
          )}
          {isOwner && <span className="text-xs text-muted">Yours</span>}
        </div>
        {order.createdAt && <p className="mt-1 text-xs text-muted whitespace-nowrap">{formatDate(order.createdAt)}</p>}
      </td>
      <td>
        <Address value={order.seller} />
        <div><ReputationBadge reputation={order.reputation} /></div>
      </td>
      <td className="num">{order.energyAmount}</td>
      <td className="num">{order.unitPrice > 0 ? order.unitPrice.toFixed(4) : '—'}</td>
      <td className="num font-semibold text-fg">{order.price}</td>
      <td>
        <div className="flex flex-col items-end gap-1">
          {isOwner ? (
            <>
              {order.escrowCompleted && (
                <p className="text-xs text-muted w-48 text-right">
                  Paid through escrow. Close this listing so it leaves the marketplace.
                </p>
              )}
              <button type="button" onClick={() => onCancel(order.listingId)} disabled={loading || !isCorrectNetwork} className="btn btn-secondary btn-sm">
                {order.escrowCompleted ? 'Close listing' : 'Cancel order'}
              </button>
            </>
          ) : order.escrowCompleted ? (
            <p className="text-xs text-muted w-40 text-right">This order was sold through escrow.</p>
          ) : order.inEscrow ? (
            <p className="text-xs text-muted w-40 text-right">A buyer has funds locked in escrow for this order.</p>
          ) : (
            <>
              <button type="button" onClick={() => onPurchase(order.listingId, order.price)} disabled={loading || !isCorrectNetwork || !account} className="btn btn-secondary btn-sm">
                Buy now
              </button>
              {onPurchaseEscrow && (
                <button
                  type="button"
                  onClick={() => onPurchaseEscrow(order)}
                  disabled={loading || !isCorrectNetwork || !account}
                  title="Lock funds in escrow — release after delivery, or dispute"
                  className="btn btn-ghost btn-sm"
                >
                  Buy via escrow
                </button>
              )}
            </>
          )}
        </div>
      </td>
    </tr>
  );
};

export default MarketplaceOrderCard;
