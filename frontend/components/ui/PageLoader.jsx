import React from 'react';
import { Skeleton } from '../kit/States';

// Page-shaped skeleton: header, a stat row, then a content block.
const PageLoader = ({ message = 'Loading' }) => (
  <div role="status" aria-label={message} className="space-y-4">
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-24 w-full" />
    <Skeleton className="h-64 w-full" />
  </div>
);

export default PageLoader;
