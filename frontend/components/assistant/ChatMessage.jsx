import React from 'react';
import SourceChips from './SourceChips';

const ChatMessage = ({ role, content, disclaimer, sources, highlights, walletWarning }) => {
  const isUser = role === 'user';

  return (
    <div className={`flex flex-col min-w-0 ${isUser ? 'items-end' : 'items-start'}`}>
      <p className="mb-1 text-xs text-muted">{isUser ? 'You' : 'Assistant, AI generated'}</p>
      <div
        className={`max-w-[90%] rounded-md px-3 py-2 text-sm whitespace-pre-wrap break-words text-fg ${
          isUser ? 'bg-accent-soft' : 'bg-sunken'
        }`}
      >
        {content}

        {highlights?.length > 0 && (
          <ul className="mt-2 list-disc pl-4 space-y-1 text-13 text-secondary">
            {highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        )}
      </div>

      {!isUser && <SourceChips sources={sources} />}

      {walletWarning && !isUser && <p className="mt-1 text-xs text-warning-text">{walletWarning}</p>}
      {disclaimer && !isUser && <p className="mt-1 text-xs text-muted">{disclaimer}</p>}
    </div>
  );
};

export default React.memo(ChatMessage);
