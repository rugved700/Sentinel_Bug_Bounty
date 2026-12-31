import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../lib/cn';

export interface AlertBannerProps {
  tone?: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const ALERT_STYLES = {
  success: {
    container: 'border-emerald-300/80 bg-emerald-50/85 text-emerald-950',
    Icon: CheckCircle2,
    iconColor: 'text-emerald-800',
  },
  error: {
    container: 'border-rose-300/80 bg-rose-50/85 text-rose-950',
    Icon: AlertCircle,
    iconColor: 'text-rose-800',
  },
  warning: {
    container: 'border-amber-300/80 bg-amber-50/85 text-warn-text',
    Icon: AlertTriangle,
    iconColor: 'text-warn-text',
  },
  info: {
    container: 'border-accent/25 bg-accent-soft/85 text-foreground',
    Icon: Info,
    iconColor: 'text-accent',
  },
} as const;

export function AlertBanner({ tone = 'info', title, children, className }: AlertBannerProps) {
  const { container, Icon, iconColor } = ALERT_STYLES[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-3 rounded-[16px] border px-4 py-3 text-sm shadow-sm backdrop-blur-sm',
        container,
        className,
      )}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}
