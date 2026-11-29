import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// The modals that replaced window.confirm and window.prompt must pass the same
// values to the same calls.
const api = vi.hoisted(() => ({
  deletePolicy: vi.fn(),
  enablePolicy: vi.fn(),
  signTypedData: vi.fn(),
}));

vi.mock('../../utils/api', () => ({
  autoTradingApi: {
    listPolicies: vi.fn().mockResolvedValue({
      data: [{ id: 'p1', nodeId: 'n1', enabled: false, maxTotalCcPerDay: 750 }],
    }),
    getEip712Domain: vi.fn().mockResolvedValue({
      data: { domain: {}, types: {}, suggested: { expiresAtUnix: 2000, nonce: 5 } },
    }),
    deletePolicy: api.deletePolicy,
    enablePolicy: api.enablePolicy,
    createPolicy: vi.fn(),
    disablePolicy: vi.fn(),
  },
  nodesApi: { getAll: vi.fn().mockResolvedValue({ data: [{ _id: 'n1', name: 'Roof array' }] }) },
  notificationApi: { list: vi.fn().mockResolvedValue({ data: {} }), markAllRead: vi.fn() },
}));
vi.mock('../../utils/blockchain', () => ({
  EXPECTED_CHAIN_ID: 31337,
  getProvider: () => ({ getSigner: async () => ({ signTypedData: api.signTypedData }) }),
}));
vi.mock('ethers', () => ({ ethers: {} }));
vi.mock('../../context/ToastContext', () => {
  const toast = { info: vi.fn(), success: vi.fn(), error: vi.fn() };
  return { useToast: () => toast };
});
vi.mock('../../context/SocketContext', () => ({ useSocketEvent: () => {} }));
vi.mock('../../context/WalletContext', () => ({
  useWallet: () => ({ account: '0xabc', isCorrectNetwork: true }),
}));

import AutoTrading from '../AutoTrading';

describe('Auto-trading dialogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.signTypedData.mockResolvedValue('0xsig');
  });

  it('deletes only after confirmation', async () => {
    const user = userEvent.setup();
    render(<AutoTrading />);
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(api.deletePolicy).not.toHaveBeenCalled();
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete policy' }));
    expect(api.deletePolicy).toHaveBeenCalledWith('p1');
  });

  it('signs and enables with the prefilled defaults', async () => {
    const user = userEvent.setup();
    render(<AutoTrading />);
    await user.click(await screen.findByRole('button', { name: 'Enable' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Continue to signature' }));

    await vi.waitFor(() => expect(api.enablePolicy).toHaveBeenCalled());
    expect(api.signTypedData.mock.calls[0][2]).toMatchObject({ maxEnergyKwh: 100n, maxTotalCc: 750n, nonce: 5n });
    expect(api.enablePolicy).toHaveBeenCalledWith('p1', {
      signature: '0xsig',
      maxEnergyKwh: 100,
      minUnitPriceCc: null,
      maxUnitPriceCc: null,
      maxTotalCc: 750,
      expiresAtUnix: 2000,
      nonce: 5,
    });
  });

  it('floors edited limits to whole numbers', async () => {
    const user = userEvent.setup();
    render(<AutoTrading />);
    await user.click(await screen.findByRole('button', { name: 'Enable' }));
    const energy = screen.getByLabelText(/maximum energy per auto-list/i);
    await user.clear(energy);
    await user.type(energy, '42');
    const total = screen.getByLabelText(/maximum total per auto-list/i);
    await user.clear(total);
    await user.type(total, '99.9');
    await user.click(screen.getByRole('button', { name: 'Continue to signature' }));

    await vi.waitFor(() => expect(api.enablePolicy).toHaveBeenCalled());
    expect(api.enablePolicy.mock.calls[0][1]).toMatchObject({ maxEnergyKwh: 42, maxTotalCc: 99 });
  });
});
