import { Link } from 'react-router';
import { Logo } from '@/components/Logo';
import { LinkButton } from '@/components/ui';
import { useTitle } from '@/hooks';

export default function NotFound() {
  useTitle('Page not found');
  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <Link to="/" className="self-start" aria-label="InterviewIQ home"><Logo /></Link>
      <main className="m-auto max-w-md">
        <h1 className="voice text-4xl font-normal">“Sorry, could you repeat the question?”</h1>
        <p className="mt-4 text-mute">There is no page at this address. The link may be old, or mistyped.</p>
        <LinkButton to="/dashboard" className="mt-7">Go to your dashboard</LinkButton>
      </main>
    </div>
  );
}
