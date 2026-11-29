import React, { memo } from 'react';
import { ShieldCheck, Eye, Zap, Radio, Users as UsersIcon } from 'lucide-react';

const STYLES = {
  admin: 'badge-info',
  moderator: 'badge-info',
  prosumer: 'badge-neutral',
  grid_operator: 'badge-neutral',
  consumer: 'badge-neutral',
};

const ICONS = {
  admin: ShieldCheck,
  moderator: UsersIcon,
  prosumer: Zap,
  grid_operator: Radio,
  consumer: Eye,
};

const LABELS = {
  grid_operator: 'Grid operator',
};

const RoleBadge = memo(function RoleBadge({ role, className = '' }) {
  const normalized = (role || 'consumer').toLowerCase();
  const Icon = ICONS[normalized] || Eye;
  const fallbackLabel = normalized.charAt(0).toUpperCase() + normalized.slice(1);
  const label = LABELS[normalized] || fallbackLabel;

  return (
    <span className={`badge ${STYLES[normalized] || STYLES.consumer} ${className}`}>
      <Icon size={12} />
      {label}
    </span>
  );
});

export default RoleBadge;
