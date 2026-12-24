import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { ScoreScale } from '@/components/Score';
import { BRANCHES } from './samples';

/** Pick an answer, see where the interview goes. */
export function AdaptiveDemo() {
  const [key, setKey] = useState<string>(BRANCHES[0].key);
  const branch = BRANCHES.find((b) => b.key === key)!;
  return (
    <div className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
      <div>
        <p className="mb-2 text-sm text-mute">Interviewer</p>
        <p className="voice text-[1.625rem] leading-snug">Why did you choose MongoDB for CampusCart?</p>
        <fieldset className="mt-7">
          <legend className="mb-3 text-sm text-mute">Choose an answer</legend>
          <div className="space-y-2.5">
            {BRANCHES.map((b) => (
              <label key={b.key} className="flex cursor-pointer gap-4 rounded-lg border border-line-strong px-4 py-3.5 transition-colors hover:bg-card has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
                <input type="radio" name="branch" className="mt-1.5 size-4 shrink-0 accent-accent" checked={b.key === key} onChange={() => setKey(b.key)} />
                <span className="voice text-[1.125rem] leading-snug">{b.answer}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="flex flex-col justify-center lg:border-l lg:border-line lg:pl-16" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={key} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="lg:min-h-72">
            <p className="text-sm text-mute">{branch.choice}</p>
            <div className="mt-3 flex items-center gap-4"><ScoreScale score={branch.score} className="w-44" /><span className="nums text-lg font-semibold">{branch.score.toFixed(1)}</span></div>
            <p className="mt-9 text-sm text-mute">Next question</p>
            <p className="voice mt-2 text-[1.625rem] leading-snug">{branch.next}</p>
            <p className="mt-4 text-sm font-medium text-accent-text">{branch.effect}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
