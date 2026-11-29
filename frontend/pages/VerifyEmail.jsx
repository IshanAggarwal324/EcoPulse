import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { authApi } from '../utils/api';
import { useAuth } from '../context/AuthContext';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState(token ? 'loading' : 'missing');
  const [message, setMessage] = useState('');
  const { refreshUser, broadcastEmailVerified } = useAuth();

  useEffect(() => {
    if (!token) return undefined;

    let cancelled = false;

    const verify = async () => {
      try {
        const data = await authApi.verifyEmail(token);
        if (cancelled) return;
        setStatus('success');
        setMessage(data.message || 'Email verified successfully.');
        await refreshUser();
        if (cancelled) return;
        broadcastEmailVerified();
      } catch (error) {
        if (cancelled) return;
        setStatus('error');
        setMessage(error.message || 'Verification failed.');
      }
    };

    verify();

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center bg-bg px-4 gap-3 text-center">
      {status === 'loading' && (
        <>
          <Loader2 className="h-8 w-8 text-muted animate-spin" />
          <p className="text-muted text-sm">Verifying your email...</p>
        </>
      )}

      {status === 'success' && (
        <>
          <CheckCircle className="h-8 w-8 text-success-text" aria-hidden="true" />
          <h1 className="text-xl font-semibold text-fg">Email verified</h1>
          <p className="text-muted text-sm max-w-md">{message}</p>
          <Link to="/" className="btn btn-primary">Continue to dashboard</Link>
        </>
      )}

      {(status === 'error' || status === 'missing') && (
        <>
          <AlertCircle className="h-8 w-8 text-danger-text" aria-hidden="true" />
          <h1 className="text-xl font-semibold text-fg">
            {status === 'missing' ? 'Invalid verification link' : 'Verification failed'}
          </h1>
          <p className="text-muted text-sm max-w-md">
            {status === 'missing'
              ? 'This link is missing a verification token. Check your email for the correct link.'
              : message}
          </p>
          <Link to="/settings" className="btn btn-secondary">Go to settings</Link>
        </>
      )}
    </main>
  );
};

export default VerifyEmail;
