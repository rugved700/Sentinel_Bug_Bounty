'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, LogOut, Menu, ShieldCheck, UserRound, X } from 'lucide-react';
import { PORTAL_ROUTES } from '@sentinel/contracts';
import { Button, StatusBadge, cn } from '@sentinel/ui';
import { useAuth } from './auth-provider';
import { HashNavLink } from './hash-nav-link';
import { MobileMenu, type NavItem } from './mobile-menu';

const SIGNED_OUT_NAV: NavItem[] = [
  { href: '/#programs', label: 'Programs' },
  { href: '/#how', label: 'How it works' },
  { href: '/for-researchers', label: 'For Researchers' },
  { href: '/for-organizations', label: 'For Organizations' },
  { href: '/security', label: 'Security' },
  { href: '/#faq', label: 'FAQ' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const accountTriggerRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuContainerRef = useRef<HTMLDivElement | null>(null);

  const navItems: NavItem[] = user
    ? [
        { href: PORTAL_ROUTES.researcher, label: 'Researcher Portal' },
        { href: PORTAL_ROUTES.organization, label: 'Organization Portal' },
        ...(user.isPlatformOperations
          ? [{ href: PORTAL_ROUTES.admin, label: 'Platform Admin' }]
          : []),
      ]
    : SIGNED_OUT_NAV;

  useEffect(() => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setAccountMenuOpen(false);
        accountTriggerRef.current?.focus();
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        accountMenuContainerRef.current &&
        !accountMenuContainerRef.current.contains(event.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [accountMenuOpen]);

  const closeMobileMenu = useCallback((returnFocus = false) => {
    setMobileOpen(false);
    if (returnFocus) {
      mobileTriggerRef.current?.focus();
    }
  }, []);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      setAccountMenuOpen(false);
      setMobileOpen(false);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="sticky top-0 z-30 px-4 pt-4">
      <header className="glass mx-auto flex max-w-[1080px] items-center justify-between gap-2 !rounded-[18px] px-2.5 py-2 pl-4 sm:gap-3 sm:px-3 sm:py-2.5 sm:pl-5">
        <HashNavLink
          href={PORTAL_ROUTES.public}
          className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-display text-[17px] font-extrabold tracking-[-0.03em] text-foreground transition-colors duration-150 hover:text-link-hover sm:text-[19px]"
        >
          <span aria-hidden="true" className="text-accent">
            ◈
          </span>
          <span>Sentinel</span>
        </HashNavLink>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-5 text-[14px] font-medium lg:flex"
        >
          {navItems.map((item) => {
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
                className={cn(
                  'relative whitespace-nowrap py-1.5 transition-colors duration-150 hover:text-link-hover',
                  active
                    ? 'font-semibold text-foreground after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-accent'
                    : 'text-link',
                )}
              >
                {item.label}
              </HashNavLink>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-4 lg:flex">
          {loading ? (
            <span className="text-xs text-muted">Checking session…</span>
          ) : user ? (
            <div ref={accountMenuContainerRef} className="relative">
              <button
                ref={accountTriggerRef}
                type="button"
                aria-expanded={accountMenuOpen}
                aria-controls="account-menu-panel"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border border-white/85 bg-white/75 px-3 py-1.5 text-sm font-semibold text-foreground shadow-sm transition-colors duration-150 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <UserRound className="h-4 w-4 text-muted" aria-hidden="true" />
                <span className="max-w-[150px] truncate font-mono text-xs">{user.email}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-muted transition-transform duration-150',
                    accountMenuOpen ? 'rotate-180' : '',
                  )}
                  aria-hidden="true"
                />
              </button>

              {accountMenuOpen ? (
                <div
                  id="account-menu-panel"
                  className="glass-solid absolute right-0 mt-2 w-72 rounded-[18px] p-3 shadow-xl"
                >
                  <div className="space-y-2 border-b border-slate-200/80 pb-3">
                    <p className="truncate font-mono text-xs font-medium text-foreground">
                      {user.email}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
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
                      {user.isPlatformOperations ? (
                        <StatusBadge label="platform_operations" tone="info" />
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-col gap-1">
                    <Link
                      href="/account/security"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex min-h-[44px] items-center gap-2 rounded-[11px] px-3 py-2 text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-white/80"
                    >
                      <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                      Account security
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={signingOut}
                      onClick={handleLogout}
                      className="min-h-[44px] justify-start px-3 text-sm"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      {signingOut ? 'Signing out…' : 'Sign out'}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link
                href="/login"
                className="whitespace-nowrap text-sm font-semibold text-link transition-colors duration-150 hover:text-link-hover"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-[14px] bg-accent px-[18px] text-sm font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)] motion-reduce:transform-none"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
          {!loading && !user ? (
            <Link
              href="/signup"
              className="inline-flex min-h-[44px] w-auto items-center whitespace-nowrap rounded-[12px] bg-accent px-3 text-xs font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover sm:px-3.5 sm:text-sm"
            >
              Get started
            </Link>
          ) : null}
          <button
            ref={mobileTriggerRef}
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-site-menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[12px] border border-white/85 bg-white/75 px-2.5 text-xs font-semibold text-foreground shadow-sm transition-colors duration-150 hover:bg-white sm:px-3 sm:text-sm"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{mobileOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>
      </header>

      <MobileMenu
        open={mobileOpen}
        onClose={closeMobileMenu}
        items={navItems}
        user={user}
        loading={loading}
        signingOut={signingOut}
        onLogout={handleLogout}
      />
    </div>
  );
}
