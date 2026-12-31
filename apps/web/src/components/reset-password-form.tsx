'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MessageResponse } from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  FormField,
  Input,
  PasswordField,
  getFieldDescribedBy,
} from '@sentinel/ui';
import { ApiError, apiRequest } from '../lib/api-client';
import {
  PASSWORD_MAX_LENGTH,
  SAFE_EMAIL_MAX_LENGTH,
  SAFE_TOKEN_MAX_LENGTH,
  isSafeActionToken,
  isSafeEmailInput,
  normalizeEmail,
  validatePasswordPolicy,
} from '../lib/input-security';
import { useAuth } from './auth-provider';

const DEV_OUTBOX_ENABLED = process.env.NEXT_PUBLIC_DEV_OUTBOX_ENABLED === 'true';

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const { refreshUser } = useAuth();

  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [tokenError, setTokenError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [banner, setBanner] = useState<{ tone: 'error' | 'info' | 'success'; message: string } | null>(
    null,
  );
  const [done, setDone] = useState(false);
  const [busyKey, setBusyKey] = useState<'reset' | 'outbox' | null>(null);

  async function handleLoadDemoToken() {
    const trimmedEmail = email.trim();
    if (!isSafeEmailInput(trimmedEmail)) {
      setBanner({
        tone: 'error',
        message: 'Enter a valid email address before loading the local demo reset token.',
      });
      return;
    }
    setBusyKey('outbox');
    setBanner(null);
    try {
      const data = await apiRequest<{
        item: { kind: string; to: string; token: string } | null;
      }>(`/auth/dev-outbox?email=${encodeURIComponent(normalizeEmail(trimmedEmail))}`);
      if (!data.item || data.item.kind !== 'PASSWORD_RESET') {
        setBanner({
          tone: 'info',
          message: 'No local demo password-reset token found for that email yet.',
        });
        return;
      }
      setToken(data.item.token);
      setTokenError(undefined);
      setBanner({
        tone: 'info',
        message: `Loaded local demo reset token for ${data.item.to}.`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to load local demo token.',
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);
    setTokenError(undefined);
    setPasswordError(undefined);

    const trimmedToken = token.trim();
    if (!isSafeActionToken(trimmedToken)) {
      setTokenError('Enter a valid single-use password reset token.');
      return;
    }
    const pwCheck = validatePasswordPolicy(newPassword);
    if (!pwCheck.valid) {
      setPasswordError(pwCheck.reason);
      return;
    }

    setBusyKey('reset');
    try {
      const data = await apiRequest<MessageResponse>('/auth/password/reset', {
        method: 'POST',
        body: { token: trimmedToken, newPassword },
        skipCsrf: true,
      });
      setToken('');
      setNewPassword('');
      await refreshUser();
      setDone(true);
      setBanner({ tone: 'success', message: data.message });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Invalid or expired password reset token.',
      });
    } finally {
      setBusyKey(null);
    }
  }

  if (done) {
    return (
      <div className="space-y-5">
        <AlertBanner tone="success" title="Password updated — all sessions ended">
          {banner?.message ??
            'For your security, all active sessions have been signed out. Please sign in with your new password.'}
        </AlertBanner>
        <Link
          href="/login"
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] motion-reduce:transform-none"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {DEV_OUTBOX_ENABLED ? (
        <FormField
          id="reset-email-addr"
          label="Email address"
          hint="Local demo mode only: enter your email and click Load demo token."
        >
          <Input
            id="reset-email-addr"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            maxLength={SAFE_EMAIL_MAX_LENGTH}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby={getFieldDescribedBy('reset-email-addr', true, false)}
          />
        </FormField>
      ) : null}

      <FormField id="reset-token" label="Reset token" error={tokenError} required>
        <Input
          id="reset-token"
          name="token"
          type="text"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={SAFE_TOKEN_MAX_LENGTH}
          required
          aria-invalid={tokenError ? true : undefined}
          aria-describedby={getFieldDescribedBy('reset-token', false, Boolean(tokenError))}
          value={token}
          onChange={(e) => {
            setToken(e.target.value);
            if (tokenError) setTokenError(undefined);
          }}
          className="font-mono text-xs"
        />
      </FormField>

      <PasswordField
        id="reset-password"
        name="newPassword"
        label="New password"
        hint="At least 12 characters with letters, numbers, or symbols."
        error={passwordError}
        autoComplete="new-password"
        minLength={12}
        maxLength={PASSWORD_MAX_LENGTH}
        required
        value={newPassword}
        onChange={(e) => {
          setNewPassword(e.target.value);
          if (passwordError) setPasswordError(undefined);
        }}
      />

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" loading={busyKey === 'reset'} className="flex-1">
          Reset password
        </Button>
        {DEV_OUTBOX_ENABLED ? (
          <Button
            variant="warning"
            size="lg"
            loading={busyKey === 'outbox'}
            onClick={handleLoadDemoToken}
          >
            Load demo token
          </Button>
        ) : null}
      </div>

      <p className="border-t border-accent/15 pt-4 text-center text-sm text-muted">
        Need a new token?{' '}
        <Link
          href="/forgot-password"
          className="font-semibold text-link hover:text-link-hover hover:underline"
        >
          Request password reset
        </Link>
      </p>
    </form>
  );
}
