import React, { memo } from 'react';
import SocketStatusBadge from '../ui/SocketStatusBadge';
import { Empty, Skeleton } from '../kit/States';

const EnergyChart = React.lazy(() => import('../ui/EnergyChart'));

const LiveGridPanel = memo(function LiveGridPanel({ liveReadings }) {
  return (
    <section className="panel flex flex-col min-w-0">
      <div className="flex flex-wrap justify-between items-center gap-3 px-4 py-3 border-b border-line">
        <h2 className="panel-title">Live grid</h2>
        <SocketStatusBadge />
      </div>

      <div className="p-4">
        <React.Suspense fallback={<Skeleton className="w-full h-64" />}>
          <EnergyChart data={liveReadings} />
        </React.Suspense>
      </div>

      <div className="border-t border-line">
        <h3 className="px-4 pt-3 pb-1 text-sm font-semibold text-fg">Recent readings</h3>
        {liveReadings.length === 0 ? (
          <Empty title="No readings yet" description="New node readings appear here as they arrive." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Node</th>
                  <th scope="col">Time</th>
                  <th scope="col" className="num">Generated (kW)</th>
                  <th scope="col" className="num">Consumed (kW)</th>
                </tr>
              </thead>
              <tbody>
                {liveReadings.slice(0, 3).map((reading) => (
                  <tr key={reading.id}>
                    <td className="max-w-48 truncate">
                      {reading.nodeName || `Node ${String(reading.nodeId).substring(0, 8)}...`}
                    </td>
                    <td className="whitespace-nowrap">{new Date(reading.timestamp).toLocaleTimeString()}</td>
                    <td className="num">{reading.energyGenerated}</td>
                    <td className="num">{reading.energyConsumed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
});

export default LiveGridPanel;
