import type { KeyIdea as KeyIdeaData } from '../../lib/lesson-schema';

interface Props {
  idea: KeyIdeaData;
  // Position among several ideas in one step; the counter shows only when there are 2 or more.
  index?: number;
  total?: number;
}

export function KeyIdea({ idea, index = 1, total = 1 }: Props) {
  return (
    <div className="sc-key">
      <p className="sc-key-head sc-mono">
        <span>Key idea</span>
        {total > 1 && (
          <span className="sc-key-count">
            {index} of {total}
          </span>
        )}
      </p>
      <p className="sc-key-text">
        {idea.before}
        <em className="sc-key-em">{idea.emphasis}</em>
        {idea.after}
      </p>
    </div>
  );
}
