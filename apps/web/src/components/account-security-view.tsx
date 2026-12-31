'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Copy, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { MfaEnrollResponse, MfaStatusResponse } from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  FormField,
  Input,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatusBadge,
  getFieldDescribedBy,
} from '@sentinel/ui';
import { ApiError, apiRequest } from '../lib/api-client';
import { AmbientBlobs } from './ambient-blobs';
import { useAuth } from './auth-provider';

export function AccountSecurityView() {
  const { user, loading, refreshUser, logout } = useAuth();
  const [mfaSecret, setMfaSecret] = useState<MfaEnrollResponse | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [codeError, setCodeError] = useState<string | undefined>();
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error' | 'info'; message: string } | null>(
    null,
  );
  const [busyKey, setBusyKey] = useState<'enroll' | 'submit' | 'logout' | null>(null);

  async function handleCopySecret() {
    if (!mfaSecret) return;
    try {
      await navigator.clipboard.writeText(mfaSecret.secretBase32);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setBanner({ tone: 'info', message: 'Copy the Base32 secret manually from the box below.' });
    }
  }

  async function handleEnrollMfa() {
    setBusyKey('enroll');
    setBanner(null);
    try {
      const data = await apiRequest<MfaEnrollResponse>('/auth/mfa/enroll', { method: 'POST' });
      setMfaSecret(data);
      setBanner({
        tone: 'info',
        message: 'Add the secret below to your authenticator app, then enter the 6-digit code.',
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to start MFA enrollment.',
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSubmitMfaCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);
    setCodeError(undefined);

    const trimmed = mfaCode.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setCodeError('Enter a 6-digit numeric authenticator code.');
      return;
    }

    setBusyKey('submit');
    const endpoint = user?.mfaEnabled ? '/auth/mfa/verify' : '/auth/mfa/confirm';
    try {
      const data = await apiRequest<MfaStatusResponse>(endpoint, {
        method: 'POST',
        body: { code: trimmed },
      });
      setMfaCode('');
      setMfaSecret(null);
      await refreshUser();
      setBanner({ tone: 'success', message: data.message });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Invalid or already-used TOTP code.',
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleLogout() {
    setBusyKey('logout');
    try {
      await logout();
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <>
      <AmbientBlobs variant="auth" />
      <div className="relative space-y-6 py-2 sm:py-4">
        <PageHeader
          badge={{ label: 'HttpOnly Sessions & TOTP MFA', tone: 'info' }}
          title="Account security"
          description="Inspect your active session, enroll or verify TOTP multi-factor authentication, and recover your password."
        />

        {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

        {loading ? (
          <SkeletonCard label="Loading account security…" />
        ) : !user ? (
          <SectionCard
            title="Sign in required"
            description="Sign in to manage MFA and session security settings."
          >
            <Link
              href="/login?next=/account/security"
              className="inline-flex min-h-[52px] items-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] motion-reduce:transform-none"
            >
              Go to sign in
            </Link>
          </SectionCard>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <SectionCard
                title="Active session"
                description="Server-side cookie session verified on every API request."
                actions={<ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />}
              >
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Email
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-foreground">{user.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Status
                    </dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      <StatusBadge label={user.status} tone="success" />
                      {user.isPlatformOperations ? (
                        <StatusBadge label="platform_operations" tone="info" />
                      ) : null}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Email verified (UTC)
                    </dt>
                    <dd className="mt-0.5 font-mono text-xs text-muted">{user.emailVerifiedAt}</dd>
                  </div>
                </dl>

                <div className="mt-5 border-t border-slate-200/80 pt-4">
                  <Button variant="outline" loading={busyKey === 'logout'} onClick={handleLogout}>
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign out
                  </Button>
                </div>
              </SectionCard>

              <SectionCard
                title="Password recovery"
                description="Resetting your password immediately revokes all active sessions."
              >
                <Link
                  href="/forgot-password"
                  className="inline-flex min-h-[44px] items-center rounded-[14px] border border-slate-300/80 bg-white/85 px-4 text-sm font-semibold text-link shadow-sm transition-colors duration-150 hover:border-slate-400 hover:bg-white hover:text-link-hover"
                >
                  Request password reset
                </Link>
              </SectionCard>
            </div>

            <div className="lg:col-span-7">
              <SectionCard
                title="Multi-Factor Authentication (TOTP)"
                description="Required for owner_admin, reward_approver, and platform_operations actions."
                actions={
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge
                      label={user.mfaEnabled ? 'MFA Enrolled' : 'MFA Not Enrolled'}
                      tone={user.mfaEnabled ? 'success' : 'warning'}
                    />
                    <StatusBadge
                      label={
                        user.mfaVerifiedInSession ? 'Session Verified' : 'Step-Up Needed'
                      }
                      tone={user.mfaVerifiedInSession ? 'success' : 'warning'}
                    />
                  </div>
                }
              >
                <div className="space-y-5">
                  {user.mfaEnabled && user.mfaVerifiedInSession ? (
                    <AlertBanner tone="success" title="MFA is enabled and verified">
                      Your current session has completed step-up TOTP verification.
                    </AlertBanner>
                  ) : null}

                  {!user.mfaEnabled && !mfaSecret ? (
                    <div className="space-y-3">
                      <p className="text-sm text-muted">
                        Generate a Base32 secret to add manually to your authenticator app (no QR
                        code library is used).
                      </p>
                      <Button size="lg" loading={busyKey === 'enroll'} onClick={handleEnrollMfa}>
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        Start MFA enrollment
                      </Button>
                    </div>
                  ) : null}

                  {mfaSecret ? (
                    <div className="space-y-2.5 rounded-[14px] border border-white/90 bg-white/80 p-4 text-xs shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-foreground">Base32 Secret</p>
                        <Button variant="outline" size="sm" onClick={handleCopySecret}>
                          {copiedSecret ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {copiedSecret ? 'Copied' : 'Copy'}
                        </Button>
                      </div>
                      <p className="break-all rounded-[11px] border border-slate-200/90 bg-white px-3 py-2.5 font-mono text-foreground">
                        {mfaSecret.secretBase32}
                      </p>
                      <p className="pt-1 font-semibold text-foreground">Authenticator URI</p>
                      <p className="break-all font-mono text-[11px] text-muted">
                        {mfaSecret.otpauthUri}
                      </p>
                    </div>
                  ) : null}

                  {(user.mfaEnabled && !user.mfaVerifiedInSession) || mfaSecret ? (
                    <form onSubmit={handleSubmitMfaCode} noValidate className="max-w-sm space-y-4">
                      <FormField
                        id="security-mfa-code"
                        label={
                          user.mfaEnabled ? 'Verify 6-digit TOTP code' : 'Confirm MFA enrollment'
                        }
                        hint="Enter the 6-digit code from your authenticator app."
                        error={codeError}
                        required
                      >
                        <Input
                          id="security-mfa-code"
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
                          aria-describedby={getFieldDescribedBy(
                            'security-mfa-code',
                            true,
                            Boolean(codeError),
                          )}
                          value={mfaCode}
                          onChange={(e) => {
                            setMfaCode(e.target.value);
                            if (codeError) setCodeError(undefined);
                          }}
                          className="font-mono tracking-[0.35em]"
                        />
                      </FormField>
                      <Button type="submit" size="lg" loading={busyKey === 'submit'}>
                        {busyKey === 'submit'
                          ? 'Verifying…'
                          : user.mfaEnabled
                            ? 'Verify MFA for this session'
                            : 'Enable & verify MFA'}
                      </Button>
                    </form>
                  ) : null}
                </div>
              </SectionCard>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
