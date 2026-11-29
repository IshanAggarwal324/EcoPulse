import React, { memo } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ADMIN_NAV_LINKS } from '../../utils/adminNav';
import SideNav from '../kit/SideNav';

const SECTIONS = [
  { label: 'Operations', links: ADMIN_NAV_LINKS },
  { label: 'EcoPulse', links: [{ to: '/', label: 'Back to app', icon: <ArrowLeft />, end: true }] },
];

const AdminSidebar = memo(function AdminSidebar({ onClose }) {
  return <SideNav title="Admin console" sections={SECTIONS} onClose={onClose} />;
});

export default AdminSidebar;
