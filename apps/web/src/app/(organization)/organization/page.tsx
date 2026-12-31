'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  History,
  Layers,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { OrganizationDto, OrganizationSummaryDto } from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  Input,
  Label,
  MetricCard,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatusBadge,
} from '@sentinel/ui';
import { ApiError, apiRequest } from '../../../lib/api-client';
import {
  hasControlChars,
  isValidDomainName,
  isValidOrgSlug,
  normalizeDomainName,
  normalizeOrgSlug,
} from '../../../lib/input-security';
import { useAuth } from '../../../components/auth-provider';
import { useOrganization } from '../../../components/organization-provider';

function statusTone(status: OrganizationDto['verificationStatus']) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'SUSPENDED') return 'danger' as const;
  return 'warning' as const;
}

export default function OrganizationOverviewPage() {
  const { user, loading } = useAuth();
  const {
    selectedOrg,
    setSelectedOrgId,
    programs,
    programsLoaded,
    members,
    membersLoaded,
    auditEvents,
    auditLoaded,
    loadingOrgs,
    banner,
    setBanner,
    busy,
    setBusy,
    loadOrganizations,
  } = useOrganization();

  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const createHeadingId = useId();

  const mfaHref = user?.mfaEnabled ? '/mfa?next=/organization' : '/account/security';

  async function handleCreateOrg(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const trimmedName = newName.trim();
    const normalizedSlug = normalizeOrgSlug(newSlug);
    const normalizedDomain = normalizeDomainName(newDomain);
    if (trimmedName.length < 2 || hasControlChars(trimmedName, false)) {
      setBanner({
        tone: 'error',
        message: 'Organization name must be 2–120 printable characters.',
      });
      return;
    }
    if (!isValidOrgSlug(normalizedSlug)) {
      setBanner({
        tone: 'error',
        message: 'Slug must be 3–63 lowercase letters, numbers, or single hyphens.',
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
      const created = await apiRequest<OrganizationSummaryDto>('/organizations', {
        method: 'POST',
        body: { name: trimmedName, slug: normalizedSlug, domain: normalizedDomain },
      });
      setNewName('');
      setNewSlug('');
      setNewDomain('');
      await loadOrganizations();
      setSelectedOrgId(created.id);
      setBanner({
        tone: 'success',
        message: `Created organization "${created.name}" (${created.verificationStatus}).`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to create organization.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Tenant Isolation, MFA & Asset Verification', tone: 'info' }}
        title="Organization Portal"
        description="Monitor workspace verification status, jump into programs, team roles, audit logs, and settings, or create a new workspace."
        actions={
          selectedOrg ? (
            <Link
              href="/organization/programs"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
            >
              Manage programs
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : undefined
        }
      />

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {loading || loadingOrgs ? (
        <SkeletonCard label="Loading organization workspaces…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in and verify TOTP MFA to manage organizations."
        >
          <Link
            href="/login?next=/organization"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : (
        <>
          {!user.mfaVerifiedInSession ? (
            <AlertBanner tone="warning" title="MFA step-up required">
              Creating or modifying an organization requires verified TOTP MFA in this session.{' '}
              <Link href={mfaHref} className="font-semibold text-link underline hover:text-link-hover">
                {user.mfaEnabled ? 'Verify MFA code' : 'Enroll MFA in Account security'}
              </Link>
              .
            </AlertBanner>
          ) : null}

          {selectedOrg ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  label="Verification"
                  value={
                    selectedOrg.verificationStatus === 'VERIFIED'
                      ? 'Verified'
                      : selectedOrg.verificationStatus === 'SUSPENDED'
                        ? 'Suspended'
                        : 'Pending'
                  }
                  hint={selectedOrg.domain}
                  icon={<ShieldCheck className="h-4 w-4" />}
                  tone={
                    selectedOrg.verificationStatus === 'VERIFIED'
                      ? 'success'
                      : selectedOrg.verificationStatus === 'SUSPENDED'
                        ? 'danger'
                        : 'warning'
                  }
                />
                <MetricCard
                  label="Programs"
                  value={programsLoaded ? programs.length : '—'}
                  hint="Open Programs to view"
                  icon={<Layers className="h-4 w-4" />}
                />
                <MetricCard
                  label="Team Members"
                  value={membersLoaded ? members.length : '—'}
                  hint="Open Team to view"
                  icon={<Users className="h-4 w-4" />}
                />
                <MetricCard
                  label="Audit Events"
                  value={auditLoaded ? auditEvents.length : '—'}
                  hint="Open Audit to view"
                  icon={<History className="h-4 w-4" />}
                />
              </div>

              <SectionCard
                title={selectedOrg.name}
                description={`Primary domain: ${selectedOrg.domain}`}
                actions={
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge label={selectedOrg.membershipRole} tone="info" />
                    <StatusBadge
                      label={selectedOrg.verificationStatus}
                      tone={statusTone(selectedOrg.verificationStatus)}
                    />
                  </div>
                }
              >
                {selectedOrg.verificationDecisionReason ? (
                  <AlertBanner tone="info" className="mb-4">
                    Admin note: {selectedOrg.verificationDecisionReason}
                  </AlertBanner>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Link
                    href="/organization/programs"
                    className="flex flex-col justify-between rounded-[14px] border border-slate-200/80 bg-white/75 p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-accent-soft/50"
                  >
                    <Layers className="h-5 w-5 text-accent" aria-hidden="true" />
                    <div className="mt-3">
                      <p className="text-sm font-semibold text-foreground">Programs</p>
                      <p className="text-xs text-muted">Assets, versions &amp; lifecycle</p>
                    </div>
                  </Link>
                  <Link
                    href="/organization/members"
                    className="flex flex-col justify-between rounded-[14px] border border-slate-200/80 bg-white/75 p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-accent-soft/50"
                  >
                    <Users className="h-5 w-5 text-accent" aria-hidden="true" />
                    <div className="mt-3">
                      <p className="text-sm font-semibold text-foreground">Team</p>
                      <p className="text-xs text-muted">Explicit RBAC memberships</p>
                    </div>
                  </Link>
                  <Link
                    href="/organization/audit"
                    className="flex flex-col justify-between rounded-[14px] border border-slate-200/80 bg-white/75 p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-accent-soft/50"
                  >
                    <History className="h-5 w-5 text-accent" aria-hidden="true" />
                    <div className="mt-3">
                      <p className="text-sm font-semibold text-foreground">Audit</p>
                      <p className="text-xs text-muted">Append-only event log</p>
                    </div>
                  </Link>
                  <Link
                    href="/organization/settings"
                    className="flex flex-col justify-between rounded-[14px] border border-slate-200/80 bg-white/75 p-4 transition-colors duration-150 hover:border-accent/40 hover:bg-accent-soft/50"
                  >
                    <Settings className="h-5 w-5 text-accent" aria-hidden="true" />
                    <div className="mt-3">
                      <p className="text-sm font-semibold text-foreground">Settings</p>
                      <p className="text-xs text-muted">Profile &amp; verification proof</p>
                    </div>
                  </Link>
                </div>
              </SectionCard>
            </>
          ) : null}

          <SectionCard
            title="Create New Organization Workspace"
            description="Requires verified TOTP MFA in your active session."
            actions={<Building2 className="h-5 w-5 text-muted" aria-hidden="true" />}
          >
            <form
              onSubmit={handleCreateOrg}
              aria-labelledby={createHeadingId}
              className="grid gap-4 md:grid-cols-3"
            >
              <h3 id={createHeadingId} className="sr-only">
                Create organization form
              </h3>
              <div className="space-y-1">
                <Label htmlFor="org-name">Organization name</Label>
                <Input
                  id="org-name"
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="org-slug">Slug</Label>
                <Input
                  id="org-slug"
                  name="slug"
                  type="text"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  minLength={3}
                  maxLength={63}
                  value={newSlug}
                  onChange={(e) => setNewSlug(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="org-domain">Primary domain</Label>
                <Input
                  id="org-domain"
                  name="domain"
                  type="text"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  minLength={3}
                  maxLength={253}
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="md:col-span-3">
                <Button type="submit" loading={busy} disabled={!user.mfaVerifiedInSession}>
                  Create organization
                </Button>
              </div>
            </form>
          </SectionCard>
        </>
      )}
    </div>
  );
}
