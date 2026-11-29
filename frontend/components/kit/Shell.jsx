import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Menu as MenuIcon, Zap } from 'lucide-react';

export const Brand = ({ title }) => (
  <span className="flex items-center gap-2 min-w-0">
    <Zap size={16} className="text-accent shrink-0" aria-hidden="true" />
    <span className="text-base font-semibold text-fg truncate">{title}</span>
  </span>
);

// Fixed sidebar from `lg` up; below that the same nav opens in a drawer.
const Shell = ({ title, renderNav, children }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-bg">
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-line bg-surface">
        {renderNav(undefined)}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <header className="lg:hidden flex items-center justify-between gap-3 px-4 py-2 border-b border-line bg-surface shrink-0">
            <Brand title={title} />
            <Dialog.Trigger asChild>
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Open menu">
                <MenuIcon size={16} />
              </button>
            </Dialog.Trigger>
          </header>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim lg:hidden" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-50 flex w-[min(16rem,85vw)] flex-col border-r border-line bg-surface shadow-overlay lg:hidden"
            >
              <Dialog.Title className="sr-only">Navigation</Dialog.Title>
              {renderNav(() => setOpen(false))}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 lg:p-6">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
};

export default Shell;
