import { Check, PenLine } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Annotation } from '@/types';
import { cx } from '@/utils/labels';

interface Segment {
  text: string;
  note?: number;
}
/** Cuts the answer at each quoted phrase. Overlapping quotes keep the earlier one. */
export function segment(text: string, annotations: Annotation[]): { segments: Segment[]; notes: Annotation[] } {
  const spans = annotations
    .map((a) => ({ a, start: text.indexOf(a.quote) }))
    .filter((s) => s.start >= 0)
    .sort((x, y) => x.start - y.start);
  const segments: Segment[] = [];
  const notes: Annotation[] = [];
  let at = 0;
  for (const { a, start } of spans) {
    if (start < at) continue;
    if (start > at) segments.push({ text: text.slice(at, start) });
    segments.push({ text: a.quote, note: notes.length });
    notes.push(a);
    at = start + a.quote.length;
  }
  if (at < text.length) segments.push({ text: text.slice(at) });
  return { segments, notes };
}

const MARK = {
  strong: 'decoration-good hover:bg-good-soft data-active:bg-good-soft',
  weak: 'decoration-warn hover:bg-warn-soft data-active:bg-warn-soft',
};

/** The candidate's own words with the reviewer's notes beside them. */
export function AnnotatedAnswer({ text, annotations, className }: { text: string; annotations: Annotation[]; className?: string }) {
  const { segments, notes } = useMemo(() => segment(text, annotations), [text, annotations]);
  const [active, setActive] = useState<number | null>(null);
  const over = (n: number) => ({ onMouseEnter: () => setActive(n), onMouseLeave: () => setActive(null), onFocus: () => setActive(n), onBlur: () => setActive(null) });

  return (
    <div className={cx('grid gap-x-10 gap-y-5', notes.length > 0 && 'lg:grid-cols-[minmax(0,1fr)_16rem]', className)}>
      <p className="voice max-w-[62ch] text-[1.1875rem] leading-[1.65] break-words whitespace-pre-wrap">
        {segments.map((s, i) =>
          s.note === undefined ? (
            <span key={i}>{s.text}</span>
          ) : (
            <mark
              key={i}
              tabIndex={0}
              aria-label={`${s.text}. Note ${s.note + 1}: ${notes[s.note].note}`}
              data-active={active === s.note || undefined}
              className={cx('rounded-[3px] bg-transparent text-inherit underline decoration-2 underline-offset-[5px] transition-colors', MARK[notes[s.note].tone])}
              {...over(s.note)}
            >
              {s.text}
              <sup className="ml-0.5 inline-block font-sans text-[0.625rem] font-semibold text-mute">{s.note + 1}</sup>
            </mark>
          ),
        )}
      </p>
      {notes.length > 0 && (
        <ol className="space-y-1 text-sm">
          {notes.map((n, i) => (
            <li key={i} data-active={active === i || undefined} className="-mx-2 flex gap-2.5 rounded-md px-2 py-1.5 transition-colors data-active:bg-[color-mix(in_srgb,var(--fg)_6%,transparent)]" {...over(i)}>
              {n.tone === 'strong' ? <Check className="mt-0.5 size-4 shrink-0 text-good" aria-label="Strong" /> : <PenLine className="mt-0.5 size-4 shrink-0 text-warn" aria-label="Work on" />}
              <span>
                <span className="nums mr-1 text-mute">{i + 1}.</span>
                {n.note}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
