import React, { useState } from 'react';
import Button from '../kit/Button';
import { useAuth } from '../../context/AuthContext';
import { useWallet } from '../../context/WalletContext';
import { useToast } from '../../context/ToastContext';
import { walletApi } from '../../utils/api';
import { signWalletLink } from '../../utils/walletLink';
import { validateWalletAddress } from '../../utils/validation';

const sameWallet = (a, b) => {
  if (!a || !b) return false;
  return String(a).toLowerCase() === String(b).toLowerCase();
};

const shortAddr = (addr) =>
  addr ? `${String(addr).slice(0, 6)}…${String(addr).slice(-4)}` : '';

/**
 * Module 8.4 — "Sign to link" wallet binding.
 *
 * Replaces the legacy free-text wallet field. A wallet may only be bound to the
 * account by signing an EIP-712 challenge issued by the server. Unlinking
 * requires the user's current password (re-auth) so a stolen session token can't
 * drop and relink a victim's wallet.
 */
const WalletLinkCard = () => {
  const { user, refreshUser } = useAuth();
  const { account, connect, connecting: walletConnecting } = useWallet();
  const toast = useToast();

  const [linking, setLinking] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [showUnlink, setShowUnlink] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [error, setError] = useState('');

  const linkedWallet = user?.walletAddress || null;
  const isVerified = Boolean(linkedWallet && user?.walletLinkedAt);
  // Connected wallet differs from (or isn't yet) the linked wallet.
  const needsLink = account && !sameWallet(account, linkedWallet);

  const handleLink = async () => {
    setError('');
    if (!account) {
      setError('Connect your wallet first.');
      return;
    }
    if (validateWalletAddress(account)) {
      setError('The connected account is not a valid wallet address.');
      return;
    }

    setLinking(true);
    try {
      const challenge = await walletApi.getChallenge(account);
      const typedData = challenge?.data?.typedData;
      if (!typedData) {
        throw new Error('Server did not return a valid challenge.');
      }
      const { signature, signer } = await signWalletLink(typedData);
      if (!sameWallet(signer, account)) {
        throw new Error('Signed wallet does not match the connected account.');
      }
      await walletApi.link({ wallet: account, signature });
      await refreshUser();
      toast.success('Wallet linked successfully.');
    } catch (err) {
      const msg = err?.message || 'Failed to link wallet.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLinking(false);
    }
  };

  const handleUnlink = async (e) => {
    e.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Enter your current password to unlink.');
      return;
    }
    setUnlinking(true);
    try {
      await walletApi.unlink({ currentPassword });
      await refreshUser();
      setShowUnlink(false);
      setCurrentPassword('');
      toast.success('Wallet unlinked.');
    } catch (err) {
      const msg = err?.message || 'Failed to unlink wallet.';
      setError(msg);
      toast.error(msg);
    } finally {
      setUnlinking(false);
    }
  };

  return (
    <section className="panel panel-pad">
      <h2 className="panel-title">Wallet linking</h2>
      <p className="panel-desc mb-3">
        Your wallet backs carbon credits, settlements and trades. Link it with a cryptographic signature, never by
        pasting an address.
      </p>

      {error && <p role="alert" className="notice mb-3 bg-danger-soft border-danger-line text-danger-text">{error}</p>}

      {/* Current state */}
      <div className="rounded-sm bg-sunken px-3 py-2 mb-3">
        {linkedWallet ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-13 text-fg font-mono break-all">{linkedWallet}</p>
              {isVerified ? (
                <span className="badge badge-success mt-1">
                  Verified{user?.walletLinkedAt ? ` ${new Date(user.walletLinkedAt).toLocaleDateString()}` : ''}
                </span>
              ) : (
                <span className="badge badge-warning mt-1">Entered manually. Sign to verify.</span>
              )}
            </div>
            {!showUnlink && <Button size="sm" onClick={() => setShowUnlink(true)}>Unlink</Button>}
          </div>
        ) : (
          <p className="text-sm text-muted">No wallet linked yet.</p>
        )}
      </div>

      {/* Unlink (password re-auth) */}
      {showUnlink && (
        <form onSubmit={handleUnlink} className="space-y-3">
          <div>
            <label htmlFor="unlink-password" className="field-label">Current password</label>
            <input
              id="unlink-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              maxLength={128}
              className="input"
            />
            <p className="field-hint">Required so a compromised session cannot change your wallet.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="danger" loading={unlinking}>Confirm unlink</Button>
            <Button
              variant="ghost"
              onClick={() => {
                setShowUnlink(false);
                setCurrentPassword('');
                setError('');
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Link / connect actions */}
      {!showUnlink && (
        needsLink ? (
          <Button loading={linking} onClick={handleLink}>
            {linking ? 'Sign in your wallet…' : `Sign to link ${shortAddr(account)}`}
          </Button>
        ) : !linkedWallet ? (
          <Button loading={walletConnecting} onClick={connect}>Connect wallet to link</Button>
        ) : (
          <p className="text-13 text-muted">Connected wallet matches your linked wallet.</p>
        )
      )}
    </section>
  );
};

export default WalletLinkCard;
