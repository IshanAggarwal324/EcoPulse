import React, { memo, useState, useEffect, useRef } from 'react';
import { getProvider } from '../utils/blockchain';
import { useWalletState, useWalletActions } from '../context/WalletContext';
import { logClientError, logClientWarn } from '../utils/clientLogger';

const BLOCK_POLL_MS = parseInt(import.meta.env.VITE_BLOCK_POLL_MS || '15000', 10);

const BlockchainStatus = memo(function BlockchainStatus() {
  const { account, chainId, isCorrectNetwork, expectedChainId } = useWalletState();
  const { ensureNetwork } = useWalletActions();
  const [blockNumber, setBlockNumber] = useState(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    const fetchBlock = async () => {
      if (document.hidden) return;
      try {
        const provider = getProvider();
        if (provider) {
          const block = await provider.getBlockNumber();
          setBlockNumber(block.toString());
        }
      } catch (err) {
        logClientWarn('BlockchainStatus', 'Block fetch failed', { message: err.message });
      }
    };

    const stop = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    const start = () => {
      stop();
      if (!account) return;
      fetchBlock();
      intervalRef.current = setInterval(fetchBlock, BLOCK_POLL_MS);
    };

    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    if (account) {
      start();
      document.addEventListener('visibilitychange', onVisibility);
    } else {
      setBlockNumber(null);
    }

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [account, chainId]);

  return (
    <section className="panel panel-pad">
      <h2 className="panel-title mb-3">Network</h2>

      {!account ? (
        <p className="text-muted text-13">Connect a wallet to view network details.</p>
      ) : (
        <div className="space-y-3">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted">Chain ID</dt>
            <dd className="text-fg font-mono tabular-nums">{chainId ?? 'Loading...'}</dd>
            <dt className="text-muted">Latest block</dt>
            <dd className="text-fg font-mono tabular-nums">{blockNumber || 'Loading...'}</dd>
          </dl>

          {isCorrectNetwork ? (
            <span className="badge badge-success">
              {String(expectedChainId) === '31337' ? 'Hardhat local node' : 'Correct network'}
            </span>
          ) : (
            <div className="notice bg-warning-soft border-warning-line text-warning-text">
              <p className="flex-1">Wrong network (expected {expectedChainId}).</p>
              <button
                type="button"
                onClick={() => ensureNetwork().catch((err) => logClientError('BlockchainStatus', err))}
                className="btn btn-secondary btn-sm"
              >
                Switch network
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
});

export default BlockchainStatus;
