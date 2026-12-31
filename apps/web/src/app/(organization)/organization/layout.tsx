'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, History, Layers, Settings, Users } from 'lucide-react';
import { Label, PortalShell, Select, StatusBadge } from '@sentinel/ui';
import { AmbientBlobs } from '../../../components/ambient-blobs';
import { OrganizationProvider, useOrganization } from '../../../components/organization-provider';

function orgStatusTone(status: string) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'SUSPENDED') return 'danger' as const;
  return 'warning' as const;
}

function OrganizationShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    orgs,
    selectedOrgId,
    setSelectedOrgId,
    selectedOrg,
    programs,
    programsLoaded,
    members,
    membersLoaded,
  } = useOrganization();

  const navItems = [
    {
      href: '/organization',
      label: 'Overview',
      icon: <Building2 className="h-4 w-4" />,
      active: pathname === '/organization',
    },
    {
      href: '/organization/programs',
      label: 'Programs',
      icon: <Layers className="h-4 w-4" />,
      active: pathname === '/organization/programs',
      badge: programsLoaded ? programs.length : undefined,
    },
    {
      href: '/organization/members',
      label: 'Team',
      icon: <Users className="h-4 w-4" />,
      active: pathname === '/organization/members',
      badge: membersLoaded ? members.length : undefined,
    },
    {
      href: '/organization/audit',
      label: 'Audit',
      icon: <History className="h-4 w-4" />,
      active: pathname === '/organization/audit',
    },
    {
      href: '/organization/settings',
      label: 'Settings',
      icon: <Settings className="h-4 w-4" />,
      active: pathname === '/organization/settings',
    },
  ];

  const workspaceSwitcher = (
    <div className="space-y-2">
      <Label htmlFor="sidebar-org-switcher" className="text-xs uppercase tracking-wide text-muted">
        Active workspace
      </Label>
      {orgs.length === 0 ? (
        <p className="text-xs text-muted">No organization memberships yet.</p>
      ) : (
        <>
          <Select
            id="sidebar-org-switcher"
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="min-h-[44px] text-xs font-medium sm:min-h-[38px]"
          >
            {orgs.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name} ({org.membershipRole})
              </option>
            ))}
          </Select>
          {selectedOrg ? (
            <StatusBadge
              label={selectedOrg.verificationStatus}
              tone={orgStatusTone(selectedOrg.verificationStatus)}
            />
          ) : null}
        </>
      )}
    </div>
  );

  return (
    <PortalShell
      title="Organization Portal"
      subtitle="Tenant-isolated workspaces, programs, and RBAC."
      badge={{ label: 'Tenant Isolated', tone: 'info' }}
      sidebarHeader={workspaceSwitcher}
      navItems={navItems}
      renderLink={(item, className, content) => (
        <Link
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={className}
        >
          {content}
        </Link>
      )}
    >
      {children}
    </PortalShell>
  );
}

export default function OrganizationLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AmbientBlobs variant="portal" />
      <div className="relative">
        <OrganizationProvider>
          <OrganizationShell>{children}</OrganizationShell>
        </OrganizationProvider>
      </div>
    </>
  );
}
