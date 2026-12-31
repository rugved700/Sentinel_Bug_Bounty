'use client';

import React, { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { Layers, RefreshCw, ShieldAlert } from 'lucide-react';
import { ProgramDto } from '@sentinel/contracts';
import {
  Button,
  ConfirmDialog,
  DataTableWrapper,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  SkeletonCard,
  SkeletonList,
  StatusBadge,
} from '@sentinel/ui';
import { useAuth } from '../../../../components/auth-provider';
import { useAdmin } from '../../../../components/admin-provider';
import { SAFE_SEARCH_MAX_LENGTH } from '../../../../lib/input-security';

export default function AdminProgramsPage() {
  const { user, loading } = useAuth();
  const { programs, busy, loadProgramsInReview, decideProgram } = useAdmin();
  const [rejectTarget, setRejectTarget] = useState<ProgramDto | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const captionId = useId();

  const filteredPrograms = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return programs;
    return programs.filter(
      (program) =>
        program.name.toLowerCase().includes(query) || program.slug.toLowerCase().includes(query),
    );
  }, [programs, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Mandatory Public Program Review', tone: 'warning' }}
        title="Program Publication Review"
        description="Approve and publish verified public programs or reject them back to draft with your recorded reason."
      />

      {loading ? (
        <SkeletonCard label="Checking session…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in with a platform_operations account and verify TOTP MFA."
        >
          <Link
            href="/login?next=/admin/programs"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !user.isPlatformOperations ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="No permission"
          description="This queue requires the platform_operations role with verified MFA."
        />
      ) : (
        <SectionCard
          title={`Programs in Review (${filteredPrograms.length})`}
          description="Loads programs currently in IN_REVIEW status."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {programs.length > 0 ? (
                <>
                  <Label htmlFor="admin-program-search" className="sr-only">
                    Filter programs in review
                  </Label>
                  <Input
                    id="admin-program-search"
                    type="search"
                    placeholder="Filter name or slug…"
                    maxLength={SAFE_SEARCH_MAX_LENGTH}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="min-h-[44px] w-48 text-xs sm:min-h-[38px]"
                  />
                </>
              ) : null}
              <Button size="sm" loading={busy} onClick={loadProgramsInReview}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Load programs in review
              </Button>
            </div>
          }
        >
          {busy && programs.length === 0 ? (
            <SkeletonList rows={3} label="Loading programs in review…" />
          ) : filteredPrograms.length === 0 ? (
            <EmptyState
              icon={<Layers className="h-5 w-5" />}
              title={programs.length === 0 ? 'No programs loaded' : 'No matching programs'}
              description={
                programs.length === 0
                  ? 'Enter a recorded reason above and click "Load programs in review".'
                  : 'Clear or adjust the search filter.'
              }
            />
          ) : (
            <DataTableWrapper caption="Programs awaiting publication review" captionId={captionId}>
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-muted">
                <tr>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Program
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Visibility
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Version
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
                {filteredPrograms.map((program) => (
                  <tr key={program.id} className="align-top hover:bg-slate-50/70">
                    <td data-label="Program" className="px-4 py-3">
                      <div className="font-semibold text-foreground">{program.name}</div>
                      <div className="font-mono text-xs text-muted">{program.slug}</div>
                    </td>
                    <td data-label="Visibility" className="px-4 py-3">
                      <StatusBadge label={program.visibility} tone="info" />
                    </td>
                    <td data-label="Version" className="px-4 py-3 font-mono text-xs">
                      {program.activeVersionNumber ? `v${program.activeVersionNumber}` : 'None'}
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <StatusBadge
                        label={program.status}
                        tone={program.status === 'PUBLISHED' ? 'success' : 'warning'}
                      />
                    </td>
                    <td data-label="Decision" className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="success"
                          disabled={busy}
                          onClick={() => decideProgram(program.id, 'APPROVE_PUBLISH')}
                        >
                          Approve &amp; publish {program.slug}
                        </Button>
                        <Button
                          size="sm"
                          variant="warning"
                          disabled={busy}
                          onClick={() => setRejectTarget(program)}
                        >
                          Reject {program.slug}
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
        open={rejectTarget !== null}
        title={rejectTarget ? `Reject "${rejectTarget.name}" back to draft?` : 'Reject program?'}
        description="The program will return to DRAFT status with your X-Admin-Reason recorded as the review note."
        confirmLabel="Reject to draft"
        tone="warning"
        busy={busy}
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => {
          if (rejectTarget) {
            const id = rejectTarget.id;
            setRejectTarget(null);
            void decideProgram(id, 'REJECT_TO_DRAFT');
          }
        }}
      />
    </div>
  );
}
