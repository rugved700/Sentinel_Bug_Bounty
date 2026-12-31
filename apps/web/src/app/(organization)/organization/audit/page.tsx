'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { History } from 'lucide-react';
import {
  AlertBanner,
  DataTableWrapper,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  SkeletonList,
} from '@sentinel/ui';
import { useAuth } from '../../../../components/auth-provider';
import { useOrganization } from '../../../../components/organization-provider';
import { SAFE_SEARCH_MAX_LENGTH } from '../../../../lib/input-security';

export default function OrganizationAuditPage() {
  const { user, loading } = useAuth();
  const {
    selectedOrgId,
    selectedOrg,
    auditEvents,
    loadingOrgs,
    auditLoaded,
    banner,
    ensureAuditLoaded,
  } = useOrganization();
  const [searchQuery, setSearchQuery] = useState('');
  const captionId = useId();

  const canReadAudit =
    selectedOrg?.membershipRole === 'owner_admin' && Boolean(user?.mfaVerifiedInSession);

  useEffect(() => {
    if (user?.id && selectedOrgId && canReadAudit) {
      void ensureAuditLoaded(selectedOrgId);
    }
  }, [user?.id, selectedOrgId, canReadAudit, ensureAuditLoaded]);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return auditEvents;
    return auditEvents.filter(
      (event) =>
        event.action.toLowerCase().includes(query) ||
        event.actorRole.toLowerCase().includes(query) ||
        (event.reason ?? '').toLowerCase().includes(query),
    );
  }, [auditEvents, searchQuery]);

  const mfaHref = user?.mfaEnabled ? '/mfa?next=/organization/audit' : '/account/security';

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Append-Only Record', tone: 'info' }}
        title="Organization Audit Log"
        description="Tamper-evident record of sensitive actions inside this organization workspace. Enforced by PostgreSQL append-only triggers."
      />

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {loading || loadingOrgs ? (
        <SkeletonList rows={4} label="Loading organization audit events…" />
      ) : !user ? (
        <SectionCard title="Sign in required" description="Log in as owner_admin with verified MFA.">
          <Link
            href="/login?next=/organization/audit"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !selectedOrg ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No organization selected"
          description="Select an organization workspace in Overview to inspect its audit log."
        />
      ) : selectedOrg.membershipRole !== 'owner_admin' ? (
        <AlertBanner tone="info" title="No permission to view audit log">
          Your role in <strong>{selectedOrg.name}</strong> is{' '}
          <span className="font-mono">{selectedOrg.membershipRole}</span>. Reading workspace audit
          events requires <span className="font-mono">owner_admin</span> with verified TOTP MFA.
        </AlertBanner>
      ) : !user.mfaVerifiedInSession ? (
        <AlertBanner tone="warning" title="MFA step-up required">
          Reading organization audit logs requires verified TOTP MFA in this session.{' '}
          <Link href={mfaHref} className="font-semibold text-link underline hover:text-link-hover">
            {user.mfaEnabled ? 'Verify MFA code' : 'Enroll MFA in Account security'}
          </Link>
          .
        </AlertBanner>
      ) : (
        <SectionCard
          title={`Audit Events — ${selectedOrg.name}`}
          description="Showing append-only records for this workspace."
          actions={
            auditEvents.length > 0 ? (
              <div>
                <Label htmlFor="org-audit-search" className="sr-only">
                  Filter audit events
                </Label>
                <Input
                  id="org-audit-search"
                  type="search"
                  placeholder="Filter action, role, reason…"
                  maxLength={SAFE_SEARCH_MAX_LENGTH}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="min-h-[44px] w-56 text-xs sm:min-h-[38px]"
                />
              </div>
            ) : undefined
          }
        >
          {!auditLoaded ? (
            <SkeletonList rows={4} label="Loading audit events…" />
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title={auditEvents.length === 0 ? 'No audit events recorded' : 'No matching events'}
              description={
                auditEvents.length === 0
                  ? 'No audit events have been recorded for this organization yet.'
                  : 'Try clearing or adjusting your search query.'
              }
            />
          ) : (
            <DataTableWrapper caption="Organization audit events" captionId={captionId}>
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-muted">
                <tr>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Time (UTC)
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Action
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Actor role
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Reason
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td
                      data-label="Time (UTC)"
                      className="whitespace-nowrap px-4 py-2.5 font-mono text-muted"
                    >
                      {event.createdAt}
                    </td>
                    <td
                      data-label="Action"
                      className="px-4 py-2.5 font-mono font-medium text-foreground"
                    >
                      {event.action}
                    </td>
                    <td data-label="Actor role" className="px-4 py-2.5">
                      {event.actorRole}
                    </td>
                    <td data-label="Reason" className="px-4 py-2.5 text-foreground">
                      {event.reason ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTableWrapper>
          )}
        </SectionCard>
      )}
    </div>
  );
}
