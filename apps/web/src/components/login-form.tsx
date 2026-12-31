'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LoginResponse } from '@sentinel/contracts';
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
  isSafeEmailInput,
  isSafeLoginPasswordInput,
  normalizeEmail,
} from '../lib/input-security';
import { getSafeNextPath } from '../lib/safe-redirect';
import { useAuth } from './auth-provider';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, applyLogin } = useAuth();

  const rawNext = searchParams.get('next');
  const defaultNext = user?.isPlatformOperations ? '/admin' : '/researcher';
  const safeNext = getSafeNextPath(rawNext, defaultNext);

  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading || !user) return;
    const target = getSafeNextPath(
      rawNext,
      user.isPlatformOperations ? '/admin' : '/researcher',
    );
    if (user.mfaEnabled && !user.mfaVerifiedInSession) {
      router.replace(`/mfa?next=${encodeURIComponent(target)}`);
    } else {
      router.replace(target);
    }
  }, [loading, user, rawNext, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBannerError(null);
    setEmailError(undefined);
    setPasswordError(undefined);

    const trimmedEmail = email.trim();
    if (!isSafeEmailInput(trimmedEmail)) {
      setEmailError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setPasswordError('Enter your password.');
      return;
    }
    if (!isSafeLoginPasswordInput(password)) {
      setPasswordError('Invalid password format.');
      return;
    }

    setBusy(true);
    try {
      const data = await apiRequest<LoginResponse>('/auth/login', {
        method: 'POST',
        body: { email: normalizeEmail(trimmedEmail), password },
        skipCsrf: true,
      });
      applyLogin(data.user, data.csrfToken);
      setPassword('');

      const target = getSafeNextPath(
        rawNext,
        data.user.isPlatformOperations ? '/admin' : '/researcher',
      );
      if (data.user.mfaEnabled && !data.user.mfaVerifiedInSession) {
        router.push(`/mfa?next=${encodeURIComponent(target)}`);
      } else {
        router.push(target);
      }
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {bannerError ? <AlertBanner tone="error">{bannerError}</AlertBanner> : null}

      <FormField id="login-email" label="Email address" error={emailError} required>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          maxLength={SAFE_EMAIL_MAX_LENGTH}
          required
          aria-invalid={emailError ? true : undefined}
          aria-describedby={getFieldDescribedBy('login-email', false, Boolean(emailError))}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(undefined);
          }}
        />
      </FormField>

      <div className="space-y-1.5">
        <PasswordField
          id="login-password"
          name="password"
          label="Password"
          autoComplete="current-password"
          maxLength={PASSWORD_MAX_LENGTH}
          required
          error={passwordError}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (passwordError) setPasswordError(undefined);
          }}
        />
        <div className="text-right">
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-link hover:text-link-hover hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      </div>

      <Button type="submit" size="lg" loading={busy} className="w-full">
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>

      <div className="space-y-2 border-t border-accent/15 pt-4 text-center text-sm text-muted">
        <p>
          New to Project Sentinel?{' '}
          <Link
            href="/signup"
            className="font-semibold text-link hover:text-link-hover hover:underline"
          >
            Create an account
          </Link>
        </p>
        <p className="text-xs">
          Need to verify your email?{' '}
          <Link
            href={`/verify-email?next=${encodeURIComponent(safeNext)}`}
            className="font-semibold text-link hover:text-link-hover hover:underline"
          >
            Enter verification token
          </Link>
        </p>
      </div>
    </form>
  );
}
