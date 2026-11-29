import React, { memo, useMemo } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Empty } from '../kit/States';
import { CHART, axisProps, gridProps, ChartTooltip, legendProps } from '../kit/chart';

function buildChartData(data) {
  return [...data].reverse().map((d) => {
    const date = new Date(d.timestamp);
    const isToday = date.toDateString() === new Date().toDateString();
    return {
      name: isToday
        ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      generated: d.energyGenerated,
      consumed: d.energyConsumed,
    };
  });
}

const EnergyChart = memo(function EnergyChart({ data }) {
  const chartData = useMemo(() => (data?.length ? buildChartData(data) : []), [data]);

  if (!chartData.length) {
    return (
      <div className="w-full h-64 flex items-center justify-center">
        <Empty title="No chart data yet" description="The chart fills in as node readings arrive." />
      </div>
    );
  }

  return (
    <div className="w-full h-64 lg:h-72 min-w-0">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
        <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="name" {...axisProps} interval="preserveStartEnd" minTickGap={24} />
          <YAxis {...axisProps} width={48} unit=" kW" />
          <Tooltip content={<ChartTooltip unit="kW" />} isAnimationActive={false} />
          <Legend iconType="plainline" {...legendProps} />
          <Line type="monotone" dataKey="generated" name="Generated" stroke={CHART.primary} strokeWidth={1.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="consumed" name="Consumed" stroke={CHART.neutral} strokeWidth={1.5} strokeDasharray="5 3" dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
});

export default EnergyChart;
