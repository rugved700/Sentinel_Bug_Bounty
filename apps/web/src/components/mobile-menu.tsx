'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, ShieldCheck } from 'lucide-react';
import { AuthenticatedUserDto } from '@sentinel/contracts';
import { Button, StatusBadge, cn } from '@sentinel/ui';
import { HashNavLink } from './hash-nav-link';

export interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
}

export interface MobileMenuProps {
  open: boolean;
  onClose: (returnFocus?: boolean) => void;
  items: NavItem[];
  user: AuthenticatedUserDto | null;
  loading: boolean;
  signingOut: boolean;
  onLogout: () => void;
}

export function MobileMenu({
  open,
  onClose,
  items,
  user,
  loading,
  signingOut,
  onLogout,
}: MobileMenuProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose(true);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      id="mobile-site-menu"
      role="region"
      aria-label="Mobile navigation"
      className="glass-solid mx-auto mt-2 max-w-[1080px] rounded-[18px] px-4 pb-5 pt-3 shadow-drawer lg:hidden"
    >
      <nav aria-label="Mobile primary" className="flex flex-col gap-1">
        {items.map((item) => {
          const isHashLink = item.href.includes('#');
          const active =
            !isHashLink &&
            (item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <HashNavLink
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              onClick={() => onClose(false)}
              className={cn(
                'flex min-h-[44px] items-center rounded-[12px] px-3 py-2 text-sm font-semibold transition-colors duration-150',
                active
                  ? 'border-l-[3px] border-accent bg-accent-soft text-foreground'
                  : 'text-link hover:bg-accent-soft/45 hover:text-link-hover',
              )}
            >
              {item.label}
            </HashNavLink>
          );
        })}
      </nav>

      <div className="mt-4 space-y-3 border-t border-border/70 pt-4">
        {loading ? (
          <p className="text-xs text-muted">Checking session…</p>
        ) : user ? (
          <>
            <div className="space-y-1.5 rounded-[14px] border border-border/75 bg-canvas/70 p-3">
              <p className="truncate font-mono text-xs font-medium text-foreground">{user.email}</p>
              <StatusBadge
                label={
                  user.mfaVerifiedInSession
                    ? 'MFA Verified'
                    : user.mfaEnabled
                      ? 'MFA Step-Up Needed'
                      : 'MFA Not Enrolled'
                }
                tone={user.mfaVerifiedInSession ? 'success' : 'warning'}
              />
            </div>
            <Link
              href="/account/security"
              onClick={() => onClose(false)}
              className="flex min-h-[44px] w-full items-center gap-2 rounded-[12px] border border-border bg-white px-3 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-accent-soft/35"
            >
              <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
              Account security
            </Link>
            <Button
              variant="outline"
              loading={signingOut}
              onClick={onLogout}
              className="w-full"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </>
        ) : (
          <div className="grid gap-2">
            <Link
              href="/login"
              onClick={() => onClose(false)}
              className="flex min-h-[44px] items-center justify-center rounded-[12px] border border-border bg-white px-4 text-sm font-semibold text-link transition-colors duration-150 hover:bg-accent-soft/35 hover:text-link-hover"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              onClick={() => onClose(false)}
              className="flex min-h-[44px] items-center justify-center rounded-[14px] bg-accent px-4 text-sm font-semibold text-white shadow-sm hover:bg-accent-hover"
            >
              Get started
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
