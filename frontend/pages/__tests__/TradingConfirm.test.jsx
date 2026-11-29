import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Listing and buying must not reach the contract until the user has confirmed
// quantity, price and total, and must then receive the same arguments as before.
const chain = vi.hoisted(() => ({
  listEnergy: vi.fn(),
  purchaseEnergy: vi.fn(),
  approveTokensIfNeeded: vi.fn(),
  createEscrow: vi.fn(),
  cancelListing: vi.fn(),
}));

vi.mock('../../utils/blockchain', () => ({
  ...chain,
  fetchAllListings: vi.fn().mockResolvedValue([]),
  mintDevTokens: vi.fn(),
  DEV_MINT_ENABLED: false,
}));

vi.mock('../../utils/api', () => {
  const empty = () => vi.fn().mockResolvedValue({ data: {} });
  return {
    marketplaceApi: {
      getOrders: vi.fn().mockResolvedValue({
        data: {
          orders: [{ listingId: 7, seller: '0xseller000000000000', energyAmount: 125, price: 13, unitPrice: 0.104 }],
        },
      }),
      getOrderBookDepth: vi.fn().mockResolvedValue({ data: null }),
      submitRating: empty(),
    },
    tradesApi: { getHistory: empty(), syncHistory: empty() },
    analyticsApi: { syncBlockchain: empty() },
    nodesApi: { getAll: vi.fn().mockResolvedValue({ data: [] }) },
    pricingApi: { getRecommendation: empty() },
    escrowApi: { indexTx: empty() },
  };
});

vi.mock('../../context/ToastContext', () => {
  const toast = { info: vi.fn(), success: vi.fn(), error: vi.fn() };
  return { useToast: () => toast };
});
vi.mock('../../context/SocketContext', () => ({ useSocketEvent: () => {}, useSocketReconnect: () => {} }));
vi.mock('../../context/WalletContext', () => {
  const wallet = {
    account: '0xbuyer0000000000000',
    isCorrectNetwork: true,
    connect: vi.fn(),
    reconnect: vi.fn(),
    ensureNetwork: vi.fn(),
    refreshBalance: vi.fn(),
  };
  return { useWallet: () => wallet };
});
vi.mock('../../components/trading/LiveTradeTicker', () => ({ default: () => null }));
vi.mock('../../components/trading/MyEscrowsPanel', () => ({ default: () => null }));
vi.mock('../../components/trading/EnergyFlowSankey', () => ({ default: () => null }));

import Trading from '../Trading';

const renderPage = () => render(<MemoryRouter><Trading /></MemoryRouter>);

describe('Trading confirmation step', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows quantity, price and total before listing, then lists with the typed values', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText('Energy amount'), '100');
    await user.type(screen.getByLabelText('Total price'), '10');
    await user.click(screen.getByRole('button', { name: 'Review listing' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('100 energy units')).toBeInTheDocument();
    expect(within(dialog).getByText('0.1000 CC / unit')).toBeInTheDocument();
    expect(within(dialog).getByText('10 CC')).toBeInTheDocument();
    expect(chain.listEnergy).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'List on marketplace' }));
    expect(chain.listEnergy).toHaveBeenCalledTimes(1);
    expect(chain.listEnergy).toHaveBeenCalledWith('100', '10');
  });

  it('sends nothing when the confirmation is cancelled', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Buy now' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(chain.approveTokensIfNeeded).not.toHaveBeenCalled();
    expect(chain.purchaseEnergy).not.toHaveBeenCalled();
  });

  it('buys with the order id and price after confirmation', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Buy now' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('13 CC')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Buy order' }));
    expect(chain.approveTokensIfNeeded).toHaveBeenCalledWith(13);
    expect(chain.purchaseEnergy).toHaveBeenCalledWith(7);
  });

  it('confirms escrow purchases with the same order fields', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Buy via escrow' }));
    expect(chain.createEscrow).not.toHaveBeenCalled();
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Lock funds in escrow' }));
    expect(chain.createEscrow).toHaveBeenCalledWith(7, '0xseller000000000000', 13);
  });
});
