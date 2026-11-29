import React from 'react';

const DEFAULT_PROMPTS = [
  'What is the total grid energy generated?',
  'How much energy was consumed this week?',
  'Show me the grid trading volume',
];

const SuggestedPrompts = ({ prompts, onSelect }) => {
  const items = prompts || DEFAULT_PROMPTS;

  return (
    <div className="flex flex-col items-start gap-1">
      {items.map((prompt) => (
        <button
          key={prompt}
          type="button"
          onClick={() => onSelect?.(prompt)}
          className="btn btn-secondary btn-sm h-auto py-1 whitespace-normal text-left"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
};

export default React.memo(SuggestedPrompts);
