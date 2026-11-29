import React, { useState } from 'react';
import { FileText, Zap, Globe, User, Mail } from 'lucide-react';
import Modal from '../kit/Modal';
import Button from '../kit/Button';

const PERIODS = [
  { value: '7d', label: '7 days', sub: 'Weekly snapshot' },
  { value: '14d', label: '14 days', sub: 'Fortnightly' },
  { value: '30d', label: '30 days', sub: 'Monthly overview' },
];

const SCOPES = [
  { value: 'personal', label: 'My activity', icon: User, desc: 'Wallet energy and profit' },
  { value: 'grid', label: 'Grid only', icon: Globe, desc: 'Grid-wide stats' },
  { value: 'both', label: 'Both', icon: Zap, desc: 'Personal + grid combined' },
];

const DELIVERIES = [
  { value: 'chat', label: 'Summary in chat', icon: FileText, desc: 'Quick read right here', disabled: false },
  { value: 'email', label: 'Email PDF', icon: Mail, desc: 'Detailed report to your email', disabled: false },
];

const OptionCard = ({ selected, onClick, label, sub, icon: Icon, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={selected}
    className={`w-full text-left p-3 rounded-sm border cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
      selected ? 'border-accent bg-accent-soft' : 'border-line hover:bg-sunken'
    }`}
  >
    <span className="flex items-center gap-3">
      {Icon && <Icon size={16} className="text-muted shrink-0" />}
      <span className="min-w-0">
        <span className="block text-sm font-medium text-fg">
          {label}
          {disabled && <span className="badge badge-neutral ml-2">Soon</span>}
        </span>
        {sub && <span className="block text-xs text-muted">{sub}</span>}
      </span>
    </span>
  </button>
);

const ReportWizardModal = ({ open, onClose, onConfirm }) => {
  const [step, setStep] = useState(0);
  const [period, setPeriod] = useState('7d');
  const [scope, setScope] = useState('both');
  const [delivery, setDelivery] = useState('chat');

  if (!open) return null;

  const TOTAL_STEPS = 3;

  const handleBack = () => setStep((s) => Math.max(0, s - 1));

  const handleNext = () => {
    if (step < TOTAL_STEPS - 1) {
      setStep((s) => s + 1);
    } else {
      onConfirm({ period, scope, delivery });
      setStep(0);
    }
  };

  const stepContent = [
    <div key="period" className="space-y-2">
      <p className="text-13 text-muted">Select report period</p>
      {PERIODS.map((p) => (
        <OptionCard
          key={p.value}
          selected={period === p.value}
          onClick={() => setPeriod(p.value)}
          label={p.label}
          sub={p.sub}
        />
      ))}
    </div>,

    <div key="scope" className="space-y-2">
      <p className="text-13 text-muted">What should the report cover?</p>
      {SCOPES.map((s) => (
        <OptionCard
          key={s.value}
          selected={scope === s.value}
          onClick={() => setScope(s.value)}
          label={s.label}
          sub={s.desc}
          icon={s.icon}
        />
      ))}
    </div>,

    <div key="delivery" className="space-y-2">
      <p className="text-13 text-muted">How would you like to receive it?</p>
      {DELIVERIES.map((d) => (
        <OptionCard
          key={d.value}
          selected={delivery === d.value}
          onClick={() => setDelivery(d.value)}
          label={d.label}
          sub={d.desc}
          icon={d.icon}
          disabled={d.disabled}
        />
      ))}
    </div>,
  ];

  return (
    <Modal
      open
      onClose={onClose}
      title="Generate report"
      description={`Step ${step + 1} of ${TOTAL_STEPS}`}
      footer={(
        <>
          <Button onClick={step === 0 ? onClose : handleBack}>{step === 0 ? 'Cancel' : 'Back'}</Button>
          <Button variant="primary" onClick={handleNext}>
            {step === TOTAL_STEPS - 1 ? 'Generate report' : 'Next'}
          </Button>
        </>
      )}
    >
      {stepContent[step]}
    </Modal>
  );
};

export default React.memo(ReportWizardModal);
