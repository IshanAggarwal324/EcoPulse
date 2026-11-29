import React, { useEffect, useState } from 'react';
import { Mail, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../utils/api';

const EmailVerificationBanner = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [sending, setSending] = useState(false);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  useEffect(() => {
    if (cooldownLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownLeft]);

  if (!user || user.isEmailVerified) {
    return null;
  }

  const handleResend = async () => {
    if (cooldownLeft > 0) return;
    setSending(true);
    try {
      const result = await authApi.resendVerification();
      const status = result?.status;
      const message = result?.message || 'Verification email request completed.';
      const retryAfter = Number(result?.retryAfter) || 0;

      if (retryAfter > 0) {
        setCooldownLeft(retryAfter);
      }

      if (status === 'sent' || status === 'queued') {
        toast.success(message);
      } else if (status === 'already_verified') {
        toast.info(message);
      } else if (status === 'cooldown') {
        toast.info(message);
      } else if (status === 'not_configured' || status === 'send_failed') {
        toast.error(message);
      } else {
        toast.info(message);
      }
    } catch (error) {
      const retryAfter = Number(error?.details?.retryAfter) || 0;
      if (retryAfter > 0) {
        setCooldownLeft(retryAfter);
      }
      toast.error(error.message || 'Failed to send verification email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="notice mb-4 flex-col sm:flex-row sm:items-center bg-warning-soft border-warning-line">
      <div className="flex items-start gap-3 flex-1">
        <Mail className="size-4 text-warning-text shrink-0 mt-0.5" />
        <div>
          <p className="text-warning-text text-sm font-medium">Verify your email address</p>
          <p className="text-warning-text text-xs mt-1 break-all">
            Some features are limited until you verify {user.email}.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleResend}
        disabled={sending || cooldownLeft > 0}
        className="btn btn-secondary btn-sm"
      >
        {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {cooldownLeft > 0 ? `Try again in ${cooldownLeft}s` : 'Resend email'}
      </button>
    </div>
  );
};

export default EmailVerificationBanner;
