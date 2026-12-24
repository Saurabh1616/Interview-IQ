/** An opening quote with a reviewer's underline: something you said, marked up. */
export function Logo({ wordmark = true }: { wordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-[1.0625rem] font-semibold tracking-[-0.02em]">
      <svg viewBox="0 0 20 20" className="size-[1.375rem]" aria-hidden>
        <path fill="var(--fg)" d="M1 8.6C1 4.4 3.2 1.6 7 .5l.9 2C5.8 3.3 4.7 4.6 4.6 6.2h3.2V12H1zM11.2 8.6c0-4.2 2.2-7 6-8.1l.9 2c-2.1.8-3.2 2.1-3.3 3.7H18V12h-6.8z" />
        <rect x="1" y="15.8" width="17" height="3" fill="var(--accent)" />
      </svg>
      {wordmark && <span>InterviewIQ</span>}
    </span>
  );
}
