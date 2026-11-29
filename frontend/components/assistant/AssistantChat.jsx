import React, { useState, useRef, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { MessageCircle, X, Send, FileText, Loader2, Trash2 } from 'lucide-react';
import ChatMessage from './ChatMessage';
import ReportWizardModal from './ReportWizardModal';
import SuggestedPrompts from './SuggestedPrompts';
import useAssistantChat from '../../hooks/useAssistantChat';

const AssistantChat = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const { messages, isLoading, sendMessage, generateReport, clearMessages } = useAssistantChat();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    sendMessage(input);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleReportConfirm = (opts) => {
    setWizardOpen(false);
    generateReport(opts);
  };

  const handleSuggestedPrompt = (prompt) => {
    sendMessage(prompt);
  };

  const isEmpty = messages.length === 0;

  return (
    <>
      <Dialog.Root open={open} onOpenChange={setOpen} modal={false}>
        {!open && (
          <Dialog.Trigger asChild>
            <button type="button" className="btn btn-secondary btn-lg fixed bottom-4 right-4 z-30 w-12 px-0 rounded-full shadow-raised" aria-label="Open assistant">
              <MessageCircle size={16} />
            </button>
          </Dialog.Trigger>
        )}

        <Dialog.Portal>
          {/* Non-modal: the page stays usable, so outside clicks do not close it. */}
          <Dialog.Content
            aria-describedby={undefined}
            onInteractOutside={(e) => e.preventDefault()}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              inputRef.current?.focus();
            }}
            className="fixed bottom-4 right-4 z-40 flex flex-col w-[min(24rem,calc(100vw-2rem))] h-[min(32rem,calc(100dvh-2rem))] bg-raised border border-line rounded-md shadow-overlay overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-line">
              <Dialog.Title className="text-sm font-semibold text-fg truncate">Assistant</Dialog.Title>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setWizardOpen(true)} className="btn btn-ghost btn-sm">
                  <FileText size={14} />
                  Report
                </button>
                <button type="button" onClick={clearMessages} className="btn btn-ghost btn-sm btn-icon" title="Clear chat" aria-label="Clear chat">
                  <Trash2 size={14} />
                </button>
                <Dialog.Close asChild>
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Close assistant">
                    <X size={16} />
                  </button>
                </Dialog.Close>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" aria-live="polite">
              {isEmpty && (
                <div className="flex flex-col items-start justify-end h-full gap-3">
                  <div>
                    <p className="text-sm font-medium text-fg">Ask about grid energy, trading or forecasts</p>
                    <p className="text-13 text-muted">The assistant can look up live figures, generate reports and explain how things work. Answers are AI generated.</p>
                  </div>
                  <SuggestedPrompts onSelect={handleSuggestedPrompt} />
                </div>
              )}

              {messages.map((msg, i) => (
                <ChatMessage
                  key={i}
                  role={msg.role}
                  content={msg.content}
                  disclaimer={msg.disclaimer}
                  sources={msg.sources}
                  highlights={msg.highlights}
                  walletWarning={msg.walletWarning}
                />
              ))}

              {isLoading && (
                <p role="status" className="flex items-center gap-2 text-13 text-muted">
                  <Loader2 size={14} className="animate-spin" /> Thinking...
                </p>
              )}

              <div ref={messagesEndRef} />
            </div>

            <div className="flex items-center gap-2 px-3 py-3 border-t border-line">
              <input
                ref={inputRef}
                type="text"
                aria-label="Message"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isLoading ? 'Waiting for response...' : 'Ask about your energy data'}
                disabled={isLoading}
                className="input flex-1"
              />
              <button type="button" onClick={handleSend} disabled={isLoading || !input.trim()} className="btn btn-primary btn-icon" aria-label="Send message">
                <Send size={16} />
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ReportWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onConfirm={handleReportConfirm}
      />
    </>
  );
};

export default React.memo(AssistantChat);
