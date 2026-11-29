import React from 'react';
import { StatBlock, StatGrid } from '../kit/StatBlock';

const signed = (n) => `${(n || 0) >= 0 ? '+' : ''}${(n || 0).toFixed(2)}`;

const TransactionSummary = ({ summary, wallet, compact = false }) => {
  if (!summary) return null;

  const showing = summary.showing ?? summary.total ?? 0;
  const matchTotal = summary.matchTotal ?? showing;

  if (compact) {
    return (
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-13 text-muted tabular-nums">
        <span>
          Showing <span className="font-medium text-fg">{showing}</span>
          {matchTotal !== showing && ` of ${matchTotal}`} transactions
        </span>
        {summary.purchased > 0 && (
          <span><span className="font-medium text-fg">{summary.purchased}</span> purchases</span>
        )}
        {wallet && (
          <span>Net <span className="font-medium text-fg">{signed(summary.netFlow)} CC</span></span>
        )}
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-13 text-muted">
        Summary for current filters
        {matchTotal !== showing && `, ${showing} shown of ${matchTotal} matching`}
      </p>
      <StatGrid>
        <StatBlock label="Transactions" value={showing} />
        <StatBlock label="Listed" value={summary.listed ?? 0} />
        <StatBlock label="Purchased" value={summary.purchased ?? 0} />
        <StatBlock label="Cancelled" value={summary.cancelled ?? 0} />
        <StatBlock label="Volume" value={`${(summary.totalVolumeCc ?? 0).toFixed(2)} CC`} />
        {wallet && <StatBlock label="Net flow" value={`${signed(summary.netFlow)} CC`} />}
        {wallet && <StatBlock label="Credits received" value={`${(summary.creditsReceived || 0).toFixed(2)} CC`} />}
        {wallet && <StatBlock label="Credits spent" value={`${(summary.creditsSpent || 0).toFixed(2)} CC`} />}
        <StatBlock label="Energy traded" value={`${(summary.totalEnergyTraded ?? 0).toLocaleString()} kWh`} />
      </StatGrid>
    </div>
  );
};

export default TransactionSummary;
