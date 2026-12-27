'use client';

import { useEffect } from 'react';
import { ErrorFallback } from '@/components/ui/ErrorFallback';

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log unexpected runtime errors for observability without exposing secrets.
    console.error('[GoPing ErrorBoundary]', error);
  }, [error]);

  return (
    <ErrorFallback
      title="Something went wrong"
      description={
        error.message ||
        'Could not load the latest portal snapshots or exam notifications. Please retry.'
      }
      digest={error.digest}
      onRetry={reset}
    />
  );
}
