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
import { applyServerError, emailField } from '@/utils/forms';

const schema = z.object({ email: emailField, password: z.string().min(1, 'Enter your password.') });

export default function Login() {
  useTitle('Log in');
  const { setUser } = useAuth();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });
  const submit = handleSubmit(async (values) => {
    try {
      setUser((await api.auth.login(values)).user);
    } catch (e) {
      applyServerError(e, setError, ['email', 'password']);
    }
  });
  return (
    <AuthLayout title="Log in" footer={<>New here? <Link to="/signup" className={linkClass}>Create an account</Link></>}>
      <GoogleSignIn />
      <form onSubmit={submit} noValidate className="space-y-5">
        <FormError message={errors.root?.message} />
        <Field label="Email" error={errors.email?.message}>{(p) => <Input type="email" autoComplete="email" autoFocus {...p} {...register('email')} />}</Field>
        <Field label="Password" error={errors.password?.message}>{(p) => <PasswordInput autoComplete="current-password" {...p} {...register('password')} />}</Field>
        <Button type="submit" loading={isSubmitting} className="w-full">Log in</Button>
        <p className="text-sm"><Link to="/forgot-password" className={linkClass}>Forgot your password?</Link></p>
      </form>
    </AuthLayout>
  );
}
