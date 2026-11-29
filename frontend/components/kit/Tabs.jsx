import React from 'react';
import * as RadixTabs from '@radix-ui/react-tabs';
import { cn } from './cn';

// items: [{ value, label, icon }]. Panels are <TabPanel value> children.
export const Tabs = ({ value, onValueChange, items, label, children, className, listClassName }) => (
  <RadixTabs.Root value={value} onValueChange={onValueChange} className={className}>
    <RadixTabs.List aria-label={label} className={cn('segmented', listClassName)}>
      {items.map((item) => (
        <RadixTabs.Trigger key={item.value} value={item.value} className="segment">
          {item.icon}
          {item.label}
        </RadixTabs.Trigger>
      ))}
    </RadixTabs.List>
    {children}
  </RadixTabs.Root>
);

export const TabPanel = RadixTabs.Content;
