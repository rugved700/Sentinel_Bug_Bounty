import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '@sentinel/ui';
import { AmbientBlobs } from './ambient-blobs';

export interface AuthLayoutProps {
  title: string;
  description: string;
  badge?: string;
  panelTitle?: string;
  panelDescription?: string;
  panelPoints?: string[];
  cardWidth?: 'default' | 'wide';
  children: React.ReactNode;
}

const DEFAULT_POINTS = [
  'Server-side HttpOnly sessions with CSRF protection',
  'RFC 6238 TOTP MFA for privileged roles',
  'Strict tenant isolation enforced on every API call',
  'Append-only audit trail for sensitive actions',
];

export function AuthLayout({
  title,
  description,
  badge = 'Pre-production demo',
  panelTitle = 'Authorized security research, managed clearly.',
  panelDescription = 'Project Sentinel manages bug bounty and vulnerability disclosure programs. It is not an automated scanner or exploit marketplace.',
  panelPoints = DEFAULT_POINTS,
  cardWidth = 'default',
  children,
}: AuthLayoutProps) {
  return (
    <>
      <AmbientBlobs variant="auth" />
      <div className="relative mx-auto max-w-[1040px] py-6 lg:py-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <aside className="hidden space-y-6 lg:col-span-6 lg:block">
            <div className="inline-flex items-center gap-2 font-display text-lg font-extrabold tracking-[-0.03em] text-foreground">
              <span aria-hidden="true" className="text-accent">
                ◈
              </span>
              <span>Sentinel</span>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-3xl font-extrabold leading-[1.12] tracking-[-0.03em] text-foreground xl:text-[36px]">
                {panelTitle}
              </h2>
              <p className="max-w-[46ch] text-base leading-relaxed text-muted">
                {panelDescription}
              </p>
            </div>

            <ul className="space-y-3 pt-1 text-[15px] text-foreground">
              {panelPoints.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <p className="pt-2 text-xs text-muted">
              Demo with sample data. Not open for real vulnerability reports.
            </p>
          </aside>

          <section
            className={`glass mx-auto w-full p-6 sm:p-8 lg:col-span-6 lg:mx-0 lg:justify-self-end ${
              cardWidth === 'wide' ? 'max-w-[540px]' : 'max-w-[460px]'
            }`}
          >
            <div className="mb-6 space-y-2.5">
              <StatusBadge label={badge} tone="warning" />
              <h1 className="font-display text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-[32px]">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-muted">{description}</p>
            </div>
            {children}
          </section>
        </div>
      </div>
    </>
  );
}
