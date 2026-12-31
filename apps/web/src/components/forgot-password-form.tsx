'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MessageResponse } from '@sentinel/contracts';
import { AlertBanner, Button, FormField, Input, getFieldDescribedBy } from '@sentinel/ui';
import { ApiError, apiRequest } from '../lib/api-client';
import {
  SAFE_EMAIL_MAX_LENGTH,
  isSafeEmailInput,
  normalizeEmail,
} from '../lib/input-security';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBannerError(null);
    setEmailError(undefined);

    const trimmedEmail = email.trim();
    if (!isSafeEmailInput(trimmedEmail)) {
      setEmailError('Enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      const data = await apiRequest<MessageResponse>('/auth/password/forgot', {
        method: 'POST',
        body: { email: normalizeEmail(trimmedEmail) },
        skipCsrf: true,
      });
      setSubmittedMessage(data.message);
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Unable to process request. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (submittedMessage) {
    return (
      <div className="space-y-5">
        <AlertBanner tone="info" title="Check your email">
          {submittedMessage}
        </AlertBanner>
        <Link
          href={`/reset-password?email=${encodeURIComponent(email.trim())}`}
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] motion-reduce:transform-none"
        >
          Enter reset token
        </Link>
        <p className="text-center text-sm text-muted">
          <Link href="/login" className="font-semibold text-link hover:text-link-hover hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {bannerError ? <AlertBanner tone="error">{bannerError}</AlertBanner> : null}

      <FormField
        id="forgot-email"
        label="Email address"
        hint="If an account exists for that email, a single-use 30-minute reset token will be sent."
        error={emailError}
        required
      >
        <Input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          maxLength={SAFE_EMAIL_MAX_LENGTH}
          required
          aria-invalid={emailError ? true : undefined}
          aria-describedby={getFieldDescribedBy('forgot-email', true, Boolean(emailError))}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(undefined);
          }}
        />
      </FormField>

      <Button type="submit" size="lg" loading={busy} className="w-full">
        Send reset instructions
      </Button>

      <p className="border-t border-accent/15 pt-4 text-center text-sm text-muted">
        Remembered your password?{' '}
        <Link href="/login" className="font-semibold text-link hover:text-link-hover hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
