'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { UserPlus, Users } from 'lucide-react';
import {
  MembershipStatusDto,
  OrganizationMemberDto,
  OrgRoleDto,
} from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  DataTableWrapper,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  Select,
  SkeletonList,
  StatusBadge,
} from '@sentinel/ui';
import { ApiError, apiRequest, encodePathSegment } from '../../../../lib/api-client';
import {
  SAFE_EMAIL_MAX_LENGTH,
  SAFE_SEARCH_MAX_LENGTH,
  isSafeEmailInput,
  normalizeEmail,
} from '../../../../lib/input-security';
import { useAuth } from '../../../../components/auth-provider';
import { useOrganization } from '../../../../components/organization-provider';

export default function OrganizationMembersPage() {
  const { user, loading } = useAuth();
  const {
    selectedOrgId,
    selectedOrg,
    members,
    loadingOrgs,
    membersLoaded,
    banner,
    setBanner,
    busy,
    setBusy,
    ensureMembersLoaded,
  } = useOrganization();

  const canListMembers =
    selectedOrg?.membershipRole === 'owner_admin' ||
    selectedOrg?.membershipRole === 'program_manager';
  const canManageMembers = selectedOrg?.membershipRole === 'owner_admin';

  useEffect(() => {
    if (user?.id && selectedOrgId && canListMembers) {
      void ensureMembersLoaded(selectedOrgId);
    }
  }, [user?.id, selectedOrgId, canListMembers, ensureMembersLoaded]);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<OrgRoleDto>('triage_analyst');
  const [revokeTarget, setRevokeTarget] = useState<OrganizationMemberDto | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | MembershipStatusDto>('ALL');

  const addMemberHeadingId = useId();
  const membersCaptionId = useId();

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return members.filter((member) => {
      if (statusFilter !== 'ALL' && member.status !== statusFilter) return false;
      if (query && !member.email.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [members, searchQuery, statusFilter]);

  async function handleAddMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrgId || busy) return;
    const trimmedEmail = memberEmail.trim();
    if (!isSafeEmailInput(trimmedEmail)) {
      setBanner({
        tone: 'error',
        message: 'Enter a valid email address.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      await apiRequest<OrganizationMemberDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/members`,
        {
          method: 'POST',
          body: { email: normalizeEmail(trimmedEmail), role: memberRole },
        },
      );
      setMemberEmail('');
      await ensureMembersLoaded(selectedOrgId, true);
      setBanner({ tone: 'success', message: 'Member added.' });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to add member.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateMember(
    membershipId: string,
    payload: { role?: OrgRoleDto; status?: MembershipStatusDto },
  ) {
    if (!selectedOrgId || busy) return;
    setBusy(true);
    setBanner(null);
    try {
      await apiRequest<OrganizationMemberDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/members/${encodePathSegment(membershipId)}`,
        { method: 'PATCH', body: payload },
      );
      await ensureMembersLoaded(selectedOrgId, true);
      setBanner({ tone: 'success', message: 'Membership updated.' });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to update membership.',
      });
    } finally {
      setBusy(false);
      setRevokeTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Explicit Organization RBAC', tone: 'info' }}
        title="Team & RBAC"
        description="Add verified accounts and assign explicit roles. Revoking a member immediately cuts off workspace access; the last active owner_admin is protected."
      />

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {loading || loadingOrgs ? (
        <SkeletonList rows={3} label="Loading team memberships…" />
      ) : !user ? (
        <SectionCard title="Sign in required" description="Log in to manage team members.">
          <Link
            href="/login?next=/organization/members"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !selectedOrg ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No organization selected"
          description="Create or select an organization workspace in Overview."
        />
      ) : !canListMembers ? (
        <AlertBanner tone="info" title="No permission to view team roster">
          Your role in <strong>{selectedOrg.name}</strong> is{' '}
          <span className="font-mono">{selectedOrg.membershipRole}</span>. Viewing the team roster
          requires <span className="font-mono">owner_admin</span> or{' '}
          <span className="font-mono">program_manager</span>. The server enforces this check.
        </AlertBanner>
      ) : (
        <>
          {canManageMembers ? (
            <SectionCard
              title="Add Team Member"
              description="Only owner_admin with verified MFA can add or modify memberships."
              actions={<UserPlus className="h-4 w-4 text-muted" aria-hidden="true" />}
            >
              <form
                onSubmit={handleAddMember}
                aria-labelledby={addMemberHeadingId}
                className="flex flex-wrap items-end gap-3"
              >
                <h3 id={addMemberHeadingId} className="sr-only">
                  Add organization member form
                </h3>
                <div className="min-w-[240px] flex-1 space-y-1">
                  <Label htmlFor="member-email">Verified user email</Label>
                  <Input
                    id="member-email"
                    name="email"
                    type="email"
                    spellCheck={false}
                    maxLength={SAFE_EMAIL_MAX_LENGTH}
                    required
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                  />
                </div>
                <div className="min-w-[180px] space-y-1">
                  <Label htmlFor="member-role">Role</Label>
                  <Select
                    id="member-role"
                    name="role"
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as OrgRoleDto)}
                  >
                    <option value="owner_admin">owner_admin</option>
                    <option value="program_manager">program_manager</option>
                    <option value="triage_analyst">triage_analyst</option>
                    <option value="reward_approver">reward_approver</option>
                  </Select>
                </div>
                <Button type="submit" loading={busy}>
                  Add member
                </Button>
              </form>
            </SectionCard>
          ) : (
            <AlertBanner tone="info" title="Read-only roster">
              Your role is <span className="font-mono">program_manager</span>. You can view the team
              roster, but adding, updating, or revoking members requires{' '}
              <span className="font-mono">owner_admin</span> with verified MFA.
            </AlertBanner>
          )}

          <SectionCard
            title={`Members (${filteredMembers.length}${filteredMembers.length !== members.length ? ` of ${members.length}` : ''})`}
            description="Visible to owner_admin and program_manager roles."
            actions={
              members.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Label htmlFor="member-search" className="sr-only">
                    Search members by email
                  </Label>
                  <Input
                    id="member-search"
                    type="search"
                    placeholder="Filter by email…"
                    maxLength={SAFE_SEARCH_MAX_LENGTH}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="min-h-[44px] w-48 text-xs sm:min-h-[38px]"
                  />
                  <Label htmlFor="member-status-filter" className="sr-only">
                    Filter by status
                  </Label>
                  <Select
                    id="member-status-filter"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'ALL' | MembershipStatusDto)
                    }
                    className="min-h-[44px] w-32 text-xs sm:min-h-[38px]"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="REVOKED">REVOKED</option>
                  </Select>
                </div>
              ) : undefined
            }
          >
            {!membersLoaded ? (
              <SkeletonList rows={3} label="Loading members…" />
            ) : filteredMembers.length === 0 ? (
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title={members.length === 0 ? 'No members visible' : 'No matching members'}
                description={
                  members.length === 0
                    ? 'Member lists require owner_admin or program_manager role inside this organization.'
                    : 'Clear or adjust the email search or status filter.'
                }
              />
            ) : (
              <DataTableWrapper caption="Organization team members" captionId={membersCaptionId}>
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-muted">
                  <tr>
                    <th scope="col" className="border-b border-border px-4 py-2.5">
                      Email
                    </th>
                    <th scope="col" className="border-b border-border px-4 py-2.5">
                      Role
                    </th>
                    <th scope="col" className="border-b border-border px-4 py-2.5">
                      Status
                    </th>
                    <th scope="col" className="border-b border-border px-4 py-2.5">
                      MFA
                    </th>
                    {canManageMembers ? (
                      <th scope="col" className="border-b border-border px-4 py-2.5">
                        Actions
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredMembers.map((member) => (
                    <tr key={member.id} className="hover:bg-slate-50/70">
                      <td data-label="Email" className="px-4 py-3 font-mono text-xs">
                        {member.email}
                      </td>
                      <td data-label="Role" className="px-4 py-3">
                        <StatusBadge label={member.role} tone="info" />
                      </td>
                      <td data-label="Status" className="px-4 py-3">
                        <StatusBadge
                          label={member.status}
                          tone={member.status === 'ACTIVE' ? 'success' : 'danger'}
                        />
                      </td>
                      <td data-label="MFA" className="px-4 py-3 text-xs">
                        {member.mfaEnabled ? 'Enabled' : 'Not enrolled'}
                      </td>
                      {canManageMembers ? (
                        <td data-label="Actions" className="px-4 py-3">
                          {member.status === 'ACTIVE' ? (
                            <Button
                              size="sm"
                              variant="dangerOutline"
                              disabled={busy}
                              onClick={() => setRevokeTarget(member)}
                            >
                              Revoke {member.email}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => handleUpdateMember(member.id, { status: 'ACTIVE' })}
                            >
                              Reactivate {member.email}
                            </Button>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </DataTableWrapper>
            )}
          </SectionCard>
        </>
      )}

      <ConfirmDialog
        open={revokeTarget !== null}
        title={revokeTarget ? `Revoke access for ${revokeTarget.email}?` : 'Revoke member?'}
        description="This immediately removes all workspace access for this account. The last active owner_admin cannot be revoked."
        confirmLabel="Revoke access"
        tone="danger"
        busy={busy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) {
            void handleUpdateMember(revokeTarget.id, { status: 'REVOKED' });
          }
        }}
      />
    </div>
  );
}
