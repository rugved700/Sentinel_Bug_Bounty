'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { VerifyEmailResponse } from '@sentinel/contracts';
import { AlertBanner, Button, FormField, Input, getFieldDescribedBy } from '@sentinel/ui';
import { ApiError, apiRequest } from '../lib/api-client';
import {
  SAFE_EMAIL_MAX_LENGTH,
  SAFE_TOKEN_MAX_LENGTH,
  isSafeActionToken,
  isSafeEmailInput,
  normalizeEmail,
} from '../lib/input-security';
import { getSafeNextPath } from '../lib/safe-redirect';

const DEV_OUTBOX_ENABLED = process.env.NEXT_PUBLIC_DEV_OUTBOX_ENABLED === 'true';

export function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const safeNext = getSafeNextPath(searchParams.get('next'), '/researcher');

  const [email, setEmail] = useState(searchParams.get('email') ?? '');
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [tokenError, setTokenError] = useState<string | undefined>();
  const [banner, setBanner] = useState<{ tone: 'error' | 'info' | 'success'; message: string } | null>(
    null,
  );
  const [verified, setVerified] = useState(false);
  const [busyKey, setBusyKey] = useState<'verify' | 'outbox' | null>(null);

  async function handleLoadDemoToken() {
    const trimmedEmail = email.trim();
    if (!isSafeEmailInput(trimmedEmail)) {
      setBanner({
        tone: 'error',
        message: 'Enter a valid email address before loading the local demo token.',
      });
      return;
    }
    setBusyKey('outbox');
    setBanner(null);
    try {
      const data = await apiRequest<{
        item: { kind: string; to: string; token: string } | null;
      }>(`/auth/dev-outbox?email=${encodeURIComponent(normalizeEmail(trimmedEmail))}`);
      if (!data.item || data.item.kind !== 'EMAIL_VERIFICATION') {
        setBanner({
          tone: 'info',
          message: 'No local demo verification token found for that email yet.',
        });
        return;
      }
      setToken(data.item.token);
      setTokenError(undefined);
      setBanner({
        tone: 'info',
        message: `Loaded local demo verification token for ${data.item.to}.`,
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

    const trimmedToken = token.trim();
    if (!isSafeActionToken(trimmedToken)) {
      setTokenError('Enter a valid single-use verification token.');
      return;
    }

    setBusyKey('verify');
    try {
      const data = await apiRequest<VerifyEmailResponse>('/auth/verify-email', {
        method: 'POST',
        body: { token: trimmedToken },
        skipCsrf: true,
      });
      setToken('');
      setVerified(true);
      setBanner({ tone: 'success', message: data.message });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Invalid or expired verification token.',
      });
    } finally {
      setBusyKey(null);
    }
  }

  if (verified) {
    const loginHref = `/login?${email.trim() ? `email=${encodeURIComponent(email.trim())}&` : ''}next=${encodeURIComponent(safeNext)}`;
    return (
      <div className="space-y-5">
        <AlertBanner tone="success" title="Email verified">
          {banner?.message ?? 'Your email address is verified. You may now sign in.'}
        </AlertBanner>
        <Link
          href={loginHref}
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] motion-reduce:transform-none"
        >
          Continue to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {DEV_OUTBOX_ENABLED ? (
        <FormField
          id="verify-email-addr"
          label="Email address"
          hint="Local demo mode only: enter your email and click Load demo token."
        >
          <Input
            id="verify-email-addr"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            maxLength={SAFE_EMAIL_MAX_LENGTH}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-describedby={getFieldDescribedBy('verify-email-addr', true, false)}
          />
        </FormField>
      ) : null}

      <FormField
        id="verify-token"
        label="Verification token"
        hint="Paste the single-use token from your verification email."
        error={tokenError}
        required
      >
        <Input
          id="verify-token"
          name="token"
          type="text"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={SAFE_TOKEN_MAX_LENGTH}
          required
          aria-invalid={tokenError ? true : undefined}
          aria-describedby={getFieldDescribedBy('verify-token', true, Boolean(tokenError))}
          value={token}
          onChange={(e) => {
            setToken(e.target.value);
            if (tokenError) setTokenError(undefined);
          }}
          className="font-mono text-xs"
        />
      </FormField>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" loading={busyKey === 'verify'} className="flex-1">
          Verify email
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
        Already verified?{' '}
        <Link
          href={`/login?next=${encodeURIComponent(safeNext)}`}
          className="font-semibold text-link hover:text-link-hover hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
