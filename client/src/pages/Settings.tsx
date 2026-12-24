import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { FormError } from '@/components/FormError';
import { PasswordInput } from '@/components/PasswordInput';
import { Button, Choices, Dialog, Field, Input, PageHeader, Select } from '@/components/ui';
import { useAuth, useUser } from '@/context/AuthContext';
import { useTheme, type ThemeChoice } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { useMeta, useTitle } from '@/hooks';
import { api } from '@/services/api';
import { LEVEL_LABEL, TYPE_LABEL, options } from '@/utils/labels';

const Section = ({ title, body, children }: { title: string; body: ReactNode; children: ReactNode }) => (
  <section className="grid gap-x-12 gap-y-5 border-t border-line py-9 md:grid-cols-[16rem_minmax(0,1fr)]">
    <div><h2 className="text-base">{title}</h2><p className="mt-1 text-sm text-mute">{body}</p></div>
    <div className="max-w-xl">{children}</div>
  </section>
);

export default function Settings() {
  useTitle('Settings');
  const user = useUser();
  const { setUser, forget } = useAuth();
  const { choice, setChoice } = useTheme();
  const toast = useToast();
  const meta = useMeta();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user.name, currentRole: user.currentRole, targetRole: user.targetRole, experienceLevel: user.experienceLevel, interviewType: user.interviewType });
  const [deleting, setDeleting] = useState(false);
  const [proof, setProof] = useState('');
  const save = useMutation({ mutationFn: () => api.auth.update(form), onSuccess: (r) => (setUser(r.user), toast.success('Changes saved.')), onError: toast.error });
  const remove = useMutation({ mutationFn: () => api.auth.remove(user.hasPassword ? { password: proof } : { email: proof }), onSuccess: () => (navigate('/', { replace: true }), forget()) });
  const change = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== user[k]);
  const submit = (e: FormEvent) => (e.preventDefault(), save.mutate());
  return (
    <>
      <PageHeader title="Settings" />
      <Section title="Profile" body="Used to fill in new interviews. Nothing here is shown to anyone else.">
        <form onSubmit={submit} className="space-y-5">
          <Field label="Full name">{(p) => <Input {...p} required maxLength={80} autoComplete="name" value={form.name} onChange={change('name')} />}</Field>
          <Field label="Email" hint={user.hasPassword ? 'Your email is how you log in, and cannot be changed yet.' : 'You log in with Google.'}>{(p) => <Input {...p} value={user.email} readOnly className="opacity-60" />}</Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Current role" optional>{(p) => <Input {...p} maxLength={120} value={form.currentRole} onChange={change('currentRole')} />}</Field>
            <Field label="Target role" optional>{(p) => <Input {...p} maxLength={120} value={form.targetRole} onChange={change('targetRole')} />}</Field>
            <Field label="Experience level">{(p) => <Select {...p} value={form.experienceLevel} onChange={change('experienceLevel')} placeholder="Not set" options={options(LEVEL_LABEL)} />}</Field>
            <Field label="Usual interview type">{(p) => <Select {...p} value={form.interviewType} onChange={change('interviewType')} placeholder="Not set" options={options(TYPE_LABEL)} />}</Field>
          </div>
          <Button type="submit" loading={save.isPending} disabled={!dirty}>Save changes</Button>
        </form>
      </Section>
      <Section title="Appearance" body="Saved on this device.">
        <Choices<ThemeChoice> legend="Theme" options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'Match system' }]} value={choice} onChange={setChoice} />
      </Section>
      <Section title="AI" body="Set by whoever runs this server.">
        <p>{!meta ? 'Checking.' : meta.ai.configured ? `Questions and feedback come from ${meta.ai.provider === 'gemini' ? 'Google Gemini' : 'Groq'} (${meta.ai.model}). Your resume, job descriptions and answers are sent to it for that purpose.` : 'No AI key is set up. Interviews run in demo mode, with sample feedback. Add GEMINI_API_KEY or GROQ_API_KEY to the server’s environment and restart it.'}</p>
      </Section>
      <Section title="Delete account" body="Removes your resumes, job descriptions, interviews and scores.">
        <Button variant="danger" onClick={() => (setProof(''), remove.reset(), setDeleting(true))}>Delete account</Button>
      </Section>
      <Dialog open={deleting} onClose={() => setDeleting(false)} title="Delete your account?">
        <form onSubmit={(e) => (e.preventDefault(), remove.mutate())} className="space-y-5">
          <p className="text-sm text-mute">Everything you have uploaded and every interview is removed at once. This cannot be undone.</p>
          <FormError message={remove.error?.message} />
          {user.hasPassword ? (
            <Field label="Your password">{(p) => <PasswordInput {...p} autoComplete="current-password" value={proof} onChange={(e) => setProof(e.target.value)} />}</Field>
          ) : (
            <Field label="Type your email to confirm" hint={user.email}>{(p) => <Input {...p} type="email" autoComplete="off" value={proof} onChange={(e) => setProof(e.target.value)} />}</Field>
          )}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDeleting(false)}>Cancel</Button><Button type="submit" variant="danger" loading={remove.isPending} disabled={!proof}>Delete account</Button></div>
        </form>
      </Dialog>
    </>
  );
}
