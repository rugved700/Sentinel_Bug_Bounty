'use client';

import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { Settings } from 'lucide-react';
import { OrganizationDto } from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatusBadge,
  Textarea,
} from '@sentinel/ui';
import { ApiError, apiRequest, encodePathSegment } from '../../../../lib/api-client';
import {
  SAFE_EMAIL_MAX_LENGTH,
  hasControlChars,
  isSafeEmailInput,
  isValidDomainName,
  normalizeDomainName,
  normalizeEmail,
} from '../../../../lib/input-security';
import { useAuth } from '../../../../components/auth-provider';
import { useOrganization } from '../../../../components/organization-provider';

function statusTone(status: OrganizationDto['verificationStatus']) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'SUSPENDED') return 'danger' as const;
  return 'warning' as const;
}

export default function OrganizationSettingsPage() {
  const { user, loading } = useAuth();
  const {
    selectedOrgId,
    selectedOrg,
    loadingOrgs,
    banner,
    setBanner,
    busy,
    setBusy,
    loadOrganizations,
  } = useOrganization();

  const [editName, setEditName] = useState('');
  const [editDomain, setEditDomain] = useState('');
  const [proofEmail, setProofEmail] = useState('');
  const [proofNote, setProofNote] = useState('');

  const settingsHeadingId = useId();
  const verifyHeadingId = useId();

  useEffect(() => {
    if (selectedOrg) {
      setEditName(selectedOrg.name);
      setEditDomain(selectedOrg.domain);
      setProofEmail(selectedOrg.verificationContactEmail ?? '');
      setProofNote(selectedOrg.verificationProofNote ?? '');
    } else {
      setEditName('');
      setEditDomain('');
      setProofEmail('');
      setProofNote('');
    }
  }, [selectedOrg]);

  const isOwnerAdmin = selectedOrg?.membershipRole === 'owner_admin';
  const mfaHref = user?.mfaEnabled ? '/mfa?next=/organization/settings' : '/account/security';

  async function handleUpdateOrg(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrgId || busy) return;
    const trimmedName = editName.trim();
    const normalizedDomain = normalizeDomainName(editDomain);
    if (trimmedName.length < 2 || hasControlChars(trimmedName, false)) {
      setBanner({
        tone: 'error',
        message: 'Organization name must be 2–120 printable characters.',
      });
      return;
    }
    if (!isValidDomainName(normalizedDomain)) {
      setBanner({
        tone: 'error',
        message: 'Enter a valid domain name (e.g., acme.example.com).',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      await apiRequest<OrganizationDto>(`/organizations/${encodePathSegment(selectedOrgId)}`, {
        method: 'PATCH',
        body: { name: trimmedName, domain: normalizedDomain },
      });
      await loadOrganizations();
      setBanner({ tone: 'success', message: 'Organization settings updated.' });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to update organization.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitVerification(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrgId || busy) return;
    const trimmedEmail = proofEmail.trim();
    const trimmedNote = proofNote.trim();
    if (!isSafeEmailInput(trimmedEmail)) {
      setBanner({
        tone: 'error',
        message: 'Enter a valid verification contact email address.',
      });
      return;
    }
    if (trimmedNote.length < 10 || trimmedNote.length > 500 || hasControlChars(trimmedNote, true)) {
      setBanner({
        tone: 'error',
        message: 'Verification proof note must be 10–500 printable characters.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      await apiRequest<OrganizationDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/verification-request`,
        {
          method: 'POST',
          body: {
            verificationContactEmail: normalizeEmail(trimmedEmail),
            verificationProofNote: trimmedNote,
          },
        },
      );
      await loadOrganizations();
      setBanner({
        tone: 'success',
        message: 'Verification proof submitted for Platform Operations review.',
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to submit verification proof.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Workspace Settings', tone: 'info' }}
        title="Organization Settings"
        description="Update organization profile details and submit domain verification proof for Platform Operations review."
      />

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {loading || loadingOrgs ? (
        <SkeletonCard label="Loading organization settings…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in to view or modify organization settings."
        >
          <Link
            href="/login?next=/organization/settings"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !selectedOrg ? (
        <EmptyState
          icon={<Settings className="h-6 w-6" />}
          title="No organization selected"
          description="Create or select an organization workspace in Overview before editing settings."
          action={
            <Link
              href="/organization"
              className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
            >
              Go to Overview
            </Link>
          }
        />
      ) : (
        <>
          {!user.mfaVerifiedInSession ? (
            <AlertBanner tone="warning" title="MFA step-up required">
              Updating settings or submitting verification proof requires verified TOTP MFA in this
              session.{' '}
              <Link href={mfaHref} className="font-semibold text-link underline hover:text-link-hover">
                {user.mfaEnabled ? 'Verify MFA code' : 'Enroll MFA in Account security'}
              </Link>
              .
            </AlertBanner>
          ) : null}

          {!isOwnerAdmin ? (
            <AlertBanner tone="info" title="Read-only role">
              Your current role in <strong>{selectedOrg.name}</strong> is{' '}
              <span className="font-mono">{selectedOrg.membershipRole}</span>. Only{' '}
              <span className="font-mono">owner_admin</span> with verified MFA can modify workspace
              settings or submit verification proof. The server enforces this restriction.
            </AlertBanner>
          ) : (
            <div className="grid gap-6 xl:grid-cols-2">
              <SectionCard
                title={`Settings — ${selectedOrg.name}`}
                description="Changes are recorded in the organization audit log."
                actions={
                  <StatusBadge
                    label={selectedOrg.verificationStatus}
                    tone={statusTone(selectedOrg.verificationStatus)}
                  />
                }
              >
                {selectedOrg.verificationDecisionReason ? (
                  <AlertBanner tone="info" className="mb-4">
                    Admin note: {selectedOrg.verificationDecisionReason}
                  </AlertBanner>
                ) : null}
                <form
                  onSubmit={handleUpdateOrg}
                  aria-labelledby={settingsHeadingId}
                  className="space-y-4"
                >
                  <h3 id={settingsHeadingId} className="sr-only">
                    Organization settings form
                  </h3>
                  <div className="space-y-1">
                    <Label htmlFor="edit-org-name">Organization name</Label>
                    <Input
                      id="edit-org-name"
                      name="name"
                      type="text"
                      minLength={2}
                      maxLength={120}
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="edit-org-domain">Primary domain</Label>
                    <Input
                      id="edit-org-domain"
                      name="domain"
                      type="text"
                      spellCheck={false}
                      minLength={3}
                      maxLength={253}
                      required
                      value={editDomain}
                      onChange={(e) => setEditDomain(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                  <Button type="submit" loading={busy} disabled={!user.mfaVerifiedInSession}>
                    Save settings
                  </Button>
                </form>
              </SectionCard>

              <SectionCard
                title="Verification Proof"
                description="Submit domain and security contact proof for Platform Operations review."
              >
                <form
                  onSubmit={handleSubmitVerification}
                  aria-labelledby={verifyHeadingId}
                  className="space-y-4"
                >
                  <h3 id={verifyHeadingId} className="sr-only">
                    Submit verification proof form
                  </h3>
                  <div className="space-y-1">
                    <Label htmlFor="proof-email">Verification contact email</Label>
                    <Input
                      id="proof-email"
                      name="verificationContactEmail"
                      type="email"
                      spellCheck={false}
                      maxLength={SAFE_EMAIL_MAX_LENGTH}
                      required
                      value={proofEmail}
                      onChange={(e) => setProofEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="proof-note">Proof note (10–500 characters)</Label>
                      <span className="font-mono text-xs text-muted">{proofNote.length} / 500</span>
                    </div>
                    <Textarea
                      id="proof-note"
                      name="verificationProofNote"
                      rows={3}
                      required
                      minLength={10}
                      maxLength={500}
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    loading={busy}
                    disabled={
                      !user.mfaVerifiedInSession || selectedOrg.verificationStatus === 'VERIFIED'
                    }
                  >
                    {selectedOrg.verificationStatus === 'VERIFIED'
                      ? 'Already verified'
                      : 'Submit verification proof'}
                  </Button>
                </form>
              </SectionCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}
