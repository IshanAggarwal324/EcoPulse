import React, { memo } from 'react';
import { useWalletState, useWalletActions } from '../context/WalletContext';
import { logClientError } from '../utils/clientLogger';
import Address from './kit/Address';

const WalletConnect = memo(function WalletConnect() {
  const {
    account,
    balance,
    connecting,
    reconnecting,
    error,
    isCorrectNetwork,
    expectedChainId,
    hadPreviousSession,
  } = useWalletState();

  const {
    connect,
    reconnect,
    disconnect,
    ensureNetwork,
  } = useWalletActions();

  const handleConnect = async () => {
    try {
      if (hadPreviousSession) {
        await reconnect();
      } else {
        await connect();
      }
    } catch {
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      await ensureNetwork();
    } catch (err) {
      logClientError('WalletConnect', err, { phase: 'switchNetwork' });
    }
  };

  const connectLabel = reconnecting
    ? 'Reconnecting...'
    : connecting
      ? 'Connecting...'
      : hadPreviousSession
        ? 'Reconnect wallet'
        : 'Connect wallet';

  return (
    <section className="panel panel-pad">
      <h2 className="panel-title mb-3">Wallet</h2>

      {reconnecting && <p className="text-muted text-sm mb-3">Restoring wallet session...</p>}
      {error && <p role="alert" className="text-danger-text text-sm mb-3">{error}</p>}

      {!account ? (
        <div className="space-y-3">
          <p className="text-muted text-13">
            Wallet address is stored in this browser tab only and expires after 4 hours.
            Avoid connecting on shared or public computers.
          </p>
          {hadPreviousSession && !reconnecting && (
            <p className="text-muted text-13">Previous session detected. Reconnect to continue trading.</p>
          )}
          <button type="button" onClick={handleConnect} disabled={connecting} className="btn btn-secondary">
            {connectLabel}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Address</dt>
            <dd className="text-fg min-w-0"><Address value={account} /></dd>
            <dt className="text-muted">Balance</dt>
            <dd className="text-fg tabular-nums break-all">{balance} CC</dd>
          </dl>
          <p className="text-muted text-13">
            Session active in this tab. Disconnect when finished, especially on shared devices.
          </p>

          {!isCorrectNetwork && (
            <div className="notice bg-warning-soft border-warning-line text-warning-text">
              <p className="flex-1">Wrong network. Expected chain ID {expectedChainId}.</p>
              <button type="button" onClick={handleSwitchNetwork} className="btn btn-secondary btn-sm">
                Switch network
              </button>
            </div>
          )}

          <button type="button" onClick={disconnect} className="btn btn-secondary">
            Disconnect wallet
          </button>
        </div>
      )}
    </section>
  );
});

export default WalletConnect;
