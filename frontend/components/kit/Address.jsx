import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import Tooltip from './Tooltip';
import { cn } from './cn';

// Wallet addresses and hashes: monospace, truncated in the middle, full value
// on hover or focus, with a copy button.
const Address = ({ value, head = 6, tail = 4, className }) => {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="text-muted">—</span>;
  const text = String(value);
  const short = text.length <= head + tail + 2 ? text : `${text.slice(0, head)}…${text.slice(-tail)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap', className)}>
      <Tooltip content={text}>
        <span tabIndex={0} className="font-mono text-13">{short}</span>
      </Tooltip>
      <button type="button" onClick={copy} className="btn btn-ghost btn-sm btn-icon" aria-label={copied ? 'Copied' : `Copy ${text}`}>
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </span>
  );
};

export default Address;
