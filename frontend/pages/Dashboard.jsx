import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Zap, Sun, Wind, Home, RefreshCw } from 'lucide-react';
import Button from '../components/kit/Button';
import { Tabs, TabPanel } from '../components/kit/Tabs';
import { ErrorState } from '../components/kit/States';
import SectionTitle from '../components/ui/SectionTitle';
import { useWalletState } from '../context/WalletContext';
import { analyticsApi, nodesApi, forecastApi, ApiError } from '../utils/api';
import { useToast } from '../context/ToastContext';
import { useSocketReconnect } from '../context/SocketContext';
import { useDashboardRealtime } from '../hooks/useDashboardRealtime';
import { applyFullSummary } from '../utils/dashboardRealtime';
import DashboardSummaryCards from '../components/dashboard/DashboardSummaryCards';
import DashboardWalletSection from '../components/dashboard/DashboardWalletSection';
import DashboardNodePanel from '../components/dashboard/DashboardNodePanel';
import LiveGridPanel from '../components/dashboard/LiveGridPanel';
import LiveGridMap from '../components/dashboard/LiveGridMap';
import PageLoader from '../components/ui/PageLoader';

const SOURCE_ICONS = {
  solar: <Sun size={16} />,
  wind: <Wind size={16} />,
  home: <Home size={16} />,
};

const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [nodes, setNodes] = useState([]);
  const [liveReadings, setLiveReadings] = useState([]);
  const { account } = useWalletState();
  const [forecastStatus, setForecastStatus] = useState('Loading...');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [gridView, setGridView] = useState('chart');
  const toast = useToast();

  useDashboardRealtime({ setSummary, setLiveReadings });

  const loadDashboard = useCallback(async (wallet, { silent = false } = {}) => {
    try {
      if (!silent) setRefreshing(true);
      setError(null);
      const [summaryRes, nodesRes, forecastData] = await Promise.all([
        analyticsApi.getSummary(wallet ? { wallet } : {}),
        nodesApi.getAll(),
        forecastApi.get(),
      ]);

      const { summary: nextSummary, readings } = applyFullSummary(summaryRes.data);
      if (nextSummary) setSummary(nextSummary);
      if (readings) setLiveReadings(readings);
      setNodes(nodesRes.data || []);

      if (forecastData.predictions?.length) {
        setForecastStatus(forecastData.meta?.useDummyData ? 'Ready (demo)' : 'Ready');
      } else {
        setForecastStatus('Offline');
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Failed to load dashboard data';
      setError(message);
      setForecastStatus('Error');
      if (!silent) toast.error(message);
      return false;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    return true;
  }, [toast]);

  useEffect(() => {
    loadDashboard(account);
  }, [account, loadDashboard]);

  useSocketReconnect(() => {
    loadDashboard(account, { silent: true });
    toast.info('Live connection restored — dashboard synced');
  });

  const energy = summary?.energy || {};
  const nodeStats = summary?.nodes || {};
  const tradeStats = summary?.trades || {};
  const carbon = summary?.carbon || {};

  const nodeStatus = useMemo(
    () => nodes.slice(0, 5).map((node) => ({
      id: node._id,
      name: node.name,
      type: node.nodeType === 'consumer' ? 'Consumption' : 'Generation',
      status: node.status === 'active' ? 'Active' : node.status,
      output: '—',
      icon: SOURCE_ICONS[node.sourceType] || <Zap size={16} />,
    })),
    [nodes],
  );

  const handleRefresh = useCallback(async () => {
    const ok = await loadDashboard(account);
    if (ok) toast.success('Dashboard updated');
  }, [account, loadDashboard, toast]);

  const refreshAction = (
    <Button variant="primary" loading={refreshing} onClick={handleRefresh}>
      <RefreshCw size={16} />
      Refresh data
    </Button>
  );

  if (loading) {
    return <PageLoader message="Loading dashboard" />;
  }

  const needsAttention = nodes.filter((node) => node.status && node.status !== 'active');

  return (
    <div className="space-y-6 pb-8">
      <SectionTitle title="Dashboard" action={refreshAction} />

      {error && <ErrorState title="Could not load the dashboard" message={error} onRetry={handleRefresh} />}

      {needsAttention.length > 0 && (
        <div role="status" className="notice bg-warning-soft border-warning-line text-warning-text">
          <p className="min-w-0 break-words">
            <span className="font-medium">
              {needsAttention.length} {needsAttention.length === 1 ? 'node needs' : 'nodes need'} attention:
            </span>{' '}
            {needsAttention.slice(0, 5).map((node) => `${node.name} (${node.status})`).join(', ')}
            {needsAttention.length > 5 && ` and ${needsAttention.length - 5} more`}
          </p>
        </div>
      )}

      <DashboardSummaryCards
        loaded={!!summary}
        energy={energy}
        nodeStats={nodeStats}
        tradeStats={tradeStats}
        carbon={carbon}
        forecastStatus={forecastStatus}
      />

      <Tabs
        value={gridView}
        onValueChange={setGridView}
        label="Grid view"
        items={[{ value: 'chart', label: 'Analytics' }, { value: 'map', label: 'Live map' }]}
      >
        <div className="mt-3 grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <TabPanel value="chart" className="lg:col-span-2 min-w-0">
            <LiveGridPanel liveReadings={liveReadings} />
          </TabPanel>
          <TabPanel value="map" className="lg:col-span-2 min-w-0">
            <LiveGridMap />
          </TabPanel>
          <DashboardNodePanel nodeStatus={nodeStatus} />
        </div>
      </Tabs>

      <DashboardWalletSection />
    </div>
  );
};

export default Dashboard;
