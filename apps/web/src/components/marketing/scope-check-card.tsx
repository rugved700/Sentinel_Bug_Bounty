'use client';

import { useState } from 'react';

interface ScopeAsset {
  host: string;
  inScope: boolean;
  label: string;
  detail: string;
}

const SAMPLE_ASSETS: ScopeAsset[] = [
  {
    host: 'app.northwind.example',
    inScope: true,
    label: 'In scope',
    detail: 'Web app. Eligible for rewards.',
  },
  {
    host: 'api.northwind.example',
    inScope: true,
    label: 'In scope',
    detail: 'API. Use your own test accounts.',
  },
  {
    host: 'blog.northwind.example',
    inScope: false,
    label: 'Out of scope',
    detail: 'Do not test this address.',
  },
  {
    host: 'payments.partner.example',
    inScope: false,
    label: 'Third party',
    detail: 'Owned by another company. Do not test.',
  },
];

export function ScopeCheckCard() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const current = SAMPLE_ASSETS[selectedIndex] ?? SAMPLE_ASSETS[0]!;

  return (
    <div className="glass tint-peri p-6 sm:p-7">
      <h3 className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-foreground">
        Scope check
      </h3>
      <p className="mt-1 text-xs text-muted">Static sample program · no network calls.</p>

      <div className="mt-4 flex flex-col gap-2">
        {SAMPLE_ASSETS.map((asset, index) => {
          const selected = index === selectedIndex;
          return (
            <button
              key={asset.host}
              type="button"
              aria-pressed={selected}
              onClick={() => setSelectedIndex(index)}
              className={`min-h-[48px] w-full rounded-[11px] px-4 py-2 text-left font-mono text-sm font-medium text-foreground transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                selected ? 'bg-white shadow-sm' : 'bg-white/45 hover:bg-white/75'
              }`}
            >
              {asset.host}
            </button>
          );
        })}
      </div>

      <div
        aria-live="polite"
        className="mt-4 rounded-[16px] p-4"
        style={{ backgroundColor: current.inScope ? '#d4eee0' : '#f8dcd2' }}
      >
        <p className="font-display text-[20px] font-extrabold text-foreground">
          <span aria-hidden="true">{current.inScope ? '✓' : '✕'}</span> {current.label}
        </p>
        <p className="mt-1 text-sm text-foreground">{current.detail}</p>
      </div>
    </div>
  );
}
