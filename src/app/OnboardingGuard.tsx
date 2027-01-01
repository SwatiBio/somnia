import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useSomnia } from '../hooks/useSomniaData';
import { Skeleton } from '../ui/components/ui';

export function LoadingScreen() {
  return (
    <div role="status" className="mx-auto min-h-dvh w-full max-w-md space-y-4 px-4 py-10" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-5 w-28" />
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function OnboardingGuard({ children }: { children: ReactNode }) {
  const { loading, profile } = useSomnia();
  if (loading) return <LoadingScreen />;
  if (!profile?.onboardingCompletedAt) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}
