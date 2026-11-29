import React from 'react';
import * as RadixTooltip from '@radix-ui/react-tooltip';

const Tooltip = ({ content, children, side = 'top' }) => (
  <RadixTooltip.Provider delayDuration={200}>
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          side={side}
          sideOffset={4}
          className="z-[80] max-w-xs px-2 py-1 rounded-sm bg-raised border border-line shadow-raised text-xs text-fg break-all"
        >
          {content}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  </RadixTooltip.Provider>
);

export default Tooltip;
