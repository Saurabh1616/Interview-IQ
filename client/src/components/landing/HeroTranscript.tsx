import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { AnnotatedAnswer } from '@/components/AnnotatedAnswer';
import { ScoreScale } from '@/components/Score';
import { cx } from '@/utils/labels';
import { ATTEMPTS } from './samples';

/** One question, answered twice. Switching between the tries is the pitch. */
export function HeroTranscript() {
  const [index, setIndex] = useState(0);
  const attempt = ATTEMPTS[index];
  return (
    <figure className="overflow-hidden rounded-2xl border border-line-strong bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-b border-line px-5 py-4 sm:px-9">
        <div role="group" aria-label="Which attempt to show" className="flex rounded-lg bg-panel p-1">
          {ATTEMPTS.map((a, i) => (
            <button key={a.label} aria-pressed={i === index} onClick={() => setIndex(i)} className={cx('relative rounded-md px-4 py-1.5 text-sm font-medium transition-colors', i === index ? 'text-on-accent' : 'text-mute hover:text-fg')}>
              {i === index && <motion.span layoutId="attempt" className="absolute inset-0 rounded-md bg-accent" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
              <span className="relative">{a.label}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <ScoreScale score={attempt.score} className="h-4 w-36 sm:w-48" />
          <span className="nums w-12 text-right text-2xl font-semibold tracking-[-0.03em]">{attempt.score.toFixed(1)}</span>
        </div>
      </div>
      <div className="px-5 pt-7 pb-8 sm:px-9 sm:pt-9 sm:pb-10">
        <p className="voice mb-6 text-[1.1875rem] text-mute italic">Tell me about a time you made something faster.</p>
        <div className="grid">
          {/* The hidden copy of the taller version reserves its height, so switching never moves the page. */}
          {ATTEMPTS.map((a) => (
            <div key={a.label} aria-hidden inert className="invisible col-start-1 row-start-1">
              <AnnotatedAnswer text={a.text} annotations={a.annotations} className="hero-answer" />
            </div>
          ))}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={index} className="col-start-1 row-start-1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
              <AnnotatedAnswer text={attempt.text} annotations={attempt.annotations} className="hero-answer" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <figcaption className="sr-only">An example answer with a reviewer’s notes, before and after practice.</figcaption>
    </figure>
  );
}
