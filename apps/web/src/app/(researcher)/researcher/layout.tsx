'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Eye, Lock, Settings, UserRound } from 'lucide-react';
import { PortalShell } from '@sentinel/ui';
import { AmbientBlobs } from '../../../components/ambient-blobs';
import { ResearcherProvider } from '../../../components/researcher-provider';

export default function ResearcherLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const navItems = [
    {
      href: '/researcher',
      label: 'Public Profile',
      icon: <UserRound className="h-4 w-4" />,
      active: pathname === '/researcher',
    },
    {
      href: '/researcher/private-details',
      label: 'Private Identity',
      icon: <Lock className="h-4 w-4" />,
      active: pathname === '/researcher/private-details',
    },
    {
      href: '/researcher/public-preview',
      label: 'Public Lookup',
      icon: <Eye className="h-4 w-4" />,
      active: pathname === '/researcher/public-preview',
    },
    {
      href: '/account/security',
      label: 'Settings',
      icon: <Settings className="h-4 w-4" />,
      active: pathname === '/account/security',
    },
  ];

  return (
    <>
      <AmbientBlobs variant="portal" />
      <div className="relative">
        <ResearcherProvider>
          <PortalShell
            title="Researcher Portal"
            subtitle="Manage public handle and separated private identity fields."
            badge={{ label: 'Data Separated', tone: 'info' }}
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
        </ResearcherProvider>
      </div>
    </>
  );
}
