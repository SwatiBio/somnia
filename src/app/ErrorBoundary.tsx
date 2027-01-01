import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Card } from '../ui/components/ui';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Somnia error boundary caught an error', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="mx-auto flex min-h-dvh max-w-md items-center px-4">
        <Card className="w-full">
          <h1 className="font-display text-2xl text-ink">Something went wrong</h1>
          <p className="mt-2 text-[15px] text-ink-muted">
            Your data is still on this device. Reload the app to try again.
          </p>
          <Button className="mt-4" onClick={() => window.location.reload()}>
            Reload Somnia
          </Button>
        </Card>
      </div>
    );
  }
}
