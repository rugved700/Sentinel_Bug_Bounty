import React from 'react';
import { cn } from '../lib/cn';

export interface StatusBadgeProps {
  label: string;
  tone?: 'neutral' | 'info' | 'warning' | 'success' | 'danger';
  className?: string;
}

const TONE_STYLES: Record<NonNullable<StatusBadgeProps['tone']>, { classes: string; symbol: string }> =
  {
    neutral: {
      classes: 'border-slate-300/80 bg-white/75 text-foreground',
      symbol: '●',
    },
    info: {
      classes: 'border-accent/25 bg-accent-soft/85 text-link',
      symbol: '■',
    },
    warning: {
      classes: 'border-amber-400/70 bg-amber-50/90 text-warn-text',
      symbol: '▲',
    },
    success: {
      classes: 'border-emerald-400/70 bg-emerald-50/90 text-emerald-950',
      symbol: '✓',
    },
    danger: {
      classes: 'border-rose-400/70 bg-rose-50/90 text-rose-950',
      symbol: '✕',
    },
  };

export function StatusBadge({ label, tone = 'neutral', className }: StatusBadgeProps) {
  const style = TONE_STYLES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight backdrop-blur-sm',
        style.classes,
        className,
      )}
    >
      <span aria-hidden="true" className="text-[10px] leading-none">
        {style.symbol}
      </span>
      <span>{label}</span>
    </span>
  );
}
