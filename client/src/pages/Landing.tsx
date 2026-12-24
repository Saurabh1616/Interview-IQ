import { ChevronDown, Menu as MenuIcon, Mic, Moon, Sun, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Logo } from '@/components/Logo';
import { ScoreScale } from '@/components/Score';
import { AdaptiveDemo } from '@/components/landing/AdaptiveDemo';
import { HeroTranscript } from '@/components/landing/HeroTranscript';
import { LinkButton, Skeleton, Tag } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { cx } from '@/utils/labels';

// The chart library is only fetched when someone scrolls near it.
const ProductPreview = lazy(() => import('@/components/landing/ProductPreview').then((m) => ({ default: m.ProductPreview })));
const ProgressShowcase = lazy(() => import('@/components/landing/ProgressShowcase').then((m) => ({ default: m.ProgressShowcase })));

const LINKS = [['#how', 'How it works'], ['#features', 'Features'], ['#progress', 'Progress'], ['#faq', 'Questions']];
const wrap = 'mx-auto max-w-[76rem] px-5 sm:px-8';

function WhenNear({ children, height }: { children: ReactNode; height: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '500px' });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const holder = <Skeleton className={height} />;
  return <div ref={ref}>{near ? <Suspense fallback={holder}>{children}</Suspense> : holder}</div>;
}

function Nav() {
  const { user } = useAuth();
  const { theme, setChoice } = useTheme();
  const [open, setOpen] = useState(false);
  const account = user ? <LinkButton to="/dashboard" size="sm">Open dashboard</LinkButton> : (
    <>
      <LinkButton to="/login" variant="ghost" size="sm">Log in</LinkButton>
      <LinkButton to="/signup" size="sm">Sign up</LinkButton>
    </>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className={cx(wrap, 'flex h-16 items-center gap-8')}>
        <Link to="/" aria-label="InterviewIQ home"><Logo /></Link>
        <nav aria-label="Main" className="hidden gap-6 text-sm text-mute md:flex">
          {LINKS.map(([to, label]) => <a key={to} href={to} className="transition-colors hover:text-fg">{label}</a>)}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={() => setChoice(theme === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} className="rounded-md p-2 text-mute hover:text-fg">
            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
          <div className="hidden items-center gap-1.5 md:flex">{account}</div>
          <button onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-nav" aria-label="Menu" className="rounded-md p-2 md:hidden">{open ? <X className="size-5" /> : <MenuIcon className="size-5" />}</button>
        </div>
      </div>
      {open && (
        <div id="mobile-nav" className="border-t border-line px-5 pt-2 pb-5 md:hidden">
          <nav aria-label="Main" className="mb-4 flex flex-col">{LINKS.map(([to, label]) => <a key={to} href={to} onClick={() => setOpen(false)} className="border-b border-line py-3">{label}</a>)}</nav>
          <div className="flex gap-2">{account}</div>
        </div>
      )}
    </header>
  );
}

const STEPS = [
  ['Upload your resume', 'We pull out your projects, tools and jobs. You can check what was found.'],
  ['Paste the job posting', 'See what your resume already covers, and where the interviewer will push.'],
  ['Take the interview', 'One question at a time, typed or spoken, against a clock.'],
  ['Read the notes', 'Comments on your exact words, a stronger version, and what to practice next.'],
];

const FEATURES: { title: string; body: string; specimen: ReactNode }[] = [
  {
    title: 'Questions about your work',
    body: 'Not “what is a closure”. You are asked why you built the thing on your resume the way you did, and what you would change.',
    specimen: <p className="voice text-[1.25rem] leading-snug">Your internship cut report times from nine seconds to two. How did you find out what was slow?</p>,
  },
  {
    title: 'Behavioral answers, taken apart',
    body: 'Stories are checked for situation, task, action and result, so you can see which part you left out.',
    specimen: (
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm">
        {[['Situation', 'Clear', 'text-good'], ['Task', 'Partly there', 'text-accent-text'], ['Action', 'Clear', 'text-good'], ['Result', 'Missing', 'text-warn']].map(([k, v, c]) => <div key={k} className="flex justify-between gap-2 bg-card px-3.5 py-3"><dt className="font-medium">{k}</dt><dd className={c}>{v}</dd></div>)}
      </dl>
    ),
  },
  {
    title: 'Say it out loud',
    body: 'Press Speak and your browser turns your voice into text you can edit before submitting. Only the words are assessed, never your tone or accent.',
    specimen: <div className="flex items-center gap-3 rounded-lg border border-line-strong px-4 py-3.5"><Mic className="size-4 shrink-0 text-accent-text" /><span className="voice text-[1.0625rem]">so the first thing I did was look at the logs</span></div>,
  },
  {
    title: 'Scores you can question',
    body: 'Six criteria, marked separately and weighted for the kind of question. A long answer earns nothing for being long.',
    specimen: <div className="space-y-2.5">{[['Correctness', 8], ['Depth', 6], ['Practical examples', 3]].map(([k, v]) => <div key={k} className="flex items-center justify-between text-sm"><span>{k}</span><span className="flex items-center gap-3"><ScoreScale score={v as number} size="sm" className="w-28" /><span className="nums w-4 text-right font-medium">{v}</span></span></div>)}</div>,
  },
  {
    title: 'Weak spots, again',
    body: 'Start a short interview that concentrates on what scored lowest last time, with new questions. Or export the whole session as a PDF.',
    specimen: <div className="flex flex-wrap items-center gap-2"><span className="mr-1 text-sm text-mute">Next interview concentrates on</span><Tag tone="accent">Testing</Tag><Tag tone="accent">Conflict</Tag></div>,
  },
];

const FAQ = [
  ['Is the compatibility score my chance of getting the job?', 'No. It is an AI estimate of how much of a posting your resume shows evidence for. Hiring depends on many things no resume contains.'],
  ['How accurate is the feedback?', 'Treat it as a well-read colleague’s opinion. It is good at spotting vague claims and missing pieces, and it can be wrong about technical detail. If a note surprises you, check it.'],
  ['What happens to my resume?', 'It is stored with your account and only you can open it. When you practice, its text is sent to the AI provider that writes your questions. Deleting a resume removes the file and everything extracted from it.'],
  ['Does it judge how I sound?', 'No. If you answer by voice, your browser converts speech to text, and only that text is assessed.'],
  ['Which browsers support voice?', 'Chrome, Edge and Safari can turn speech into text. In other browsers you type your answers, and everything else works the same.'],
  ['Can I practice without a job posting?', 'Yes. A role is enough to start. Adding a resume and a posting makes the questions more specific.'],
];

function SectionHead({ title, body }: { title: string; body?: string }) {
  return (
    <div className="mb-12 max-w-2xl">
      <h2 className="text-[2rem] leading-[1.12] tracking-[-0.03em] sm:text-[2.625rem]">{title}</h2>
      {body && <p className="mt-4 text-lg text-mute">{body}</p>}
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const start = user ? '/interviews/new' : '/signup';
  useEffect(() => {
    document.title = 'InterviewIQ: practice interviews built from your resume';
  }, []);
  return (
    <div>
      <Nav />
      <main>
        <section className={cx(wrap, 'pt-14 pb-20 sm:pt-24 sm:pb-28')}>
          <div className="grid items-end gap-x-16 gap-y-7 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <h1 className="text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.045em] sm:text-[4rem] lg:text-[4.75rem]">Your next interview deserves better preparation.</h1>
            <div className="lg:pb-2">
              <p className="text-lg text-mute">Practice with questions written from your resume and the job you want. Then see your own words, marked up.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <LinkButton to={start} size="lg">Start practicing</LinkButton>
                <a href="#features" className="inline-flex h-12 items-center rounded-[7px] border border-line-strong px-6 font-medium transition-colors hover:bg-card">Explore features</a>
              </div>
            </div>
          </div>
          <div className="mt-14 sm:mt-20"><HeroTranscript /></div>
        </section>

        <section aria-label="Product preview" className="border-y border-line bg-panel py-20 sm:py-28">
          <div className={wrap}>
            <SectionHead title="Know where you stand before they ask" />
            <WhenNear height="h-[28rem]"><ProductPreview /></WhenNear>
          </div>
        </section>

        <section id="how" className={cx(wrap, 'py-20 sm:py-28')}>
          <SectionHead title="From resume to feedback in one sitting" body="A five-question interview takes about 15 minutes." />
          <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="border-t-2 border-line-strong pt-5">
                <span className="nums text-[1.75rem] leading-none font-semibold tracking-[-0.03em] text-accent-text">{i + 1}</span>
                <h3 className="mt-4 text-lg">{title}</h3>
                <p className="mt-1.5 text-mute">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className={cx(wrap, 'pb-20 sm:pb-28')}>
          <div className="grid gap-x-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)]">
            <div className="lg:sticky lg:top-28 lg:self-start"><SectionHead title="It reads what you wrote, not just how much" /></div>
            <div>
              {FEATURES.map((f) => (
                <div key={f.title} className="grid items-center gap-x-12 gap-y-6 border-t border-line py-10 first:border-0 first:pt-0 md:grid-cols-2">
                  <div><h3 className="text-xl">{f.title}</h3><p className="mt-2 text-mute">{f.body}</p></div>
                  <div>{f.specimen}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-panel py-20 sm:py-28">
          <div className={wrap}>
            <SectionHead title="The next question depends on your last answer" body="Do well and it pushes. Struggle and it steps back to the idea underneath, as a good interviewer would. Try it." />
            <AdaptiveDemo />
          </div>
        </section>

        <section id="progress" className={cx(wrap, 'py-20 sm:py-28')}>
          <WhenNear height="h-96"><ProgressShowcase /></WhenNear>
        </section>

        <section className={cx(wrap, 'pb-20 sm:pb-28')}>
          <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2">
            {[
              { title: 'If this is your first real interview', items: ['Turn coursework and side projects into stories an interviewer can follow.', 'Hear the awkward questions here first, with nobody watching.', 'Start at beginner. It gets harder when you are ready.'] },
              { title: 'If you have done this before', items: ['Practice explaining years of work in two minutes.', 'Rehearse system design at your level, on systems like the ones you run.', 'Find the gaps between your resume and a posting before a recruiter does.'] },
            ].map((g) => (
              <div key={g.title} className="bg-bg p-7 sm:p-11">
                <h2 className="text-2xl tracking-[-0.025em]">{g.title}</h2>
                <ul className="mt-6 space-y-4 text-[1.0625rem] text-mute">{g.items.map((t) => <li key={t}>{t}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <section id="faq" className={cx(wrap, 'grid gap-x-16 pb-24 sm:pb-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)]')}>
          <SectionHead title="Fair questions" />
          <div className="border-b border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-t border-line">
                <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-medium">{q}<ChevronDown className="size-5 shrink-0 text-mute transition-transform group-open:rotate-180" /></summary>
                <p className="max-w-2xl pb-6 text-[1.0625rem] text-mute">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-accent text-on-accent">
          <div className={cx(wrap, 'flex flex-wrap items-end justify-between gap-x-16 gap-y-8 py-20 sm:py-24')}>
            <h2 className="voice max-w-[19ch] text-[2.5rem] leading-[1.08] font-normal tracking-[-0.025em] sm:text-[3.75rem]">“So, tell me a little about yourself.”</h2>
            <div className="max-w-xs">
              <p className="text-lg">You know this one is coming. Answer it here first.</p>
              <Link to={start} className="mt-5 inline-flex h-12 items-center rounded-[7px] bg-on-accent px-6 font-medium text-accent transition-opacity hover:opacity-90 focus-visible:outline-on-accent">Start practicing</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className={cx(wrap, 'flex flex-wrap justify-between gap-x-16 gap-y-10 py-14')}>
        <div className="max-w-xs"><Logo /><p className="mt-3 text-mute">Prepare smarter. Interview better.</p></div>
        <div className="flex gap-16 text-sm">
          <nav aria-label="Product"><h2 className="mb-3 text-sm">Product</h2><ul className="space-y-2 text-mute">{LINKS.map(([to, l]) => <li key={to}><a href={to} className="hover:text-fg">{l}</a></li>)}</ul></nav>
          <nav aria-label="Account"><h2 className="mb-3 text-sm">Account</h2><ul className="space-y-2 text-mute">{(user ? [['/dashboard', 'Dashboard'], ['/settings', 'Settings']] : [['/signup', 'Sign up'], ['/login', 'Log in']]).map(([to, l]) => <li key={to}><Link to={to} className="hover:text-fg">{l}</Link></li>)}</ul></nav>
        </div>
        <p className="w-full border-t border-line pt-6 text-[0.8125rem] text-mute">Feedback is written by AI for practice. It does not predict hiring outcomes. Examples on this page are illustrations, not customer results.</p>
      </footer>
    </div>
  );
}
