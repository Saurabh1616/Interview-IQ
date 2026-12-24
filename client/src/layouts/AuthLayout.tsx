import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '@/components/Logo';
import { ScoreScale } from '@/components/Score';

export function AuthLayout({ title, body, children, footer }: { title: string; body?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="self-start" aria-label="InterviewIQ home">
          <Logo />
        </Link>
        <main className="m-auto w-full max-w-sm py-12">
          <h1 className="text-[1.75rem] leading-tight tracking-[-0.025em]">{title}</h1>
          {body && <p className="mt-2 text-mute">{body}</p>}
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-8 text-sm text-mute">{footer}</p>}
        </main>
      </div>
      <aside aria-hidden className="hidden flex-col justify-center border-l border-line bg-panel px-14 xl:px-20 lg:flex">
        <p className="mb-5 text-sm text-mute">Three ways people answer the same question</p>
        <p className="voice max-w-lg text-[1.75rem] leading-snug">Why did you choose MongoDB for this project?</p>
        <div className="mt-10 max-w-lg space-y-8">
          {[
            ['It’s fast, and I already knew it.', 3.2],
            ['Our product data had different fields for each category, so documents fit better than tables.', 6.8],
            ['Each category had its own fields, so documents fit. The cost was no joins, so I copied the seller’s name into each listing and updated it in the background.', 9.1],
          ].map(([text, score]) => (
            <div key={text}>
              <p className="voice text-[1.1875rem] leading-relaxed">{text}</p>
              <div className="mt-3 flex items-center gap-3">
                <ScoreScale score={score as number} />
                <span className="nums text-sm font-medium">{(score as number).toFixed(1)}</span>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-10 text-[0.8125rem] text-mute">Example answers and scores, written by us.</p>
      </aside>
    </div>
  );
}
export const linkClass = 'font-medium text-accent-text underline-offset-4 hover:underline';
