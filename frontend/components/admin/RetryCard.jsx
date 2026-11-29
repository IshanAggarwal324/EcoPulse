import React, { memo } from 'react';
import { ErrorState } from '../kit/States';

const RetryCard = memo(function RetryCard({ message = 'The request failed. Check the connection and try again.', onRetry }) {
  return <ErrorState message={message} onRetry={onRetry} />;
});

export default RetryCard;
