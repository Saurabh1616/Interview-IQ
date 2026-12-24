import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { FormError } from '@/components/FormError';
import { PasswordInput } from '@/components/PasswordInput';
import { Button, Field, LinkButton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useTitle } from '@/hooks';
import { AuthLayout, linkClass } from '@/layouts/AuthLayout';
import { api } from '@/services/api';
import { applyServerError, newPassword } from '@/utils/forms';

const schema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'The two passwords do not match.' });

export default function ResetPassword() {
  useTitle('Choose a new password');
  const navigate = useNavigate();
  const toast = useToast();
  const { forget } = useAuth();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } });
  const submit = handleSubmit(async ({ password }) => {
    try {
      await api.auth.reset(token, password);
      forget();
      toast.success('Password changed. Log in with your new password.');
      navigate('/login', { replace: true });
    } catch (e) {
      applyServerError(e, setError, ['password']);
    }
  });
  if (!token) {
    return (
      <AuthLayout title="This link is incomplete" body="Open the link from your email again, or request a new one.">
        <LinkButton to="/forgot-password">Request a new link</LinkButton>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Choose a new password" body="You will be logged out on your other devices." footer={<Link to="/forgot-password" className={linkClass}>Request a new link</Link>}>
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <Field label="New password" hint="At least 8 characters, with a letter and a number or symbol." error={errors.password?.message}>{(p) => <PasswordInput autoComplete="new-password" autoFocus {...p} {...register('password')} />}</Field>
        <Field label="Repeat new password" error={errors.confirm?.message}>{(p) => <PasswordInput autoComplete="new-password" {...p} {...register('confirm')} />}</Field>
        <Button type="submit" loading={isSubmitting} className="w-full">Change password</Button>
      </form>
    </AuthLayout>
  );
}
