'use client';

import React, { useId, useRef } from 'react';
import { cn } from '../lib/cn';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  header?: React.ReactNode;
  className?: string;
  listClassName?: string;
  children: React.ReactNode;
}

export function Tabs({
  items,
  activeId,
  onChange,
  ariaLabel,
  header,
  className,
  listClassName,
  children,
}: TabsProps) {
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const currentIndex = items.findIndex((item) => item.id === activeId);
    if (currentIndex === -1 || items.length === 0) return;

    let nextIndex = -1;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % items.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    }

    if (nextIndex >= 0) {
      event.preventDefault();
      const target = items[nextIndex];
      if (target) {
        onChange(target.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  }

  const tabList = (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn(
        'inline-flex max-w-full flex-nowrap gap-1 overflow-x-auto rounded-[16px] border border-white/85 bg-white/50 p-[5px] shadow-[inset_0_1px_0_#fff,0_10px_28px_rgba(31,45,75,0.07)] backdrop-blur-md',
        listClassName,
      )}
    >
      {items.map((item, idx) => {
        const selected = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`${baseId}-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex min-h-[44px] flex-none items-center gap-2 whitespace-nowrap rounded-[11px] px-5 text-[15px] font-semibold transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              selected
                ? 'bg-white text-foreground shadow-sm'
                : 'text-muted hover:bg-white/40 hover:text-foreground',
            )}
          >
            {item.icon ? (
              <span className={cn('h-4 w-4 shrink-0', selected ? 'text-accent' : '')} aria-hidden="true">
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
            {item.badge !== undefined ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-foreground">
                {item.badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={cn('space-y-4', className)}>
      {header ? (
        <div className="flex flex-wrap items-end justify-between gap-5">
          {header}
          {tabList}
        </div>
      ) : (
        tabList
      )}

      <div
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${activeId}`}
        tabIndex={0}
        className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {children}
      </div>
    </div>
  );
}
