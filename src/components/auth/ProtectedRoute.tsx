import { useAuth } from "../../contexts/AuthContext";
import { ReactNode, useEffect, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";

interface ProtectedRouteProps {
  children: ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({ children, requireAdmin = false }: ProtectedRouteProps) {
  const { user, isAdmin, loading, authUnavailable, refreshAuth } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    if (!loading && !user && !authUnavailable) {
      const returnTo = `${location.pathname}${location.search}`;
      void navigate({ to: `/login?redirect=${encodeURIComponent(returnTo)}` });
    }
  }, [authUnavailable, loading, location.pathname, location.search, navigate, user]);

  if (loading) {
    return <div className="p-8 text-center">Loading...</div>;
  }

  if (!user) {
    if (authUnavailable) {
      return (
        <div className="flex min-h-[40vh] items-center justify-center px-4 py-12">
          <section className="w-full max-w-md space-y-4 rounded-2xl border border-border/60 bg-card p-6 text-center shadow-sm">
            <h2 className="text-lg font-semibold text-foreground">Can’t verify your session</h2>
            <p role="alert" aria-live="assertive" className="text-sm text-muted-foreground">
              Check your connection and try again. You’ll be sent to sign in if your session has
              expired.
            </p>
            <button
              type="button"
              disabled={retrying}
              onClick={async () => {
                setRetrying(true);
                await refreshAuth();
                setRetrying(false);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
            >
              {retrying ? "Checking…" : "Try again"}
            </button>
          </section>
        </div>
      );
    }
    return null;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="p-8 text-center text-destructive">
        <h2 className="text-2xl font-bold">Access Denied</h2>
        <p>You do not have permission to view this page.</p>
      </div>
    );
  }

  return <>{children}</>;
}
