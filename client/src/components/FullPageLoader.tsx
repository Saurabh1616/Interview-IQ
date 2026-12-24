import { useEffect, useState } from 'react';
import { Logo } from './Logo';

export function FullPageLoader() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center" role="status" aria-label="Loading">
      <div className="animate-[shimmer_1.4s_ease-in-out_infinite]">
        <Logo wordmark={false} />
      </div>
      <p className="h-10 max-w-xs text-sm text-mute">{slow && 'Waking the server. After a quiet spell this can take up to a minute.'}</p>
    </div>
  );
}
