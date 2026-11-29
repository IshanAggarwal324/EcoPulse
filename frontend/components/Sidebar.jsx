import React, { memo } from 'react';
import { ShieldCheck } from 'lucide-react';
import { NAV_LINKS } from '../utils/constants';
import { hasAdminAccess } from '../utils/adminNav';
import { useAuth } from '../context/AuthContext';
import SideNav from './kit/SideNav';

const Sidebar = memo(function Sidebar({ onClose }) {
  const { user, hasPermission } = useAuth();
  const showAdmin = hasAdminAccess(user);

  // Module 8.2 — role-aware nav. A link may declare an optional `permission`
  // (or `roles[]`); links without a guard stay visible to everyone. This is UI
  // gating only — the server still authorizes every request.
  const visibleLinks = NAV_LINKS.filter((link) => {
    if (link.permission && !hasPermission(link.permission)) return false;
    if (link.roles?.length && !link.roles.includes(user?.role)) return false;
    return true;
  }).map((link) => ({ ...link, end: link.to === '/' }));

  const sections = [{ label: 'Navigation', links: visibleLinks }];
  if (showAdmin) {
    sections.push({
      label: 'Administration',
      links: [{ to: '/admin', label: 'Admin console', icon: <ShieldCheck /> }],
    });
  }

  return <SideNav title="EcoPulse" sections={sections} onClose={onClose} />;
});

export default Sidebar;
