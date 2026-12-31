'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, FileCheck2, History, Layers } from 'lucide-react';
import { AlertBanner, Input, Label, PortalShell } from '@sentinel/ui';
import { AmbientBlobs } from '../../../components/ambient-blobs';
import { AdminProvider, useAdmin } from '../../../components/admin-provider';
import { useAuth } from '../../../components/auth-provider';

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const { reason, setReason, banner, organizations, assets, programs } = useAdmin();

  const navItems = [
    {
      href: '/admin',
      label: 'Organizations',
      icon: <Building2 className="h-4 w-4" />,
      active: pathname === '/admin',
      badge: organizations.length > 0 ? organizations.length : undefined,
    },
    {
      href: '/admin/assets',
      label: 'Asset Reviews',
      icon: <FileCheck2 className="h-4 w-4" />,
      active: pathname === '/admin/assets',
      badge: assets.length > 0 ? assets.length : undefined,
    },
    {
      href: '/admin/programs',
      label: 'Program Reviews',
      icon: <Layers className="h-4 w-4" />,
      active: pathname === '/admin/programs',
      badge: programs.length > 0 ? programs.length : undefined,
    },
    {
      href: '/admin/audit',
      label: 'Platform Audit',
      icon: <History className="h-4 w-4" />,
      active: pathname === '/admin/audit',
    },
  ];

  const mfaHref = user?.mfaEnabled
    ? `/mfa?next=${encodeURIComponent(pathname || '/admin')}`
    : '/account/security';

  return (
    <PortalShell
      title="Platform Operations"
      subtitle="Privileged review queues & platform audit."
      badge={{ label: 'MFA + Reason', tone: 'warning' }}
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
      {!loading && user && (!user.isPlatformOperations || !user.mfaVerifiedInSession) ? (
        <AlertBanner tone="warning" title="Restricted access">
          {!user.isPlatformOperations ? (
            'This account does not have the platform_operations role. Privileged queues and decisions are blocked by the server.'
          ) : (
            <>
              Verified TOTP MFA is required for platform operations.{' '}
              <Link href={mfaHref} className="font-semibold text-link underline hover:text-link-hover">
                {user.mfaEnabled ? 'Verify MFA code' : 'Enroll MFA in Account security'}
              </Link>
              .
            </>
          )}
        </AlertBanner>
      ) : null}

      {!loading && user && user.isPlatformOperations ? (
        <div className="rounded-[18px] border border-amber-300/80 bg-amber-50/85 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_12px_30px_rgba(31,45,75,0.06)] backdrop-blur-md">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label
                htmlFor="admin-reason"
                className="text-xs font-semibold uppercase tracking-wide text-amber-950"
              >
                Recorded admin reason — X-Admin-Reason (required, 8–500 chars)
              </Label>
              <span className="font-mono text-xs text-amber-950">
                {reason.trim().length} / 500
              </span>
            </div>
            <Input
              id="admin-reason"
              name="reason"
              type="text"
              required
              minLength={8}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Reviewing ticket #104 domain ownership verification"
            />
            <p className="text-xs text-amber-900">
              Sent automatically with every admin queue request and decision; stored permanently in
              the append-only audit log.
            </p>
          </div>
        </div>
      ) : null}

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {children}
    </PortalShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AmbientBlobs variant="portal" />
      <div className="relative">
        <AdminProvider>
          <AdminShell>{children}</AdminShell>
        </AdminProvider>
      </div>
    </>
  );
}
