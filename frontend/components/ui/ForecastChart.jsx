import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Area,
  Line,
  Legend,
} from 'recharts';
import { CHART, axisProps, gridProps, legendProps } from '../kit/chart';
import { Empty } from '../kit/States';

const buildChartData = (predictions) =>
  predictions.map((day, idx) => {
    const fallbackConfidence = Math.max(0.55, 0.92 - idx * 0.05);
    const confidence = day.confidence ?? fallbackConfidence;
    const uncertaintyPct = 1 - confidence;

    const generationLower =
      day.generation_lower ?? Math.max(0, day.predicted_generation * (1 - uncertaintyPct));
    const generationUpper = day.generation_upper ?? day.predicted_generation * (1 + uncertaintyPct);
    const consumptionLower =
      day.consumption_lower ?? Math.max(0, day.predicted_consumption * (1 - uncertaintyPct));
    const consumptionUpper =
      day.consumption_upper ?? day.predicted_consumption * (1 + uncertaintyPct);

    return {
      ...day,
      generation_lower: generationLower,
      generation_upper: generationUpper,
      generationBand: [generationLower, generationUpper],
      consumptionBand: [consumptionLower, consumptionUpper],
      consumption_lower: consumptionLower,
      consumption_upper: consumptionUpper,
      dayLabel: new Date(day.timestamp).toLocaleDateString(undefined, {
        weekday: 'short',
      }),
      confidencePercent: Math.round(confidence * 100),
    };
  });

const tooltipFormatter = (value, name) => {
  if (name.toLowerCase().includes('confidence')) {
    return [`${Math.round(value)}%`, name];
  }
  return [`${Number(value).toFixed(2)} kW`, name];
};

const ForecastChart = ({ predictions, compact = false }) => {
  if (!predictions?.length) {
    return (
      <div className={`flex items-center justify-center ${compact ? 'h-48' : 'h-64'}`}>
        <Empty title="No forecast data" />
      </div>
    );
  }

  const chartData = buildChartData(predictions);

  return (
    <div className={compact ? 'h-56 min-w-0' : 'h-72 sm:h-80 lg:h-96 min-w-0'}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
        <ComposedChart data={chartData} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid {...gridProps} />
          <XAxis dataKey="dayLabel" {...axisProps} minTickGap={16} />
          <YAxis yAxisId="power" {...axisProps} width={52} unit=" kW" />
          <YAxis yAxisId="confidence" orientation="right" {...axisProps} width={44} domain={[0, 100]} unit="%" />
          <Tooltip
            formatter={tooltipFormatter}
            isAnimationActive={false}
            contentStyle={{
              backgroundColor: 'var(--raised)',
              border: '1px solid var(--line)',
              borderRadius: 6,
              color: 'var(--fg)',
              fontSize: 12,
            }}
            labelStyle={{ color: 'var(--muted)' }}
          />
          {!compact && <Legend iconType="plainline" {...legendProps} />}

          <Area yAxisId="power" type="monotone" dataKey="generationBand" stroke="none" fill={CHART.primary} fillOpacity={0.14} legendType="none" tooltipType="none" activeDot={false} isAnimationActive={false} />
          <Area yAxisId="power" type="monotone" dataKey="consumptionBand" stroke="none" fill={CHART.neutral} fillOpacity={0.14} legendType="none" tooltipType="none" activeDot={false} isAnimationActive={false} />
          <Line yAxisId="power" type="monotone" dataKey="predicted_generation" stroke={CHART.primary} strokeWidth={1.5} strokeDasharray="6 3" dot={false} name="Predicted generation" isAnimationActive={false} />
          <Line yAxisId="power" type="monotone" dataKey="predicted_consumption" stroke={CHART.neutral} strokeWidth={1.5} strokeDasharray="2 3" dot={false} name="Predicted consumption" isAnimationActive={false} />
          <Line yAxisId="confidence" type="monotone" dataKey="confidencePercent" stroke={CHART.series5} strokeWidth={1} strokeDasharray="8 3 2 3" dot={false} name="Prediction confidence" isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ForecastChart;
