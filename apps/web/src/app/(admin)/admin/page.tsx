'use client';

import React, { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  OrganizationDto,
  OrganizationVerificationStatusDto,
} from '@sentinel/contracts';
import {
  Button,
  ConfirmDialog,
  DataTableWrapper,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  Select,
  SkeletonCard,
  SkeletonList,
  StatusBadge,
} from '@sentinel/ui';
import { useAuth } from '../../../components/auth-provider';
import { useAdmin } from '../../../components/admin-provider';
import { SAFE_SEARCH_MAX_LENGTH } from '../../../lib/input-security';

function statusTone(status: OrganizationVerificationStatusDto) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'SUSPENDED') return 'danger' as const;
  return 'warning' as const;
}

export default function AdminOrganizationsPage() {
  const { user, loading } = useAuth();
  const { organizations, busy, loadOrganizations, decideOrganization } = useAdmin();
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [suspendTarget, setSuspendTarget] = useState<OrganizationDto | null>(null);
  const captionId = useId();

  const filteredOrgs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return organizations;
    return organizations.filter(
      (org) =>
        org.name.toLowerCase().includes(query) ||
        org.slug.toLowerCase().includes(query) ||
        org.domain.toLowerCase().includes(query),
    );
  }, [organizations, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'MFA & Recorded Reason Required', tone: 'warning' }}
        title="Platform Operations Portal"
        description="Review organization verification proof, verify legitimate workspaces, or suspend risky organizations."
      />

      {loading ? (
        <SkeletonCard label="Checking session…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in with a platform_operations account and verify TOTP MFA."
        >
          <Link
            href="/login?next=/admin"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !user.isPlatformOperations ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="No permission"
          description="This queue requires the platform_operations role with verified MFA. Server authorization enforces this restriction."
        />
      ) : (
        <SectionCard
          title={`Organization Verification Queue (${filteredOrgs.length})`}
          description="Filter and load organizations awaiting review."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {organizations.length > 0 ? (
                <>
                  <Label htmlFor="admin-org-search" className="sr-only">
                    Filter loaded organizations
                  </Label>
                  <Input
                    id="admin-org-search"
                    type="search"
                    placeholder="Filter name, slug, domain…"
                    maxLength={SAFE_SEARCH_MAX_LENGTH}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="min-h-[44px] w-48 text-xs sm:min-h-[38px]"
                  />
                </>
              ) : null}
              <Label htmlFor="status-filter" className="sr-only">
                Status filter
              </Label>
              <Select
                id="status-filter"
                name="status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="min-h-[44px] w-48 text-xs sm:min-h-[38px]"
              >
                <option value="">All statuses</option>
                <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                <option value="VERIFIED">VERIFIED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </Select>
              <Button size="sm" loading={busy} onClick={() => loadOrganizations(statusFilter)}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Load organization queue
              </Button>
            </div>
          }
        >
          {busy && organizations.length === 0 ? (
            <SkeletonList rows={3} label="Loading organizations…" />
          ) : filteredOrgs.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title={
                organizations.length === 0 ? 'No organizations loaded' : 'No matching organizations'
              }
              description={
                organizations.length === 0
                  ? 'Enter a recorded reason above and click "Load organization queue".'
                  : 'Clear or adjust the search filter.'
              }
            />
          ) : (
            <DataTableWrapper
              caption="Organizations awaiting verification review"
              captionId={captionId}
            >
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-muted">
                <tr>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Organization
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Domain
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Proof
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Status
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Decision
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrgs.map((org) => (
                  <tr key={org.id} className="align-top hover:bg-slate-50/70">
                    <td data-label="Organization" className="px-4 py-3">
                      <div className="font-semibold text-foreground">{org.name}</div>
                      <div className="font-mono text-xs text-muted">{org.slug}</div>
                    </td>
                    <td data-label="Domain" className="px-4 py-3 font-mono text-xs">
                      {org.domain}
                    </td>
                    <td data-label="Proof" className="px-4 py-3 text-xs text-foreground">
                      <div>{org.verificationContactEmail ?? 'No contact email'}</div>
                      <div className="max-w-xs text-muted">
                        {org.verificationProofNote ?? 'No proof note submitted'}
                      </div>
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <StatusBadge
                        label={org.verificationStatus}
                        tone={statusTone(org.verificationStatus)}
                      />
                    </td>
                    <td data-label="Decision" className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="success"
                          disabled={busy}
                          onClick={() => decideOrganization(org.id, 'VERIFIED')}
                        >
                          Verify {org.slug}
                        </Button>
                        <Button
                          size="sm"
                          variant="dangerOutline"
                          disabled={busy}
                          onClick={() => setSuspendTarget(org)}
                        >
                          Suspend {org.slug}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => decideOrganization(org.id, 'PENDING_VERIFICATION')}
                        >
                          Pending {org.slug}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTableWrapper>
          )}
        </SectionCard>
      )}

      <ConfirmDialog
        open={suspendTarget !== null}
        title={suspendTarget ? `Suspend "${suspendTarget.name}"?` : 'Suspend organization?'}
        description="Suspending immediately blocks all active members from reading or modifying this workspace until restored."
        confirmLabel="Suspend organization"
        tone="danger"
        busy={busy}
        onCancel={() => setSuspendTarget(null)}
        onConfirm={() => {
          if (suspendTarget) {
            const id = suspendTarget.id;
            setSuspendTarget(null);
            void decideOrganization(id, 'SUSPENDED');
          }
        }}
      />
    </div>
  );
}
