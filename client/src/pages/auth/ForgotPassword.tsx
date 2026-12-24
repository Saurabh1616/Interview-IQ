import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { FormError } from '@/components/FormError';
import { Button, Field, Input } from '@/components/ui';
import { useTitle } from '@/hooks';
import { AuthLayout, linkClass } from '@/layouts/AuthLayout';
import { api } from '@/services/api';
import { applyServerError, emailField } from '@/utils/forms';

export default function ForgotPassword() {
  useTitle('Reset your password');
  const [sent, setSent] = useState<{ email: string; devResetLink?: string } | null>(null);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(z.object({ email: emailField })), defaultValues: { email: '' } });
  const submit = handleSubmit(async ({ email }) => {
    try {
      setSent({ email, ...(await api.auth.forgot(email)) });
    } catch (e) {
      applyServerError(e, setError, ['email']);
    }
  });
  const back = <Link to="/login" className={linkClass}>Back to log in</Link>;
  if (sent) {
    return (
      <AuthLayout title="Check your email" body={`If ${sent.email} has an account, a reset link is on its way. It works once and expires in an hour.`} footer={back}>
        {sent.devResetLink && (
          <div className="rounded-lg bg-warn-soft p-4 text-sm text-warn">
            This development server has no email set up, so here is the link: <a className="font-medium underline" href={sent.devResetLink}>choose a new password</a>.
          </div>
        )}
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Reset your password" body="Enter your email and we will send you a link." footer={back}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <Field label="Email" error={errors.email?.message}>{(p) => <Input type="email" autoComplete="email" autoFocus {...p} {...register('email')} />}</Field>
        <Button type="submit" loading={isSubmitting} className="w-full">Send reset link</Button>
      </form>
    </AuthLayout>
  );
}
