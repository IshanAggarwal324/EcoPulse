import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { CHART, axisProps, gridProps } from '../kit/chart';

export default function SimulatorPreviewChartInner({ data }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
      <AreaChart data={data} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="hour" {...axisProps} tickFormatter={(h) => `${h}h`} interval={2} />
        <YAxis {...axisProps} domain={[0, 'auto']} />
        <Tooltip
          isAnimationActive={false}
          contentStyle={{ background: 'var(--raised)', border: '1px solid var(--line)', borderRadius: 6, color: 'var(--fg)', fontSize: 12 }}
          labelStyle={{ color: 'var(--muted)' }}
          labelFormatter={(h) => `${h}:00`}
          formatter={(v) => [Number(v).toFixed(2), 'factor']}
        />
        <Area type="monotone" dataKey="factor" stroke={CHART.primary} strokeWidth={1.5} fill={CHART.primary} fillOpacity={0.12} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
