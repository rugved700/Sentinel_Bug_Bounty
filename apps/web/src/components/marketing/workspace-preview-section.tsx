'use client';

import { useState } from 'react';
import { Tabs, type TabItem } from '@sentinel/ui';

type WorkspaceRole = 'company' | 'researcher';

interface WorkspaceView {
  title: string;
  rows: Array<{ label: string; status: string }>;
  sideTitle: string;
  sideText: string;
}

const TAB_ITEMS: TabItem[] = [
  { id: 'company', label: 'Company' },
  { id: 'researcher', label: 'Researcher' },
];

const VIEWS: Record<WorkspaceRole, WorkspaceView> = {
  company: {
    title: 'Triage inbox',
    rows: [
      { label: 'Password reset can take over accounts', status: 'Critical · New' },
      { label: 'Invoice opens by changing its ID', status: 'High · Accepted' },
      { label: 'Login has no attempt limit', status: 'Medium · Waiting' },
      { label: 'Server version shown in errors', status: 'Low · Resolved' },
    ],
    sideTitle: 'Notes only your team sees',
    sideText:
      'Discuss severity and fixes internally. These notes are marked clearly and never shown to the researcher.',
  },
  researcher: {
    title: 'My reports',
    rows: [
      { label: 'Invoice opens by changing its ID', status: 'Accepted' },
      { label: 'Login has no attempt limit', status: 'Needs your reply' },
      { label: 'Script runs in product reviews', status: 'In triage' },
      { label: 'Server version shown in errors', status: 'Resolved' },
    ],
    sideTitle: 'Always know what is next',
    sideText:
      'Each report shows its status, the team’s replies and the rules version you accepted.',
  },
};

export function WorkspacePreviewSection() {
  const [role, setRole] = useState<WorkspaceRole>('company');
  const view = VIEWS[role];

  return (
    <section
      id="workspace"
      aria-labelledby="workspace-heading"
      className="scroll-reveal scroll-mt-24"
    >
      <Tabs
        items={TAB_ITEMS}
        activeId={role}
        onChange={(id) => {
          if (id === 'company' || id === 'researcher') {
            setRole(id);
          }
        }}
        ariaLabel="Workspace view by role"
        className="space-y-6"
        header={
          <div className="space-y-2">
            <h2
              id="workspace-heading"
              tabIndex={-1}
              className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground focus:outline-none"
            >
              A workspace for each side
            </h2>
            <p className="text-sm text-muted">
              Sample data. Planned: triage inbox, internal notes, and researcher report list.
            </p>
          </div>
        }
      >
        <div className="glass flex flex-wrap overflow-hidden">
          <div className="min-w-0 flex-[1_1_420px] p-6 sm:p-7">
            <h3 className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-foreground">
              {view.title}
            </h3>
            <ul className="mt-3 divide-y divide-border/75">
              {view.rows.map((row) => (
                <li
                  key={row.label}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-4"
                >
                  <span className="font-medium text-foreground">{row.label}</span>
                  <span className="text-sm text-muted">{row.status}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0 flex-[1_1_280px] bg-canvas/70 p-6 sm:p-7">
            <h3 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-foreground">
              {view.sideTitle}
            </h3>
            <p className="mt-2.5 text-base leading-[1.65] text-muted">{view.sideText}</p>
          </div>
        </div>
      </Tabs>
    </section>
  );
}
