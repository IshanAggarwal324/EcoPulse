import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { CHART, axisProps, gridProps, legendProps } from '../kit/chart';
import { Empty } from '../kit/States';

const formatDay = (dateStr) => {
  if (!dateStr || dateStr === 'unknown') return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const CarbonBalanceChart = ({ walletHistory = [], platformVolume = [], mode = 'wallet' }) => {
  const walletData = walletHistory.map((row) => ({
    ...row,
    label: formatDay(row.date),
  }));

  const platformData = platformVolume.map((row) => ({
    ...row,
    label: formatDay(row.date),
  }));

  const data = mode === 'platform' ? platformData : walletData;
  const isEmpty = data.length === 0;

  if (isEmpty) {
    return (
      <div className="h-56 flex items-center justify-center">
        <Empty title="No balance activity in this period" />
      </div>
    );
  }

  const tooltipStyle = {
    contentStyle: { backgroundColor: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 6, color: 'var(--fg)', fontSize: 12 },
    labelStyle: { color: 'var(--muted)' },
    isAnimationActive: false,
  };

  if (mode === 'platform') {
    return (
      <div className="h-64 sm:h-72 min-w-0">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
          <ComposedChart data={platformData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" {...axisProps} minTickGap={16} />
            <YAxis yAxisId="left" {...axisProps} width={56} unit=" CC" />
            <YAxis yAxisId="right" orientation="right" {...axisProps} width={32} allowDecimals={false} />
            <Tooltip {...tooltipStyle} formatter={(value, name) => [name === 'Trade count' ? value : `${Number(value).toFixed(2)} CC`, name]} />
            <Legend {...legendProps} />
            <Bar yAxisId="left" dataKey="volume" name="CC volume" fill={CHART.primary} isAnimationActive={false} />
            <Line yAxisId="right" type="monotone" dataKey="tradeCount" name="Trade count" stroke={CHART.neutral} strokeWidth={1.5} strokeDasharray="5 3" dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div className="h-64 sm:h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
        <ComposedChart data={walletData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="label" {...axisProps} minTickGap={16} />
          <YAxis {...axisProps} width={56} unit=" CC" />
          <Tooltip {...tooltipStyle} formatter={(value, name) => [`${Number(value).toFixed(2)} CC`, name]} />
          <Legend {...legendProps} />
          <Bar dataKey="received" name="Received" fill={CHART.primary} isAnimationActive={false} />
          <Bar dataKey="spent" name="Spent" fill={CHART.faint} isAnimationActive={false} />
          <Line type="monotone" dataKey="cumulativeNet" name="Cumulative net" stroke={CHART.neutral} strokeWidth={1.5} strokeDasharray="5 3" dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

export default CarbonBalanceChart;
