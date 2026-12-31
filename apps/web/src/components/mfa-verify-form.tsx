'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MfaStatusResponse } from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  FormField,
  Input,
  SkeletonCard,
  getFieldDescribedBy,
} from '@sentinel/ui';
import { ApiError, apiRequest } from '../lib/api-client';
import { getSafeNextPath } from '../lib/safe-redirect';
import { useAuth } from './auth-provider';

export function MfaVerifyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, refreshUser } = useAuth();

  const rawNext = searchParams.get('next');
  const safeNext = getSafeNextPath(rawNext, user?.isPlatformOperations ? '/admin' : '/researcher');

  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(`/mfa?next=${encodeURIComponent(safeNext)}`)}`);
      return;
    }
    if (user.mfaVerifiedInSession) {
      router.replace(safeNext);
    }
  }, [loading, user, safeNext, router]);

  if (loading || !user) {
    return <SkeletonCard label="Checking session…" />;
  }

  if (!user.mfaEnabled) {
    return (
      <div className="space-y-5">
        <AlertBanner tone="warning" title="MFA is not enrolled yet">
          Enroll an authenticator app in Account security before completing step-up verification.
        </AlertBanner>
        <Link
          href="/account/security"
          className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] motion-reduce:transform-none"
        >
          Open account security
        </Link>
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBannerError(null);
    setCodeError(undefined);

    const trimmed = code.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setCodeError('Enter a 6-digit numeric authenticator code.');
      return;
    }

    setBusy(true);
    try {
      await apiRequest<MfaStatusResponse>('/auth/mfa/verify', {
        method: 'POST',
        body: { code: trimmed },
      });
      setCode('');
      await refreshUser();
      router.push(safeNext);
    } catch (err) {
      setBannerError(
        err instanceof ApiError ? err.message : 'Invalid or already-used TOTP code.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {bannerError ? <AlertBanner tone="error">{bannerError}</AlertBanner> : null}

      <p className="text-sm text-muted">
        Signed in as <span className="font-mono text-foreground">{user.email}</span>. Enter the
        6-digit code from your authenticator app to verify this session.
      </p>

      <FormField
        id="mfa-verify-code"
        label="Authenticator code"
        hint="6 digits from your RFC 6238 TOTP app."
        error={codeError}
        required
      >
        <Input
          id="mfa-verify-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          pattern="\d{6}"
          maxLength={6}
          required
          aria-invalid={codeError ? true : undefined}
          aria-describedby={getFieldDescribedBy('mfa-verify-code', true, Boolean(codeError))}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (codeError) setCodeError(undefined);
          }}
          className="font-mono tracking-[0.35em]"
        />
      </FormField>

      <Button type="submit" size="lg" loading={busy} className="w-full">
        {busy ? 'Verifying…' : 'Verify and continue'}
      </Button>

      <p className="border-t border-accent/15 pt-4 text-center text-xs text-muted">
        <Link
          href="/account/security"
          className="font-semibold text-link hover:text-link-hover hover:underline"
        >
          Manage MFA &amp; session settings
        </Link>
      </p>
    </form>
  );
}
