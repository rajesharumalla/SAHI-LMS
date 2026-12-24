import { useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { cn } from '../../lib/utils';
import { tr, useLanguage } from '../../lib/tr';

interface Question { before: string; after: string; answer: string }

/** Turn each key point into a fill-in-the-blank question by hiding its longest unused word. */
function buildQuestions(points: string[]): Question[] {
  const used = new Set<string>();
  return points.flatMap((point) => {
    const word = [...point.matchAll(/[\p{L}\p{M}]{4,}/gu)]
      .filter((match) => !used.has(match[0].toLowerCase()))
      .sort((a, b) => b[0].length - a[0].length)[0];
    if (!word) return [];
    used.add(word[0].toLowerCase());
    return [{ before: point.slice(0, word.index), answer: word[0].toLowerCase(), after: point.slice(word.index + word[0].length) }];
  });
}

/** Self-check built from the lesson's own key points. Nothing is graded or saved. */
export function QuickCheck({ lessonId, points }: { lessonId: string; points: string[] }) {
  useLanguage();
  const questions = useMemo(() => buildQuestions(points), [points]);
  const options = useMemo(() => questions.map(({ answer }) => answer).sort((a, b) => a.localeCompare(b)), [questions]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  useEffect(() => setAnswers({}), [lessonId]);

  const answered = Object.keys(answers).length;
  const score = questions.filter((question, index) => answers[index] === question.answer).length;

  if (questions.length < 2) return <p className="text-sm text-slate-600 dark:text-slate-300">{tr('This lesson has too few key points for a quick check.')}</p>;

  return (
    <div>
      <ol className="space-y-4">
        {questions.map((question, index) => {
          const chosen = answers[index];
          const correct = chosen === question.answer;
          return (
            <li key={question.answer}>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {question.before}
                <span className={cn('mx-0.5 inline-block min-w-[5.5rem] border-b-2 px-1 text-center font-semibold', !chosen ? 'border-slate-300 dark:border-slate-600' : correct ? 'border-emerald-400 text-emerald-700 dark:text-emerald-300' : 'border-rose-400 text-rose-700 dark:text-rose-300')}>
                  {chosen ?? <span className="sr-only">{tr('blank')}</span>}
                </span>
                {question.after}
              </p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={tr('Answers for question {0}', index + 1)}>
                {options.map((option) => {
                  const picked = chosen === option;
                  return (
                    <button
                      key={option} type="button" aria-pressed={picked} disabled={correct}
                      onClick={() => setAnswers((previous) => ({ ...previous, [index]: option }))}
                      className={cn(
                        'focus-ring inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition active:scale-95 disabled:cursor-default disabled:active:scale-100',
                        !picked && 'border-slate-200 bg-white text-slate-700 enabled:hover:border-brand-300 enabled:hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:enabled:hover:bg-slate-800',
                        picked && correct && 'border-emerald-300 bg-emerald-100 text-emerald-800 dark:bg-emerald-500/30 dark:text-emerald-50',
                        picked && !correct && 'border-rose-300 bg-rose-100 text-rose-800 dark:bg-rose-500/30 dark:text-rose-50',
                      )}
                    >
                      {picked && (correct ? <Check className="h-4 w-4" aria-hidden="true" /> : <X className="h-4 w-4" aria-hidden="true" />)}
                      {option}
                    </button>
                  );
                })}
              </div>
              <p role="status" className="mt-1.5 min-h-[18px] text-xs font-medium text-slate-600 dark:text-slate-300">{chosen ? (correct ? tr('Correct.') : tr('Not that one. Pick another word.')) : ''}</p>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{score === questions.length ? tr('All correct. You’re ready for the next lesson.') : tr('{0} of {1} correct', score, questions.length)}</p>
        <Button size="sm" variant="ghost" icon={RotateCcw} disabled={answered === 0} onClick={() => setAnswers({})}>{tr('Start again')}</Button>
      </div>
    </div>
  );
}
