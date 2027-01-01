import { Link } from 'react-router-dom';
import { Button, EmptyState } from '../ui/components/ui';

export function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md items-center px-4">
      <div className="w-full">
        <EmptyState
          title="This page doesn't exist"
          action={
            <Link to="/today">
              <Button variant="secondary">Go to Today</Button>
            </Link>
          }
        >
          The link may be old, or the page moved.
        </EmptyState>
      </div>
    </div>
  );
}
