import { Component, type ReactNode } from 'react';
import { buttonClass } from './ui';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
        <h1 className="text-2xl">This page stopped working</h1>
        <p className="mt-2 text-mute">Your saved interviews are safe. Reload to carry on. If you were in an interview, it resumes at the same question.</p>
        <button className={`${buttonClass()} mt-6 self-start`} onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
