import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export function RequireAdminAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-editorial px-4 py-12 sm:px-6">
        <div className="h-40 animate-pulse rounded border border-line bg-surface" />
      </div>
    );
  }

  if (!user || user.principalType !== 'admin') {
    return <Navigate to="/admin/login" replace />;
  }

  return <>{children}</>;
}
