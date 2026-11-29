import React from 'react';
import {
  FileText,
  BarChart3,
  LineChart,
  Wallet,
  Leaf,
  ArrowLeftRight,
  Sun,
  Receipt,
} from 'lucide-react';

const TYPE_ICON = {
  analytics: BarChart3,
  doc: FileText,
  reading: BarChart3,
  forecast: LineChart,
  wallet: Wallet,
  carbon: Leaf,
  trade: ArrowLeftRight,
  nodes: Sun,
  bill: Receipt,
};

const SourceChips = ({ sources }) => {
  if (!sources?.length) return null;

  return (
    <div className="flex flex-wrap gap-1 mt-2">
      {sources.map((src, i) => {
        const Icon = TYPE_ICON[src.type] || FileText;
        return (
          <span
            key={`${src.label}-${i}`}
            className="badge badge-neutral"
          >
            <Icon size={14} />
            {src.label}
          </span>
        );
      })}
    </div>
  );
};

export default React.memo(SourceChips);
