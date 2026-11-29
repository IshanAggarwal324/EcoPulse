import React, { useCallback, useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { nodesApi, ApiError } from '../../utils/api';
import { useSocketEvent, useSocketReconnect } from '../../context/SocketContext';
import { SOCKET_EVENTS } from '../../constants/socketEvents';
import SocketStatusBadge from '../ui/SocketStatusBadge';
import { Empty, ErrorState, Skeleton } from '../kit/States';

// Leaflet is heavy and only needed when mappable nodes exist — load on demand.
const LeafletGridMap = lazy(() => import('./LeafletGridMap'));

const DEFAULT_CENTER = [20, 0];

const computeCenter = (nodes) => {
  const pts = nodes.filter(
    (n) => Number.isFinite(n.coordinates?.lat) && Number.isFinite(n.coordinates?.lng),
  );
  if (!pts.length) return DEFAULT_CENTER;
  const sum = pts.reduce(
    (acc, n) => [acc[0] + n.coordinates.lat, acc[1] + n.coordinates.lng],
    [0, 0],
  );
  return [sum[0] / pts.length, sum[1] / pts.length];
};

const LiveGridMap = () => {
  const [nodes, setNodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await nodesApi.getMap();
      setNodes(res.data || []);
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load grid map');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useSocketReconnect(() => {
    load();
  });

  // Live updates: fold incoming readings into the matching marker's lastReading.
  useSocketEvent(SOCKET_EVENTS.SERVER.NEW_READING, (reading) => {
    if (!reading?.nodeId) return;
    const id = String(reading.nodeId);
    setNodes((prev) =>
      prev.map((n) =>
        n.id === id
          ? {
              ...n,
              lastReading: {
                energyGenerated: Number(reading.energyGenerated) || 0,
                energyConsumed: Number(reading.energyConsumed) || 0,
                timestamp: reading.timestamp || n.lastReading?.timestamp || null,
                unit: reading.unit || n.lastReading?.unit || 'kW',
              },
            }
          : n,
      ),
    );
  });

  const center = useMemo(() => computeCenter(nodes), [nodes]);

  const mapSkeleton = (
    <div role="status" aria-label="Loading map">
      <Skeleton className="w-full h-80" />
    </div>
  );

  return (
    <section className="panel flex flex-col min-w-0">
      <div className="flex flex-wrap justify-between items-center gap-3 px-4 py-3 border-b border-line">
        <h2 className="panel-title">Live map</h2>
        <SocketStatusBadge />
      </div>

      <div className="p-4">
        {loading ? (
          mapSkeleton
        ) : error ? (
          <ErrorState title="Could not load the grid map" message={error} onRetry={load} />
        ) : nodes.length === 0 ? (
          <Empty title="No nodes with coordinates yet" description="Set node coordinates in the admin console to see them on the map." />
        ) : (
          <Suspense fallback={mapSkeleton}>
            <LeafletGridMap nodes={nodes} center={center} zoom={4} />
          </Suspense>
        )}
      </div>

      {!loading && !error && nodes.length > 0 && (
        <ul className="px-4 pb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {[
            ['bg-chart-1', 'Producer'],
            ['bg-chart-5', 'Consumer'],
            ['bg-chart-4', 'Prosumer'],
            ['bg-warning', 'Maintenance'],
            ['bg-chart-3', 'Inactive or failed'],
          ].map(([dot, label]) => (
            <li key={label} className="inline-flex items-center gap-1">
              <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" /> {label}
            </li>
          ))}
          <li className="ml-auto">{nodes.length} mapped</li>
        </ul>
      )}
    </section>
  );
};

export default React.memo(LiveGridMap);
