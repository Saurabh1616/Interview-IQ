import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Mic, Square, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { AnnotatedAnswer } from '@/components/AnnotatedAnswer';
import { Feedback, SampleNotice } from '@/components/Feedback';
import { FullPageLoader } from '@/components/FullPageLoader';
import { Logo } from '@/components/Logo';
import { Button, ConfirmDialog, LinkButton, LoadError, Tag, Textarea } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { useTitle } from '@/hooks';
import { useSpeech } from '@/hooks/useSpeech';
import { api } from '@/services/api';
import type { Interview, Question } from '@/types';
import { CATEGORY_LABEL, DIFFICULTY_LABEL, TYPE_LABEL, cx, formatClock } from '@/utils/labels';

const MAX_LENGTH = 8000;
const draftKey = (questionId: string) => `iq:draft:${questionId}`;

function useRemaining(interview: Interview) {
  const deadline = interview.startedAt ? new Date(interview.startedAt).getTime() + interview.duration * 60_000 : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return deadline === null ? interview.duration * 60 : Math.max(0, Math.ceil((deadline - now) / 1000));
}

function Timer({ interview }: { interview: Interview }) {
  const left = useRemaining(interview);
  return (
    <div role="timer" aria-label={left ? `${Math.ceil(left / 60)} minutes left` : 'Time is up'} className={cx('nums text-sm font-medium', left === 0 ? 'text-bad' : left < 120 ? 'text-warn' : 'text-mute')}>
      {left === 0 ? 'Time is up' : formatClock(left)}
    </div>
  );
}

function Briefing({ interview, onStart, starting }: { interview: Interview; onStart: () => void; starting: boolean }) {
  const { supported } = useSpeech(() => {});
  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <Link to="/dashboard" className="self-start" aria-label="InterviewIQ dashboard"><Logo /></Link>
      <main className="m-auto w-full max-w-xl py-12">
        <h1 className="text-[2rem] leading-tight tracking-[-0.03em]">{interview.targetRole}{interview.company && <span className="text-mute"> at {interview.company}</span>}</h1>
        <p className="mt-2 text-mute">{TYPE_LABEL[interview.interviewType]} interview, {DIFFICULTY_LABEL[interview.difficulty].toLowerCase()}. {interview.questionCount} questions in {interview.duration} minutes.</p>
        {interview.focusSkills.length > 0 && <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-mute">Concentrating on {interview.focusSkills.map((s) => <Tag key={s} tone="accent">{s}</Tag>)}</p>}
        {interview.demo && <div className="mt-6"><SampleNotice>This is a demo interview. Questions come from a fixed set, and feedback is sample text rather than an evaluation of your answers.</SampleNotice></div>}
        <ul className="mt-8 divide-y divide-line border-y border-line">
          <li className="py-3.5">You see one question at a time. Answer as you would out loud, then submit.</li>
          <li className="py-3.5">You can skip a question, but you cannot go back to it.</li>
          <li className="py-3.5">When time runs out you can finish the answer you are on.</li>
          <li className="py-3.5">
            {supported
              ? 'To answer by voice, press Speak and allow the microphone when your browser asks. Your browser turns speech into text, and may send the audio to its own speech service to do so. We receive only the text.'
              : 'This browser cannot turn speech into text, so you will type your answers. Chrome, Edge and Safari support it.'}
          </li>
        </ul>
        <div className="mt-8 flex gap-3">
          <Button size="lg" loading={starting} onClick={onStart}>Begin interview</Button>
          <LinkButton to="/dashboard" size="lg" variant="ghost">Not now</LinkButton>
        </div>
      </main>
    </div>
  );
}

function Composer({ question, onSubmit, onSkip, busy, pendingSkip }: { question: Question; onSubmit: (text: string, source: 'text' | 'voice') => void; onSkip: () => void; busy: boolean; pendingSkip: boolean }) {
  const [text, setText] = useState(() => localStorage.getItem(draftKey(question._id)) ?? '');
  const usedVoice = useRef(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const append = useCallback((said: string) => {
    if (!said) return;
    usedVoice.current = true;
    setText((t) => `${t}${t && !/\s$/.test(t) ? ' ' : ''}${said}`.slice(0, MAX_LENGTH));
  }, []);
  const speech = useSpeech(append);

  useEffect(() => {
    if (text) localStorage.setItem(draftKey(question._id), text);
    else localStorage.removeItem(draftKey(question._id));
  }, [text, question._id]);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(200, el.scrollHeight + 2)}px`;
  }, [text]);

  const ready = text.trim().length >= 2;
  const submit = () => {
    if (!ready || busy) return;
    speech.stop();
    onSubmit(text.trim(), usedVoice.current ? 'voice' : 'text');
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="answer" className="sr-only">Your answer</label>
      <Textarea
        id="answer"
        ref={box}
        value={text}
        readOnly={busy}
        maxLength={MAX_LENGTH}
        placeholder="Answer as you would say it"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        className="voice max-h-[50vh] resize-none! px-5 py-4 text-[1.1875rem] leading-[1.6] read-only:opacity-60"
      />
      {speech.listening && (
        <div className="mt-3 flex items-start gap-3 text-sm text-mute" aria-live="off">
          <span className="mt-1 flex h-3.5 items-center gap-[3px]" aria-hidden>
            {[0, 0.15, 0.3, 0.1].map((d, i) => <span key={i} className="h-full w-[3px] animate-[listening_.8s_ease-in-out_infinite] rounded-full bg-accent" style={{ animationDelay: `${d}s` }} />)}
          </span>
          <span className="voice text-base">{speech.interim || 'Listening'}</span>
        </div>
      )}
      {speech.error && <p role="alert" className="mt-3 text-sm text-warn">{speech.error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="submit" loading={busy && !pendingSkip} disabled={!ready || busy}>Submit answer</Button>
        {speech.supported && (
          <Button variant="secondary" disabled={busy} aria-pressed={speech.listening} onClick={speech.listening ? speech.stop : speech.start}>
            {speech.listening ? <Square className="size-3.5 fill-current text-bad" /> : <Mic className="size-4" />}
            {speech.listening ? 'Stop' : 'Speak'}
          </Button>
        )}
        <Button variant="ghost" loading={pendingSkip} disabled={busy} onClick={() => (speech.stop(), onSkip())}>Skip question</Button>
        <span className="ml-auto hidden text-[0.8125rem] text-mute sm:block">{text.length > MAX_LENGTH - 1000 ? `${MAX_LENGTH - text.length} characters left` : 'Ctrl or ⌘ + Enter to submit'}</span>
      </div>
    </form>
  );
}

function Earlier({ interview, currentId }: { interview: Interview; currentId: string }) {
  const past = interview.questions.filter((q) => q._id !== currentId);
  if (!past.length) return null;
  return (
    <section aria-label="Earlier questions" className="mt-16 border-t border-line pt-6">
      <h2 className="mb-2 text-sm font-medium text-mute">Earlier in this interview</h2>
      {past.map((q) => {
        const a = interview.answers.find((x) => x.questionId === q._id);
        const e = interview.evaluations.find((x) => x.questionId === q._id);
        return (
          <details key={q._id} className="group border-b border-line last:border-0">
            <summary className="flex list-none items-center gap-4 py-3">
              <span className="voice min-w-0 flex-1 truncate text-[1.0625rem] group-open:whitespace-normal">{q.text}</span>
              {e && !interview.demo ? <span className="nums text-sm font-medium">{e.score.toFixed(1)}</span> : a?.skipped ? <span className="text-sm text-mute">Skipped</span> : null}
              <ChevronDown className="size-4 shrink-0 text-mute transition-transform group-open:rotate-180" />
            </summary>
            <p className="voice max-w-[62ch] pb-5 text-[1.0625rem] whitespace-pre-wrap text-mute">{a?.skipped ? 'You skipped this question.' : a?.text}</p>
          </details>
        );
      })}
    </section>
  );
}

/** Says plainly why the next question is what it is. */
function QuestionNote({ q }: { q: Question }) {
  const parts = [
    CATEGORY_LABEL[q.category],
    q.kind === 'follow_up' && 'follow-up to your last answer',
    q.shift === 'up' && 'harder than the last one',
    q.shift === 'down' && 'a step easier',
  ].filter(Boolean);
  return (
    <div className="mb-2 flex items-center gap-1.5 text-sm text-mute">
      <p>{parts.join(', ')}</p>
      <ReadAloud text={q.text} />
    </div>
  );
}

function ReadAloud({ text }: { text: string }) {
  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, [text]);
  if (!('speechSynthesis' in window)) return null;
  return (
    <button
      type="button"
      aria-label="Read the question aloud"
      title="Read aloud"
      onClick={() => {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
      }}
      className="shrink-0 rounded-md p-1.5 text-mute hover:bg-card hover:text-fg"
    >
      <Volume2 className="size-4" />
    </button>
  );
}

export default function LiveInterview() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const toast = useToast();
  const [ending, setEnding] = useState(false);
  const key = ['interview', id];
  const { data, error, refetch } = useQuery({ queryKey: key, queryFn: () => api.interviews.get(id), staleTime: Infinity, refetchOnMount: 'always' });
  const interview = data?.interview;
  const question = interview?.questions.at(-1);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, [question?._id]);
  useTitle(interview ? `${interview.targetRole} interview` : 'Interview');

  const store = (r: { interview: Interview }) => queries.setQueryData(key, { interview: r.interview });
  const refreshLists = () => {
    for (const k of ['interviews', 'dashboard', 'progress']) void queries.invalidateQueries({ queryKey: [k] });
  };
  const start = useMutation({ mutationFn: () => api.interviews.start(id), onSuccess: store, onError: toast.error });
  const complete = useMutation({
    mutationFn: () => api.interviews.complete(id),
    onSuccess: (r) => {
      r.interview.questions.forEach((q) => localStorage.removeItem(draftKey(q._id)));
      store(r);
      refreshLists();
      navigate(`/interviews/${id}`, { replace: true });
    },
    onError: toast.error,
  });
  const next = useMutation({
    mutationFn: () => api.interviews.next(id),
    onSuccess: (r) => {
      if (r.finished) return complete.mutateAsync().catch(() => {});
      store(r);
      window.scrollTo({ top: 0 });
    },
    onError: toast.error,
  });
  const answer = useMutation({
    mutationFn: (b: { text?: string; skipped?: boolean; source?: 'text' | 'voice' }) => api.interviews.answer(id, { questionId: question!._id, seconds: Math.round((Date.now() - shownAt.current) / 1000), ...b }),
    onSuccess: (r, sent) => {
      localStorage.removeItem(draftKey(question!._id));
      store(r);
      if (sent.skipped || r.interview.feedbackMode === 'end') next.mutate();
    },
    onError: (e) => {
      toast.error(e);
      void refetch(); // The answer may be saved even though scoring failed.
    },
  });
  const rescore = useMutation({ mutationFn: () => api.interviews.evaluate(id, question!._id), onSuccess: store, onError: toast.error });

  if (error) return <div className="mx-auto max-w-xl px-5 py-20"><LoadError error={error} onRetry={refetch} /><LinkButton to="/dashboard" variant="ghost" className="mt-4">Go to dashboard</LinkButton></div>;
  if (!interview) return <FullPageLoader />;
  if (interview.status === 'completed' && !complete.isPending) return <Navigate to={`/interviews/${id}`} replace />;
  if (interview.status === 'ready' || !question) return <Briefing interview={interview} starting={start.isPending} onStart={() => start.mutate()} />;

  const number = interview.questions.length;
  const given = interview.answers.find((a) => a.questionId === question._id);
  const evaluation = interview.evaluations.find((e) => e.questionId === question._id);
  const isLast = number === interview.questionCount;
  const moving = next.isPending || complete.isPending;
  const unanswered = interview.questionCount - interview.answers.filter((a) => !a.skipped).length;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-bg">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-5 sm:px-8">
          <span className="hidden min-w-0 truncate text-sm font-medium md:block md:w-56">{interview.targetRole}</span>
          <div className="flex flex-1 items-center gap-3 md:justify-center">
            <div className="flex w-32 gap-1 sm:w-48" aria-hidden>
              {Array.from({ length: interview.questionCount }, (_, i) => <span key={i} className={cx('h-1.5 flex-1 rounded-full transition-colors', i < number - 1 || (i === number - 1 && given) ? 'bg-accent' : i === number - 1 ? 'bg-accent opacity-45' : 'bg-notch')} />)}
            </div>
            <span className="nums text-sm whitespace-nowrap text-mute"><span className="sr-only">Question </span>{number} of {interview.questionCount}</span>
          </div>
          <div className="flex items-center justify-end gap-4 md:w-56">
            <Timer interview={interview} />
            <Button variant="secondary" size="sm" disabled={moving} onClick={() => setEnding(true)}>End</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
        {interview.demo && <div className="mb-8"><SampleNotice>Demo interview. Your answers are saved, but feedback is sample text.</SampleNotice></div>}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={question._id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.24 }}>
            <div aria-live="polite">
              <QuestionNote q={question} />
              <h1 className="voice max-w-[36ch] text-[1.75rem] leading-[1.28] font-normal tracking-[-0.012em] sm:text-[2.125rem]">{question.text}</h1>
            </div>

            <div className="mt-9">
              {!given ? (
                <div className="max-w-3xl">
                  <Composer question={question} busy={answer.isPending || moving} pendingSkip={(answer.isPending && Boolean(answer.variables?.skipped)) || (next.isPending && Boolean(answer.variables?.skipped))} onSubmit={(text, source) => answer.mutate({ text, source })} onSkip={() => answer.mutate({ skipped: true })} />
                  <p aria-live="polite" className="mt-3 h-5 text-sm text-mute">{answer.isPending && !answer.variables?.skipped ? (interview.demo ? 'Saving your answer.' : 'Reading your answer.') : ''}</p>
                </div>
              ) : (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-9">
                  {!given.skipped && <AnnotatedAnswer text={given.text} annotations={evaluation?.annotations ?? []} />}
                  {evaluation ? (
                    <div className="border-t border-line pt-9"><Feedback evaluation={evaluation} animate /></div>
                  ) : interview.unscored.includes(question._id) ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-warn-soft px-5 py-4 text-sm">
                      <p className="flex-1 basis-64">Your answer is saved but not scored yet. Score it now, or carry on and score it with your results.</p>
                      <Button size="sm" variant="secondary" loading={rescore.isPending} onClick={() => rescore.mutate()}>Score it now</Button>
                    </div>
                  ) : (
                    <p className="text-mute">{given.skipped ? 'Skipped.' : 'Answer saved. You will see feedback at the end.'}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-4">
                    <Button size="lg" loading={moving} disabled={rescore.isPending} onClick={() => next.mutate()} autoFocus={Boolean(evaluation)}>{isLast || interview.timeUp ? 'See results' : 'Next question'}</Button>
                    <span aria-live="polite" className="text-sm text-mute">{complete.isPending ? 'Writing your report.' : next.isPending && !interview.demo ? 'Choosing the next question from your answer.' : ''}</span>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
        <Earlier interview={interview} currentId={question._id} />
      </main>
      <ConfirmDialog
        open={ending}
        onClose={() => setEnding(false)}
        tone="primary"
        title="End this interview?"
        body={unanswered ? `${unanswered} of ${interview.questionCount} questions are unanswered. You will get results for the ones you did answer.` : 'You will go to your results.'}
        action="End interview"
        loading={complete.isPending}
        onConfirm={() => complete.mutate()}
      />
    </div>
  );
}
