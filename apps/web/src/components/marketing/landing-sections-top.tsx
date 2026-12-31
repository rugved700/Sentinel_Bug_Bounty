import Link from 'next/link';
import { HashNavLink } from '../hash-nav-link';

const PROGRAM_TYPES = [
  {
    name: 'Disclosure program',
    description: 'A safe, official way to report problems.',
    who: 'Anyone',
    pay: 'No',
    tint: 'tint-teal',
  },
  {
    name: 'Public bounty',
    description: 'Open testing with rewards for valid findings.',
    who: 'Any registered researcher',
    pay: 'Yes',
    tint: 'tint-peri',
  },
  {
    name: 'Private program',
    description: 'A smaller, chosen group tests sensitive systems.',
    who: 'By invitation',
    pay: 'Set by program',
    tint: 'tint-lavender',
  },
] as const;

const FLAW_TYPES = [
  { code: 'ID', name: 'Broken access control', description: 'Seeing or changing another person’s data.', tint: 'tint-peri' },
  { code: 'SQL', name: 'Injection', description: 'Input that makes a database or server run commands.', tint: 'tint-teal' },
  { code: 'JS', name: 'Cross-site scripting', description: 'A script that runs in other users’ browsers.', tint: 'tint-blue' },
  { code: 'PW', name: 'Weak sign-in', description: 'Ways to take over an account or skip a check.', tint: 'tint-lavender' },
  { code: 'KEY', name: 'Exposed secrets', description: 'Keys, passwords or private files left open.', tint: 'tint-peri' },
  { code: 'CFG', name: 'Unsafe setup', description: 'Default settings or debug pages reachable online.', tint: 'tint-teal' },
] as const;

const FOUR_MOMENTS = [
  {
    num: '1',
    title: 'Set the scope',
    description: 'The company proves ownership and says what may be tested.',
  },
  {
    num: '2',
    title: 'Send the report',
    description: 'The researcher adds steps and evidence.',
  },
  {
    num: '3',
    title: 'Review it',
    description: 'The team confirms it and rates how serious it is.',
  },
  {
    num: '4',
    title: 'Close the loop',
    description: 'The fix and any reward are recorded.',
  },
] as const;

const GOOD_REPORT_PARTS = [
  { title: 'Clear title', detail: 'What is wrong, in one line.' },
  { title: 'Affected asset', detail: 'The exact address or app, inside the scope.' },
  { title: 'Impact', detail: 'What an attacker could actually do.' },
  { title: 'Steps to reproduce', detail: 'Numbered, so the team can repeat them.' },
  { title: 'Evidence', detail: 'Screenshots or requests, without other people’s data.' },
] as const;

const REPORT_STATUSES = [
  { label: 'Submitted', detail: 'Received, not yet reviewed.', color: '#a9c2ec' },
  { label: 'In triage', detail: 'Being checked. In triage does not mean accepted.', color: '#c9bbe8' },
  { label: 'Needs information', detail: 'The team has a question for you.', color: '#f0d27a' },
  { label: 'Accepted', detail: 'Confirmed as a valid issue in scope.', color: '#7fc3a8' },
  { label: 'Resolved', detail: 'Fixed by the team.', color: '#5ea98c' },
  { label: 'Duplicate', detail: 'Someone reported it earlier.', color: '#f5b98f' },
  { label: 'Rejected', detail: 'Reviewed and declined with a reason.', color: '#d7a1a8' },
  { label: 'Informative', detail: 'Useful context, but not an eligible bug.', color: '#c2c9d6' },
  { label: 'Out of scope', detail: 'Outside the program’s published rules or assets.', color: '#b8c4d4' },
  { label: 'Spam', detail: 'Not a genuine security report; can be appealed.', color: '#e2a3a3' },
  { label: 'Withdrawn', detail: 'Closed by the reporter; history is kept.', color: '#cfd5df' },
  { label: 'Disputed', detail: 'You asked for a second review, within 14 days.', color: '#e9a3b8' },
] as const;

const SAMPLE_PROGRAMS = [
  {
    letter: 'N',
    tint: 'tint-peri',
    name: 'Northwind',
    kind: 'Public program',
    scope: 'Web app, API',
    reward: '$100 – 3,000',
  },
  {
    letter: 'H',
    tint: 'tint-teal',
    name: 'Harbor Health',
    kind: 'Disclosure only',
    scope: 'Patient portal',
    reward: 'No cash reward',
  },
  {
    letter: 'K',
    tint: 'tint-lavender',
    name: 'Kestrel Cloud',
    kind: 'Public program',
    scope: 'Billing web app',
    reward: '$250 – 2,000',
  },
] as const;

export function HeroSection() {
  return (
    <section className="grid items-center gap-12 pt-8 sm:pt-14 lg:gap-14 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
      <div className="hero-rise">
        <p className="text-[15px] font-semibold text-link">
          Bug bounty for software teams and researchers
        </p>
        <h1 className="my-5 font-display text-[clamp(42px,5.6vw,68px)] font-extrabold leading-[1.08] tracking-[-0.03em] text-foreground">
          Hear about the flaw before it hurts.
        </h1>
        <p className="max-w-[480px] text-[18px] leading-[1.65] text-muted sm:text-[19px]">
          Invite researchers to test what you choose, under rules you set. Every report arrives
          privately, in one place.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
          <Link
            href="/signup"
            className="inline-flex min-h-[52px] items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-accent-hover max-[760px]:w-full motion-reduce:transform-none"
          >
            Create demo account
          </Link>
          <HashNavLink
            href="/#programs"
            className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-link transition-colors duration-150 hover:text-link-hover hover:underline"
          >
            Browse sample programs →
          </HashNavLink>
        </div>
        <p className="mt-5 text-[13px] text-muted">
          Demo with sample data. Not open for real reports.
        </p>
      </div>

      <div className="hero-rise-panel">
        <div className="glass scan-sweep p-6 sm:p-[26px]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
            <span>Report SEN-042 · Sample</span>
            <strong className="text-warn-text">High severity</strong>
          </div>
          <h2 className="my-4 font-display text-[22px] font-extrabold leading-[1.18] tracking-[-0.03em] text-foreground sm:text-[25px]">
            Invoice of another user opens by changing its ID
          </h2>
          <div className="grid grid-cols-4 gap-1.5 text-[12px] sm:text-[13px]">
            <span className="text-foreground">
              <span aria-hidden="true" className="mb-2 block h-1 rounded-full bg-brand-gradient" />
              Submitted
            </span>
            <span className="text-foreground">
              <span aria-hidden="true" className="mb-2 block h-1 rounded-full bg-brand-gradient" />
              Triage
            </span>
            <span className="font-semibold text-foreground">
              <span aria-hidden="true" className="mb-2 block h-1 rounded-full bg-brand-gradient" />
              Accepted
            </span>
            <span className="text-muted">
              <span aria-hidden="true" className="mb-2 block h-1 rounded-full bg-border/80" />
              Resolved
            </span>
          </div>
          <div className="mt-5 rounded-[14px] border border-border/75 bg-white p-4 font-mono text-[13px] leading-[1.8] text-foreground">
            GET /invoices/1042 → 200
            <br />
            <span className="text-warn-text">expected 403: belongs to another account</span>
          </div>
          <p className="mt-3 text-[12px] text-muted">
            Planned: report submission and triage inbox.
          </p>
        </div>

        <div className="glass float-soft relative -mt-2 ml-6 mr-0 !rounded-[18px] px-5 py-4 sm:-mr-1 sm:ml-12">
          <p className="text-sm font-bold text-foreground">Security team</p>
          <p className="mt-0.5 text-sm text-muted">
            Reproduced on our side. Thank you, a fix is being prepared.
          </p>
        </div>
      </div>
    </section>
  );
}

export function ProgramTypesSection() {
  return (
    <section aria-labelledby="program-types-heading" className="scroll-reveal space-y-10">
      <div className="max-w-[720px] space-y-3.5">
        <h2
          id="program-types-heading"
          className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground"
        >
          New to bug bounties?
        </h2>
        <p className="text-[17px] leading-[1.65] text-muted sm:text-[18px]">
          A company publishes what may be tested and under which rules. Researchers look for
          security flaws and report them privately. The company checks each report, fixes the
          problem and may pay a reward. You can run a program in three ways.
        </p>
      </div>

      <div className="grid items-end gap-6 text-center [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
        {PROGRAM_TYPES.map((type) => (
          <div
            key={type.name}
            className={`glass shape-arch ${type.tint} px-7 pb-8 pt-[72px]`}
          >
            <h3 className="font-display text-[23px] font-extrabold tracking-[-0.03em] text-foreground">
              {type.name}
            </h3>
            <p className="mt-3 text-base leading-[1.65] text-muted">{type.description}</p>
            <p className="mt-4 text-sm leading-relaxed text-foreground">
              <strong>Who can join:</strong> {type.who}
              <br />
              <strong>Cash reward:</strong> {type.pay}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FlawTypesSection() {
  return (
    <div className="shape-band tint-pale px-6 py-20 sm:px-10 sm:py-24">
      <section aria-labelledby="flaw-types-heading" className="space-y-9">
        <div className="space-y-3">
          <h2
            id="flaw-types-heading"
            className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground"
          >
            What researchers report
          </h2>
          <p className="text-base leading-[1.65] text-muted">
            Common kinds of flaw. Each program decides which ones count.
          </p>
        </div>

        <div className="grid gap-x-10 gap-y-7 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
          {FLAW_TYPES.map((flaw) => (
            <div key={flaw.code} className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className={`shape-hex ${flaw.tint} flex h-[50px] w-[56px] shrink-0 items-center justify-center font-mono text-[14px] font-semibold text-foreground`}
              >
                {flaw.code}
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-foreground">
                  {flaw.name}
                </h3>
                <p className="mt-1 text-[15px] leading-[1.55] text-muted">{flaw.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function FourMomentsSection() {
  return (
    <section
      id="how"
      aria-labelledby="four-moments-heading"
      className="scroll-reveal scroll-mt-24 space-y-10"
    >
      <div className="space-y-2.5">
        <h2
          id="four-moments-heading"
          tabIndex={-1}
          className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground focus:outline-none"
        >
          One report, four moments
        </h2>
        <p className="text-sm text-muted">
          Planned: report sending, triage review, and reward tracking (scope &amp; asset
          verification are active today).
        </p>
      </div>

      <ol className="grid gap-7 [grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr))]">
        {FOUR_MOMENTS.map((step) => (
          <li key={step.num}>
            <div className="flex items-center gap-3">
              <span className="shape-hex flex h-[58px] w-[64px] shrink-0 items-center justify-center bg-brand-gradient p-[2.5px]">
                <span className="shape-hex flex h-full w-full items-center justify-center bg-white font-display text-[18px] font-extrabold text-foreground">
                  {step.num}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="h-[2px] flex-1 rounded-full bg-brand-gradient opacity-45"
              />
            </div>
            <h3 className="mt-5 font-display text-[20px] font-extrabold tracking-[-0.02em] text-foreground">
              {step.title}
            </h3>
            <p className="mt-2 text-base leading-[1.6] text-muted">{step.description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function GoodReportCard() {
  return (
    <div className="glass shape-cut px-6 py-8 sm:px-9 sm:py-10">
      <h2 className="pr-12 font-display text-[28px] font-extrabold leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[30px]">
        What a good report contains
      </h2>
      <ul className="mt-4 divide-y divide-dashed divide-border/80">
        {GOOD_REPORT_PARTS.map((part) => (
          <li key={part.title} className="py-3.5">
            <strong className="text-[15px] text-foreground">{part.title}</strong>
            <p className="mt-0.5 text-sm leading-relaxed text-muted">{part.detail}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-foreground">
        Used AI to help? Check the finding yourself before you send it.
      </p>
      <p className="mt-2 text-[13px] text-muted">
        Planned: report submission and private file scanning.
      </p>
    </div>
  );
}

export function StatusTimeline() {
  return (
    <div>
      <h2 className="font-display text-[28px] font-extrabold leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[30px]">
        What each status means
      </h2>
      <p className="mt-2 text-[13px] text-muted">
        Planned: live report status tracking across all 12 server-checked states.
      </p>
      <ol className="mt-5 border-l-2 border-border">
        {REPORT_STATUSES.map((state) => (
          <li key={state.label} className="relative py-2.5 pl-7">
            <span
              aria-hidden="true"
              className="shape-diamond absolute -left-[8px] top-[14px] border-2 border-white"
              style={{ backgroundColor: state.color }}
            />
            <strong className="text-[15px] text-foreground">{state.label}</strong>
            <p className="text-sm leading-relaxed text-muted">{state.detail}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function GoodReportAndStatusesSection() {
  return (
    <section
      aria-label="Report quality and statuses"
      className="scroll-reveal grid items-start gap-12 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]"
    >
      <GoodReportCard />
      <StatusTimeline />
    </section>
  );
}

export function SampleProgramsSection() {
  return (
    <section
      id="programs"
      aria-labelledby="sample-programs-heading"
      className="scroll-reveal scroll-mt-24 space-y-7"
    >
      <div className="space-y-2.5">
        <h2
          id="sample-programs-heading"
          tabIndex={-1}
          className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground focus:outline-none"
        >
          Know the scope before you start
        </h2>
        <p className="text-base text-muted">
          Fictional programs, shown as examples. Planned: public program directory.
        </p>
      </div>

      <div className="glass p-2">
        <div className="space-y-2">
          {SAMPLE_PROGRAMS.map((program) => (
            <HashNavLink
              key={program.name}
              href="/#inside"
              className={`shape-ticket lift-hover ${program.tint} flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[18px] px-6 py-5 text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent sm:px-7`}
            >
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-white bg-white/95 font-display text-[19px] font-extrabold text-foreground shadow-sm"
              >
                {program.letter}
              </span>
              <span className="min-w-[160px] flex-1">
                <strong className="block font-display text-[19px] font-extrabold text-foreground">
                  {program.name}
                </strong>
                <span className="text-sm text-muted">{program.kind}</span>
              </span>
              <span className="min-w-[150px] flex-1 text-sm text-muted">{program.scope}</span>
              <strong className="w-[150px] shrink-0 text-sm text-foreground">
                {program.reward}
              </strong>
              <span className="text-sm font-semibold text-link">View →</span>
            </HashNavLink>
          ))}
        </div>
      </div>

      <p className="text-[13px] text-muted">
        Sample amounts, set by each company. Private programs are never listed publicly.
      </p>
    </section>
  );
}
