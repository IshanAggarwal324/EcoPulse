import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ChevronsUpDown, LogOut, Moon, Settings, Sun, X } from 'lucide-react';
import { Brand } from './Shell';
import Menu from './Menu';
import Address from './Address';
import SocketStatusBadge from '../ui/SocketStatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useWalletState } from '../../context/WalletContext';
import { getTheme, setTheme } from './theme';

const itemClass = ({ isActive }) =>
  `flex items-center gap-3 h-9 px-3 rounded-sm text-sm font-medium transition-colors [&_svg]:size-4 [&_svg]:shrink-0 ${
    isActive ? 'bg-accent-soft text-accent-text' : 'text-secondary hover:bg-sunken hover:text-fg'
  }`;

const initials = (name) =>
  String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('');

const ThemeToggle = () => {
  const [theme, setCurrent] = useState(getTheme);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm btn-icon shrink-0"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => {
        setTheme(next);
        setCurrent(next);
      }}
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
};

const WalletStatus = () => {
  const { account, isCorrectNetwork } = useWalletState();
  if (!account) return <p className="text-xs text-muted">Wallet not connected</p>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-1">
      <Address value={account} className="text-secondary" />
      {isCorrectNetwork === false && <span className="badge badge-warning">Wrong network</span>}
    </div>
  );
};

// sections: [{ label, links: [{ to, label, icon, end }] }]
const SideNav = ({ title, sections, onClose }) => {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const menuItems = [
    {
      label: 'Settings',
      icon: <Settings size={16} />,
      onSelect: () => {
        onClose?.();
        navigate('/settings');
      },
    },
    {
      label: 'Sign out',
      icon: <LogOut size={16} />,
      onSelect: () => {
        logout();
        toast.info('Signed out successfully');
      },
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 h-14 px-4 border-b border-line shrink-0">
        <Brand title={title} />
        {onClose && (
          <button type="button" onClick={onClose} className="btn btn-ghost btn-sm btn-icon lg:hidden" aria-label="Close menu">
            <X size={16} />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-2" aria-label={title}>
        {sections.map((section) => (
          <div key={section.label} className="mb-4">
            <p className="px-3 mb-1 text-xs font-medium text-muted">{section.label}</p>
            {section.links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} onClick={onClose} className={itemClass}>
                {link.icon}
                <span className="truncate">{link.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3 space-y-3 shrink-0">
        <SocketStatusBadge />
        <WalletStatus />
        {user && (
          <div className="flex items-center gap-1">
            <Menu
              side="top"
              align="start"
              items={menuItems}
              header={<p className="text-xs text-muted break-all">{user.email}</p>}
              trigger={(
                <button type="button" className="btn btn-ghost flex-1 min-w-0 justify-start px-2" aria-label={`Account menu for ${user.name}`}>
                  <span className="flex items-center justify-center size-6 rounded-full bg-sunken text-xs font-medium text-secondary shrink-0" aria-hidden="true">
                    {initials(user.name)}
                  </span>
                  <span className="truncate">{user.name}</span>
                  <ChevronsUpDown size={14} className="text-muted shrink-0" />
                </button>
              )}
            />
            <ThemeToggle />
          </div>
        )}
      </div>
    </div>
  );
};

export default SideNav;
