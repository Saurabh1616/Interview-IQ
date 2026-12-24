import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Logo } from '@/components/Logo';
import { Button, Choices, Field, Input } from '@/components/ui';
import { useAuth, useUser } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useTitle } from '@/hooks';
import { api } from '@/services/api';
import type { ExperienceLevel, InterviewType } from '@/types';
import { LEVEL_LABEL, cx, options } from '@/utils/labels';

const TYPES: { value: InterviewType; label: string; note: string }[] = [
  { value: 'technical', label: 'Technical', note: 'Code, tools and trade-offs' },
  { value: 'behavioral', label: 'Behavioral', note: 'Stories from your past work' },
  { value: 'system_design', label: 'System design', note: 'Architecture and scale' },
  { value: 'hr', label: 'HR', note: 'Motivation and fit' },
  { value: 'mixed', label: 'Mixed', note: 'A bit of everything' },
];

export default function Onboarding() {
  useTitle('Set up');
  const user = useUser();
  const { setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: user.name, currentRole: user.currentRole, targetRole: user.targetRole, experienceLevel: user.experienceLevel, interviewType: user.interviewType });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const finish = async (values: Partial<typeof form>) => {
    setSaving(true);
    try {
      setUser((await api.auth.update({ ...values, onboarded: true })).user);
      navigate('/dashboard', { replace: true });
    } catch (e) {
      toast.error(e);
      setSaving(false);
    }
  };
  const steps = [
    {
      title: 'About you',
      ready: form.name.trim() !== '',
      body: (
        <>
          <Field label="Full name">{(p) => <Input {...p} value={form.name} maxLength={80} autoComplete="name" onChange={(e) => set('name', e.target.value)} />}</Field>
          <Field label="What do you do now?" optional>{(p) => <Input {...p} value={form.currentRole} maxLength={120} placeholder="Final-year computer science student" onChange={(e) => set('currentRole', e.target.value)} />}</Field>
        </>
      ),
    },
    {
      title: 'The job you want',
      ready: true,
      body: (
        <>
          <Field label="Target role" optional hint="You can practice for other roles too.">{(p) => <Input {...p} value={form.targetRole} maxLength={120} autoFocus placeholder="Junior full stack developer" onChange={(e) => set('targetRole', e.target.value)} />}</Field>
          <Choices<ExperienceLevel | ''> legend="Experience" columns="grid-cols-1 sm:grid-cols-2" options={options(LEVEL_LABEL)} value={form.experienceLevel} onChange={(v) => set('experienceLevel', v)} />
        </>
      ),
    },
    {
      title: 'What to practice first',
      ready: true,
      body: <Choices<InterviewType | ''> legend="Interview type" columns="grid-cols-1 sm:grid-cols-2" options={TYPES} value={form.interviewType} onChange={(v) => set('interviewType', v)} />,
    },
  ];
  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <header className="flex items-center justify-between">
        <Logo />
        <Button variant="ghost" size="sm" disabled={saving} onClick={() => finish({})}>Skip setup</Button>
      </header>
      <main className="m-auto w-full max-w-lg py-12">
        <div className="mb-8 flex gap-1.5" role="img" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((s, i) => <span key={s.title} className={cx('h-1 flex-1 rounded-full transition-colors', i <= step ? 'bg-accent' : 'bg-notch')} />)}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (last) void finish(form);
            else setStep(step + 1);
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.16 }}>
              <h1 className="mb-7 text-[1.75rem] tracking-[-0.025em]">{current.title}</h1>
              <div className="space-y-6">{current.body}</div>
            </motion.div>
          </AnimatePresence>
          <div className="mt-9 flex justify-between">
            {step > 0 ? <Button variant="ghost" onClick={() => setStep(step - 1)}>Back</Button> : <span />}
            <Button type="submit" loading={saving} disabled={!current.ready}>{last ? 'Finish setup' : 'Continue'}</Button>
          </div>
        </form>
      </main>
    </div>
  );
}
