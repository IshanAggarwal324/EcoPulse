import React, { memo } from 'react';
import { StatBlock, StatGrid } from '../kit/StatBlock';

const DashboardSummaryCards = memo(function DashboardSummaryCards({
  energy,
  nodeStats,
  tradeStats,
  carbon,
  forecastStatus,
  loaded = true,
}) {
  const show = (value) => (loaded ? value : '—');
  const wallet = carbon.balanceAnalytics?.wallet;

  return (
    <StatGrid className="lg:grid-cols-3">
      <StatBlock
        label="Energy generated"
        value={show(`${((energy.totalGenerated || 0) / 1000).toFixed(2)} MWh`)}
        note={loaded ? `${energy.readingCount || 0} readings` : undefined}
      />
      <StatBlock
        label="Energy consumed"
        value={show(`${((energy.totalConsumed || 0) / 1000).toFixed(2)} MWh`)}
        note="Grid total"
      />
      <StatBlock
        label="Active nodes"
        value={show((nodeStats.activeNodes || 0).toLocaleString())}
        note={loaded ? `${nodeStats.totalNodes || 0} total` : undefined}
      />
      <StatBlock
        label="Completed trades"
        value={show((tradeStats.completedTrades || 0).toLocaleString())}
        note={loaded ? `${(tradeStats.totalEnergyTraded || 0).toFixed(0)} kWh traded` : undefined}
      />
      <StatBlock
        label="Carbon credits"
        value={show(`${carbon.walletBalance
          ? parseFloat(carbon.walletBalance).toLocaleString(undefined, { maximumFractionDigits: 2 })
          : (carbon.estimatedGridCredits || 0).toLocaleString()} CC`)}
        note={loaded
          ? wallet
            ? `Net ${(wallet.netFlow || 0).toFixed(2)} CC over 30 days`
            : `${(carbon.totalCreditsTraded || 0).toFixed(2)} CC traded`
          : undefined}
      />
      <StatBlock label="Forecast model" value={forecastStatus} note="7-day horizon" />
    </StatGrid>
  );
});

export default DashboardSummaryCards;
