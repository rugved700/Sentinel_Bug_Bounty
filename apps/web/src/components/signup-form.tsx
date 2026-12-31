'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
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
  isSafeEmailInput,
  normalizeEmail,
  validatePasswordPolicy,
} from '../lib/input-security';

const DEV_OUTBOX_ENABLED = process.env.NEXT_PUBLIC_DEV_OUTBOX_ENABLED === 'true';

export interface SignupFormProps {
  audience: 'researcher' | 'organization';
}

export function SignupForm({ audience }: SignupFormProps) {
  const nextPath = audience === 'organization' ? '/organization' : '/researcher';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    const pwCheck = validatePasswordPolicy(password);
    if (!pwCheck.valid) {
      setPasswordError(pwCheck.reason);
      return;
    }

    setBusy(true);
    try {
      const data = await apiRequest<MessageResponse>('/auth/register', {
        method: 'POST',
        body: { email: normalizeEmail(trimmedEmail), password },
        skipCsrf: true,
      });
      setPassword('');
      setSubmittedMessage(data.message);
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Unable to create account. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (submittedMessage) {
    const verifyHref = `/verify-email?email=${encodeURIComponent(email.trim())}&next=${encodeURIComponent(nextPath)}`;
    return (
      <div className="space-y-5">
        <AlertBanner tone="success" title="Check your email">
          <div className="space-y-2">
            <p>{submittedMessage}</p>
            {DEV_OUTBOX_ENABLED ? (
              <p className="text-xs">
                Local demo mode: real emails are not sent yet. Use the &ldquo;Load demo
                token&rdquo; button on the next step.
              </p>
            ) : null}
          </div>
        </AlertBanner>

        <div className="flex flex-col gap-3 rounded-[16px] border border-white/85 bg-white/75 p-4 text-sm text-muted">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <MailCheck className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Next step: verify your email</span>
          </div>
          <p className="text-xs">
            After verifying, you&apos;ll continue to{' '}
            <span className="font-mono text-foreground">{nextPath}</span>.
          </p>
          <Link
            href={verifyHref}
            className="inline-flex min-h-[52px] items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] motion-reduce:transform-none"
          >
            Go to email verification
          </Link>
        </div>

        <p className="text-center text-xs text-muted">
          Already verified?{' '}
          <Link
            href={`/login?email=${encodeURIComponent(email.trim())}&next=${encodeURIComponent(nextPath)}`}
            className="font-semibold text-link hover:text-link-hover hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {bannerError ? <AlertBanner tone="error">{bannerError}</AlertBanner> : null}

      <p className="rounded-[14px] border border-white/85 bg-white/75 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
        Selecting <strong className="text-foreground">{audience}</strong> only sets your next step
        after sign in (<span className="font-mono text-foreground">{nextPath}</span>). It grants no
        elevated roles automatically.
      </p>

      <FormField id="signup-email" label="Email address" error={emailError} required>
        <Input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          maxLength={SAFE_EMAIL_MAX_LENGTH}
          required
          aria-invalid={emailError ? true : undefined}
          aria-describedby={getFieldDescribedBy('signup-email', false, Boolean(emailError))}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(undefined);
          }}
        />
      </FormField>

      <PasswordField
        id="signup-password"
        name="new-password"
        label="Password"
        hint="At least 12 characters with letters, numbers, or symbols."
        error={passwordError}
        autoComplete="new-password"
        minLength={12}
        maxLength={PASSWORD_MAX_LENGTH}
        required
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          if (passwordError) setPasswordError(undefined);
        }}
      />

      <Button type="submit" size="lg" loading={busy} className="w-full">
        {busy ? 'Creating account…' : 'Create account'}
      </Button>

      <p className="border-t border-accent/15 pt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link
          href={`/login?next=${encodeURIComponent(nextPath)}`}
          className="font-semibold text-link hover:text-link-hover hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
