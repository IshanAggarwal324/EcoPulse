import React from 'react';
import * as Dropdown from '@radix-ui/react-dropdown-menu';

// items: [{ label, icon, onSelect }]
const Menu = ({ trigger, items, header, align = 'end', side = 'bottom' }) => (
  <Dropdown.Root>
    <Dropdown.Trigger asChild>{trigger}</Dropdown.Trigger>
    <Dropdown.Portal>
      <Dropdown.Content
        align={align}
        side={side}
        sideOffset={4}
        className="z-[70] min-w-48 p-1 bg-raised border border-line rounded-md shadow-raised"
      >
        {header && <div className="px-3 py-2 border-b border-line mb-1">{header}</div>}
        {items.map((item) => (
          <Dropdown.Item
            key={item.label}
            onSelect={item.onSelect}
            className="flex items-center gap-2 h-9 px-3 rounded-sm text-sm text-secondary outline-none cursor-pointer data-[highlighted]:bg-sunken data-[highlighted]:text-fg"
          >
            {item.icon}
            {item.label}
          </Dropdown.Item>
        ))}
      </Dropdown.Content>
    </Dropdown.Portal>
  </Dropdown.Root>
);

export default Menu;
