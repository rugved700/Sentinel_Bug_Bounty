'use client';

import React, { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { History, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  Button,
  DataTableWrapper,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  SkeletonCard,
  SkeletonList,
} from '@sentinel/ui';
import { useAuth } from '../../../../components/auth-provider';
import { useAdmin } from '../../../../components/admin-provider';
import { SAFE_SEARCH_MAX_LENGTH } from '../../../../lib/input-security';

export default function AdminAuditPage() {
  const { user, loading } = useAuth();
  const { auditEvents, busy, loadPlatformAudit } = useAdmin();
  const [searchQuery, setSearchQuery] = useState('');
  const captionId = useId();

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

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Append-Only Trigger Enforced', tone: 'info' }}
        title="Platform Audit Events"
        description="System-wide append-only log of sensitive security events and privileged operations across all workspaces."
      />

      {loading ? (
        <SkeletonCard label="Checking session…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in with a platform_operations account and verify TOTP MFA."
        >
          <Link
            href="/login?next=/admin/audit"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !user.isPlatformOperations ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="No permission"
          description="Platform audit logs require the platform_operations role with verified MFA."
        />
      ) : (
        <SectionCard
          title={`Recent Platform Events (${filteredEvents.length})`}
          description="Reads are recorded as admin.audit.read with your X-Admin-Reason."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {auditEvents.length > 0 ? (
                <>
                  <Label htmlFor="admin-audit-search" className="sr-only">
                    Filter platform audit events
                  </Label>
                  <Input
                    id="admin-audit-search"
                    type="search"
                    placeholder="Filter action, role, reason…"
                    maxLength={SAFE_SEARCH_MAX_LENGTH}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="min-h-[44px] w-52 text-xs sm:min-h-[38px]"
                  />
                </>
              ) : null}
              <Button size="sm" loading={busy} onClick={loadPlatformAudit}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Load platform audit log
              </Button>
            </div>
          }
        >
          {busy && auditEvents.length === 0 ? (
            <SkeletonList rows={4} label="Loading platform audit events…" />
          ) : filteredEvents.length === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" />}
              title={auditEvents.length === 0 ? 'No audit events loaded' : 'No matching events'}
              description={
                auditEvents.length === 0
                  ? 'Enter a recorded reason above and click "Load platform audit log".'
                  : 'Clear or adjust the search filter.'
              }
            />
          ) : (
            <DataTableWrapper caption="Platform audit events" captionId={captionId}>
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
