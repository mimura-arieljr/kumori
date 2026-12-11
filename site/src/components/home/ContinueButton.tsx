import { useEffect, useState } from 'react';
import type { Lesson } from '../../lib/lesson-schema';
import { latestProgress, type LessonProgress } from '../../lib/progress';
import { safeStorage } from './storage';

interface Props {
  lessons: Lesson[];
  firstReady: { slug: string; title: string };
}

export function ContinueButton({ lessons, firstReady }: Props) {
  // The server has no saved progress, so it renders "Start" and the label updates after load.
  const [latest, setLatest] = useState<LessonProgress | null>(null);
  useEffect(() => setLatest(latestProgress(safeStorage(), lessons)), [lessons]);

  const href = `/lessons/${latest?.slug ?? firstReady.slug}/`;
  const label = latest ? `Continue: ${latest.title}, step ${latest.step} of ${latest.total}` : `Start: ${firstReady.title}`;
  return (
    <a className="btn primary cta" href={href}>
      {label}
    </a>
  );
}
