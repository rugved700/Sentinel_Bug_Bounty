'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { cn } from '../lib/cn';
import { StatusBadge, type StatusBadgeProps } from './badge';

export interface PortalNavItem {
  href: string;
  label: string;
  icon?: React.ReactNode;
  active: boolean;
  badge?: string | number;
}

export interface PortalShellProps {
  title: string;
  subtitle?: string;
  badge?: { label: string; tone?: StatusBadgeProps['tone'] };
  navItems: PortalNavItem[];
  sidebarHeader?: React.ReactNode;
  renderLink?: (item: PortalNavItem, className: string, content: React.ReactNode) => React.ReactNode;
  children: React.ReactNode;
}

function renderNavList(
  navItems: PortalNavItem[],
  title: string,
  renderLink?: PortalShellProps['renderLink'],
  onNavigate?: () => void,
) {
  return (
    <nav aria-label={`${title} navigation`} className="mt-3 flex flex-col gap-1">
      {navItems.map((item) => {
        const linkClass = cn(
          'relative flex min-h-[44px] w-full items-center justify-between gap-2.5 whitespace-nowrap rounded-[11px] px-3 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
          item.active
            ? 'border-l-[3px] border-accent bg-accent-soft text-foreground'
            : 'text-muted hover:bg-white/75 hover:text-foreground',
        );
        const content = (
          <>
            <span className="flex items-center gap-2.5">
              {item.icon ? (
                <span
                  className={cn(
                    'h-4 w-4 shrink-0',
                    item.active ? 'text-accent' : 'text-muted',
                  )}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
              ) : null}
              <span>{item.label}</span>
            </span>
            {item.badge !== undefined ? (
              <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-sm">
                {item.badge}
              </span>
            ) : null}
          </>
        );

        const node = renderLink ? (
          renderLink(item, linkClass, content)
        ) : (
          <a
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={linkClass}
          >
            {content}
          </a>
        );

        if (onNavigate) {
          return (
            <div key={item.href} onClick={onNavigate}>
              {node}
            </div>
          );
        }

        return <React.Fragment key={item.href}>{node}</React.Fragment>;
      })}
    </nav>
  );
}

export function PortalShell({
  title,
  subtitle,
  badge,
  navItems,
  sidebarHeader,
  renderLink,
  children,
}: PortalShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const activeItem = navItems.find((item) => item.active);
  const activeHref = activeItem?.href ?? '';

  // Auto-close the mobile drawer when the active route changes.
  useEffect(() => {
    setDrawerOpen(false);
  }, [activeHref]);

  // Handle Escape key and focus restoration for the mobile drawer.
  useEffect(() => {
    if (drawerOpen) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();

      function handleKeyDown(event: KeyboardEvent) {
        if (event.key === 'Escape') {
          event.preventDefault();
          setDrawerOpen(false);
        }
      }

      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
    return undefined;
  }, [drawerOpen]);

  return (
    <div className="flex flex-col gap-6 min-[860px]:flex-row min-[860px]:items-start">
      {/* Compact bar + drawer trigger below 860px */}
      <div className="min-[860px]:hidden">
        <div className="flex items-center justify-between gap-3 rounded-[18px] border border-white/90 bg-white/80 px-4 py-3 shadow-[inset_0_1px_0_#fff,0_16px_40px_rgba(31,45,75,0.08)] backdrop-blur-md">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-sm font-bold text-foreground">{title}</p>
              {badge ? <StatusBadge label={badge.label} tone={badge.tone ?? 'info'} /> : null}
            </div>
            {activeItem ? (
              <p className="truncate text-xs font-medium text-muted">{activeItem.label}</p>
            ) : null}
          </div>
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={drawerOpen}
            aria-controls="portal-drawer-nav"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[14px] border border-white/90 bg-white/85 px-3.5 text-sm font-semibold text-foreground shadow-sm transition-colors duration-150 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            <span>Sections</span>
          </button>
        </div>

        {drawerOpen ? (
          <div className="fixed inset-0 z-40 flex min-[860px]:hidden">
            <div
              aria-hidden="true"
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px]"
            />
            <div
              id="portal-drawer-nav"
              role="dialog"
              aria-modal="true"
              aria-label={`${title} navigation drawer`}
              className="relative z-10 flex h-full w-[min(86vw,300px)] flex-col overflow-y-auto border-r border-white/90 bg-white/95 p-4 shadow-[0_24px_60px_rgba(31,45,75,0.18)] backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 pb-3">
                <div className="space-y-1.5">
                  {badge ? <StatusBadge label={badge.label} tone={badge.tone ?? 'info'} /> : null}
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">{title}</p>
                    {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
                  </div>
                </div>
                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label="Close portal navigation"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-slate-200/80 bg-white/80 text-foreground transition-colors duration-150 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {sidebarHeader ? (
                <div className="border-b border-slate-200/80 py-3">{sidebarHeader}</div>
              ) : null}

              {renderNavList(navItems, `${title} drawer`, renderLink, () => setDrawerOpen(false))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Desktop sticky sidebar at >= 860px */}
      <aside className="hidden w-[240px] shrink-0 min-[860px]:sticky min-[860px]:top-24 min-[860px]:block">
        <div className="rounded-[18px] border border-white/90 bg-white/80 p-4 shadow-[inset_0_1px_0_#fff,0_16px_40px_rgba(31,45,75,0.08)] backdrop-blur-md">
          <div className="space-y-2 border-b border-slate-200/80 pb-3">
            {badge ? <StatusBadge label={badge.label} tone={badge.tone ?? 'info'} /> : null}
            <div>
              <p className="font-display text-sm font-bold text-foreground">{title}</p>
              {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
            </div>
          </div>

          {sidebarHeader ? (
            <div className="border-b border-slate-200/80 py-3">{sidebarHeader}</div>
          ) : null}

          {renderNavList(navItems, title, renderLink)}
        </div>
      </aside>

      <div className="min-w-0 flex-1 space-y-6">{children}</div>
    </div>
  );
}

export interface PageHeaderProps {
  badge?: { label: string; tone?: StatusBadgeProps['tone'] };
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ badge, title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1.5">
        {badge ? <StatusBadge label={badge.label} tone={badge.tone ?? 'info'} /> : null}
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-[68ch] text-sm text-muted sm:text-base">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export interface MetricCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}

const METRIC_ACCENTS = {
  default: 'border-white/90 bg-white/80',
  success: 'border-emerald-300/70 bg-emerald-50/75',
  warning: 'border-amber-300/70 bg-amber-50/75',
  danger: 'border-rose-300/70 bg-rose-50/75',
  info: 'border-accent/20 bg-accent-soft/75',
} as const;

export function MetricCard({ label, value, hint, icon, tone = 'default' }: MetricCardProps) {
  return (
    <div
      className={cn(
        'rounded-[18px] border p-4 shadow-[inset_0_1px_0_#fff,0_12px_30px_rgba(31,45,75,0.06)] backdrop-blur-md',
        METRIC_ACCENTS[tone],
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        {icon ? (
          <span className="h-4 w-4 text-muted" aria-hidden="true">
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold tracking-tight text-foreground">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[18px] border border-dashed border-slate-300/80 bg-white/75 px-6 py-10 text-center">
      {icon ? (
        <div
          className="mb-3 rounded-full border border-white/90 bg-white/90 p-3 text-muted shadow-sm"
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}
      <h3 className="font-display text-sm font-bold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
