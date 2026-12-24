import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { FormError } from '@/components/FormError';
import { Button, Field, Input, PageHeader, Select, Textarea } from '@/components/ui';
import { useUser } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useResumes, useTitle } from '@/hooks';
import { linkClass } from '@/layouts/AuthLayout';
import { api } from '@/services/api';
import { applyServerError } from '@/utils/forms';
import { LEVEL_LABEL, TYPE_LABEL, options } from '@/utils/labels';

const schema = z.object({
  title: z.string().trim().min(2, 'Enter the job title.').max(140),
  company: z.string().trim().max(140),
  description: z.string().trim().min(80, 'Paste the full posting: at least 80 characters.').max(20_000, 'Keep the posting under 20,000 characters.'),
  experienceLevel: z.string(),
  interviewType: z.string(),
  resumeId: z.string(),
});

export default function JobNew() {
  useTitle('Add a job description');
  const user = useUser();
  const navigate = useNavigate();
  const queries = useQueryClient();
  const toast = useToast();
  const { data } = useResumes();
  const resumes = data?.resumes ?? [];
  const { register, handleSubmit, setError, setValue, getValues, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: user.targetRole, company: '', description: '', experienceLevel: user.experienceLevel || 'entry', interviewType: user.interviewType || 'technical', resumeId: '' },
  });
  const newest = resumes[0]?._id;
  useEffect(() => {
    if (newest && !getValues('resumeId')) setValue('resumeId', newest);
  }, [newest, getValues, setValue]);

  const submit = handleSubmit(async (values) => {
    try {
      const { job, analysisError } = await api.jobs.create(values);
      void queries.invalidateQueries({ queryKey: ['jobs'] });
      void queries.invalidateQueries({ queryKey: ['dashboard'] });
      queries.setQueryData(['job', job._id], { job });
      if (analysisError) toast.error(new Error(`Saved, but not compared. ${analysisError}`));
      navigate(`/jobs/${job._id}`, { replace: true });
    } catch (e) {
      applyServerError(e, setError, ['title', 'company', 'description']);
    }
  });
  return (
    <>
      <PageHeader title="Add a job description" />
      <form onSubmit={submit} noValidate className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <FormError message={errors.root?.message} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Job title" error={errors.title?.message}>{(p) => <Input {...p} {...register('title')} />}</Field>
            <Field label="Company" optional error={errors.company?.message}>{(p) => <Input {...p} {...register('company')} />}</Field>
          </div>
          <Field label="Job description" hint="Include the responsibilities and requirements. Leave out the legal text if you like." error={errors.description?.message}>
            {(p) => <Textarea rows={16} {...p} {...register('description')} />}
          </Field>
        </div>
        <div className="space-y-5 lg:sticky lg:top-8">
          <Field label="Compare with" hint={!resumes.length && data ? <>You have no resume yet. <Link className={linkClass} to="/resumes">Upload one</Link> to see how you match.</> : undefined}>
            {(p) => <Select {...p} {...register('resumeId')} disabled={!resumes.length} placeholder={resumes.length ? 'Do not compare yet' : 'No resumes'} options={resumes.map((r) => ({ value: r._id, label: r.filename }))} />}
          </Field>
          <Field label="Experience level">{(p) => <Select {...p} {...register('experienceLevel')} options={options(LEVEL_LABEL)} />}</Field>
          <Field label="Interview type">{(p) => <Select {...p} {...register('interviewType')} options={options(TYPE_LABEL)} />}</Field>
          <Button type="submit" loading={isSubmitting} className="w-full">{isSubmitting ? 'Saving and comparing' : resumes.length ? 'Save and compare' : 'Save job description'}</Button>
        </div>
      </form>
    </>
  );
}
