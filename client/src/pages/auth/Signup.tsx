import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';
import { FormError } from '@/components/FormError';
import { GoogleSignIn } from '@/components/GoogleSignIn';
import { PasswordInput } from '@/components/PasswordInput';
import { Button, Field, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTitle } from '@/hooks';
import { AuthLayout, linkClass } from '@/layouts/AuthLayout';
import { api } from '@/services/api';
import { applyServerError, emailField, newPassword } from '@/utils/forms';

const schema = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(80), email: emailField, password: newPassword });

export default function Signup() {
  useTitle('Create an account');
  const { setUser } = useAuth();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } });
  const submit = handleSubmit(async (values) => {
    try {
      setUser((await api.auth.register(values)).user);
    } catch (e) {
      applyServerError(e, setError, ['name', 'email', 'password']);
    }
  });
  return (
    <AuthLayout title="Create your account" body="Then add a resume and start your first interview." footer={<>Already have an account? <Link to="/login" className={linkClass}>Log in</Link></>}>
      <GoogleSignIn />
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <Field label="Full name" error={errors.name?.message}>{(p) => <Input autoComplete="name" autoFocus {...p} {...register('name')} />}</Field>
        <Field label="Email" error={errors.email?.message}>{(p) => <Input type="email" autoComplete="email" {...p} {...register('email')} />}</Field>
        <Field label="Password" hint="At least 8 characters, with a letter and a number or symbol." error={errors.password?.message}>{(p) => <PasswordInput autoComplete="new-password" {...p} {...register('password')} />}</Field>
        <Button type="submit" loading={isSubmitting} className="w-full">Create account</Button>
      </form>
    </AuthLayout>
  );
}
