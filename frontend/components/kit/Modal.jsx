import React, { useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from './cn';

// Radix handles the focus trap, Escape and returning focus to the trigger.
// `busy` blocks dismissal while a request is in flight.
const Modal = ({ open, onClose, title, description, children, footer, busy = false, className }) => {
  // These dialogs are opened from state rather than a Radix trigger, so remember
  // what had focus when they opened and return it on close.
  const opener = useRef(null);
  if (open && !opener.current) opener.current = document.activeElement;
  const restoreFocus = (event) => {
    const target = opener.current;
    opener.current = null;
    if (target?.isConnected) {
      event.preventDefault();
      target.focus();
    }
  };

  const block = (event) => {
    if (busy) event.preventDefault();
  };
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next && !busy) onClose?.(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-scrim" />
        <Dialog.Content
          onCloseAutoFocus={restoreFocus}
          onEscapeKeyDown={block}
          onPointerDownOutside={block}
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'fixed z-[60] left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-md max-h-[calc(100dvh-2rem)] flex flex-col bg-raised border border-line rounded-md shadow-overlay',
            className,
          )}
        >
          <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-line">
            <div className="min-w-0">
              <Dialog.Title className="text-base font-semibold text-fg break-words">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="mt-1 text-13 text-muted">{description}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Close" disabled={busy}>
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>
          <div className="px-4 py-4 overflow-y-auto">{children}</div>
          {footer && (
            <div className="flex flex-wrap justify-end gap-2 px-4 py-3 border-t border-line">{footer}</div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default Modal;
