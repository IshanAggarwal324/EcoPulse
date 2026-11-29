import React from 'react';
import { Star } from 'lucide-react';

const roundHalf = (n) => Math.round((Number(n) || 0) * 2) / 2;

const Stars = ({ value = 0, size = 12 }) => {
  const rounded = roundHalf(value);
  return (
    <div className="flex items-center" aria-label={`${rounded} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = rounded >= i ? 1 : rounded >= i - 0.5 ? 0.5 : 0;
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-line-strong" />
            <span
              className="absolute inset-0 overflow-hidden"
              style={{ width: `${fill * 100}%` }}
            >
              <Star size={size} className="text-warning fill-warning" />
            </span>
          </span>
        );
      })}
    </div>
  );
};

const ReputationBadge = ({ reputation }) => {
  const count = Number(reputation?.ratingCount) || 0;
  if (!count) {
    return (
      <span className="badge badge-neutral">
        Unrated
      </span>
    );
  }
  const avg = Number(reputation.avgScore) || 0;
  return (
    <span
      className="badge badge-neutral tabular-nums"
      title={`${avg.toFixed(1)} avg from ${count} rating${count === 1 ? '' : 's'}`}
    >
      <span className="font-semibold">{avg.toFixed(1)}</span>
      <Stars value={avg} />
      <span className="text-muted">({count})</span>
    </span>
  );
};

export default ReputationBadge;
