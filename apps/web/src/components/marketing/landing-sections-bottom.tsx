import Link from 'next/link';
import { ScopeCheckCard } from './scope-check-card';

const REWARD_LEVELS = [
  {
    name: 'Critical',
    example: 'Account takeover',
    range: '$1,500 – 3,000',
    borderAccent: 'border-l-4 border-l-rose-600',
    pill: 'border-rose-300 bg-rose-50 text-rose-900',
    indent: 'sm:ml-0',
  },
  {
    name: 'High',
    example: 'Reading others’ data',
    range: '$700 – 1,500',
    borderAccent: 'border-l-4 border-l-orange-500',
    pill: 'border-orange-300 bg-orange-50 text-orange-950',
    indent: 'sm:ml-[10px]',
  },
  {
    name: 'Medium',
    example: 'Missing login limits',
    range: '$250 – 700',
    borderAccent: 'border-l-4 border-l-amber-500',
    pill: 'border-amber-300 bg-amber-50 text-amber-950',
    indent: 'sm:ml-[20px]',
  },
  {
    name: 'Low',
    example: 'Minor information leak',
    range: '$100 – 250',
    borderAccent: 'border-l-4 border-l-emerald-600',
    pill: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    indent: 'sm:ml-[30px]',
  },
] as const;

const RESPONSE_TARGETS = [
  { days: '3', label: 'days to first reply' },
  { days: '10', label: 'days to triage decision' },
  { days: '10', label: 'days to reward decision after acceptance' },
] as const;

const TEAM_ROLES = [
  {
    title: 'Owner or admin',
    description: 'Manages the company, members and programs. MFA required.',
    tint: 'tint-peri',
  },
  {
    title: 'Program manager',
    description: 'Runs scope, rules and reports.',
    tint: 'tint-teal',
  },
  {
    title: 'Triage analyst',
    description: 'Checks reports and talks to researchers. Planned.',
    tint: 'tint-blue',
  },
  {
    title: 'Reward approver',
    description: 'Approves rewards and tracks payment. MFA required. Planned.',
    tint: 'tint-lavender',
  },
] as const;

const FAQ_ITEMS = [
  {
    question: 'Can I test any website?',
    answer: 'No. Only assets listed in a published program, under its rules.',
  },
  {
    question: 'Does Sentinel scan systems?',
    answer: 'No. People do the research.',
  },
  {
    question: 'Does Sentinel hold reward money?',
    answer: 'No. It records the decision and payment status.',
  },
  {
    question: 'What if two people report the same flaw?',
    answer: 'The team reviews and links the duplicate.',
  },
] as const;

export function RewardsLadderCard() {
  return (
    <div className="glass p-6 sm:p-7">
      <h3 className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-foreground">
        Rewards by severity
      </h3>
      <p className="mb-4 mt-1 text-sm text-muted">
        Sample amounts, set by each company. Planned: reward tracking.
      </p>
      <div className="space-y-2">
        {REWARD_LEVELS.map((level) => (
          <div
            key={level.name}
            className={`lift-hover ${level.borderAccent} ${level.indent} flex items-center justify-between gap-3 rounded-[14px] border border-border/75 bg-white px-4 py-4 shadow-sm`}
          >
            <span className="min-w-0">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${level.pill}`}
              >
                {level.name}
              </span>
              <span className="mt-1 block text-[13px] text-muted">{level.example}</span>
            </span>
            <strong className="shrink-0 whitespace-nowrap font-display text-[17px] font-extrabold text-foreground">
              {level.range}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ResponseTargetsCard() {
  return (
    <div className="glass tint-teal p-6 sm:p-7">
      <h3 className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-foreground">
        Response targets
      </h3>
      <div className="mt-3 space-y-2.5">
        {RESPONSE_TARGETS.map((target) => (
          <div key={target.label} className="flex items-center gap-4 py-1.5">
            <span className="shape-ring flex shrink-0 items-center justify-center font-display text-[28px] font-extrabold text-foreground">
              {target.days}
            </span>
            <span className="text-[15px] leading-snug text-foreground">{target.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-muted">
        Targets in business days, not guarantees. Planned: automated response timers.
      </p>
    </div>
  );
}

export function TestingRulesCard() {
  return (
    <div className="glass tint-blue shape-cut p-6 sm:p-7">
      <h3 className="pr-12 font-display text-[22px] font-extrabold tracking-[-0.02em] text-foreground">
        Testing rules
      </h3>
      <strong className="mt-4 block text-[15px] text-foreground">Do</strong>
      <p className="mt-1 text-base leading-[1.65] text-muted">
        Use your own test accounts. Stop as soon as you have proof. Report privately.
      </p>
      <strong className="mt-4 block text-[15px] text-foreground">Don’t</strong>
      <p className="mt-1 text-base leading-[1.65] text-muted">
        Read or keep other people’s data. Disrupt the service. Trick staff or customers.
      </p>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Each program publishes its own legal safe harbor terms. Read them before testing.
      </p>
    </div>
  );
}

export function ResearcherNeedsSection() {
  return (
    <section
      id="inside"
      aria-labelledby="inside-heading"
      className="scroll-reveal scroll-mt-24 space-y-8"
    >
      <div className="space-y-3">
        <h2
          id="inside-heading"
          tabIndex={-1}
          className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground focus:outline-none"
        >
          Everything a researcher needs, on one page
        </h2>
        <p className="text-base text-muted">
          Try the sample program: pick an address to see whether it may be tested.
        </p>
      </div>

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
        <ScopeCheckCard />
        <RewardsLadderCard />
        <ResponseTargetsCard />
        <TestingRulesCard />
      </div>
    </section>
  );
}

export function PrivateStaysPrivateSection() {
  return (
    <section
      id="privacy"
      aria-labelledby="privacy-heading"
      className="scroll-reveal scroll-mt-24 grid items-center gap-12 [grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr))]"
    >
      <div className="space-y-4">
        <h2
          id="privacy-heading"
          tabIndex={-1}
          className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground focus:outline-none"
        >
          Private stays private
        </h2>
        <p className="text-[18px] leading-[1.65] text-muted">
          A report is visible to the person who sent it and the team it was sent to. Other
          companies and researchers never see it.
        </p>
        <p className="text-base leading-[1.65] text-muted">
          Platform staff need a recorded reason to look.
        </p>
      </div>

      <div className="flex flex-col items-center">
        <div className="glass px-7 py-4 text-center">
          <strong className="text-[15px] text-foreground">Researcher</strong>
        </div>
        <span aria-hidden="true" className="h-[34px] w-[2px] bg-accent/35" />
        <div className="glass tint-lavender border-2 border-white px-9 py-7 text-center">
          <h3 className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-foreground">
            Private report
          </h3>
          <p className="mt-1.5 text-sm text-muted">Planned: files are scanned before download.</p>
        </div>
        <span aria-hidden="true" className="h-[34px] w-[2px] bg-accent/35" />
        <div className="glass px-7 py-4 text-center">
          <strong className="text-[15px] text-foreground">That program’s team</strong>
        </div>
      </div>
    </section>
  );
}

export function TeamRolesSection() {
  return (
    <section
      id="team-roles"
      aria-labelledby="team-roles-heading"
      className="scroll-reveal scroll-mt-24 space-y-9 text-center"
    >
      <h2
        id="team-roles-heading"
        tabIndex={-1}
        className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground focus:outline-none"
      >
        Who does what in a company team
      </h2>
      <div className="flex flex-wrap justify-center gap-4 sm:gap-5">
        {TEAM_ROLES.map((role) => (
          <div
            key={role.title}
            className={`glass ${role.tint} flex h-[250px] w-[250px] flex-col justify-center !rounded-full px-6 text-center`}
          >
            <h3 className="font-display text-[19px] font-extrabold tracking-[-0.02em] text-foreground">
              {role.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{role.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LandingFaqSection() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="scroll-reveal scroll-mt-24 mx-auto max-w-[760px]"
    >
      <h2
        id="faq-heading"
        tabIndex={-1}
        className="mb-6 font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground focus:outline-none"
      >
        Questions
      </h2>
      <div className="glass divide-y divide-border/75 px-6 py-1">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group">
            <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <span
                aria-hidden="true"
                className="text-lg font-normal text-muted transition-transform duration-150 group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <p className="pb-5 text-base leading-[1.65] text-muted">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export interface FinalActionStep {
  code: string;
  title: string;
  detail: string;
}

export interface FinalActionSectionProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  stepsTitle?: string;
  steps?: readonly FinalActionStep[];
}

export function FinalActionSection({
  eyebrow = '◈ Pre-production demo · Synthetic data only',
  title = 'Start with one program.',
  description = 'Verify domain ownership with DNS TXT or HTTPS file proof, lock an immutable v1 scope snapshot, or set up a researcher handle separated from private identity fields.',
  ctaLabel = 'Create demo account',
  ctaHref = '/signup',
  stepsTitle = 'Live in this demo',
  steps,
}: FinalActionSectionProps) {
  return (
    <section
      id="start"
      aria-labelledby="start-heading"
      className="scroll-reveal scroll-mt-24"
    >
      <div className="rounded-[26px] bg-brand-gradient p-[3px] shadow-glass sm:p-[5px]">
        <div className="rounded-[21px] bg-white p-6 sm:p-9 lg:p-11">
          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-4 text-left lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-canvas px-3.5 py-1 font-mono text-xs font-semibold text-link">
                {eyebrow}
              </span>
              <h2
                id="start-heading"
                tabIndex={-1}
                className="font-display text-[clamp(28px,4vw,40px)] font-extrabold leading-[1.1] tracking-[-0.03em] text-foreground focus:outline-none"
              >
                {title}
              </h2>
              <p className="max-w-[54ch] text-base leading-[1.65] text-muted">{description}</p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
                <Link
                  href={ctaHref}
                  className="inline-flex min-h-[52px] items-center justify-center rounded-[14px] bg-accent px-[26px] text-[15px] font-semibold text-white shadow-sm transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-accent-hover max-[760px]:w-full motion-reduce:transform-none"
                >
                  {ctaLabel}
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-link transition-colors duration-150 hover:text-link-hover hover:underline"
                >
                  Already verified? Sign in →
                </Link>
              </div>
              <p className="border-t border-border/75 pt-3.5 font-mono text-xs text-muted">
                No automated scanner · No exploit marketplace · No fund custody
              </p>
            </div>

            <div className="lg:col-span-5">
              {steps && steps.length > 0 ? (
                <div className="rounded-[18px] border border-border/75 bg-canvas/70 p-5">
                  <p className="font-mono text-xs font-semibold uppercase tracking-wide text-link">
                    {stepsTitle}
                  </p>
                  <ol className="mt-3.5 space-y-3.5">
                    {steps.map((step) => (
                      <li key={step.code} className="flex items-start gap-3">
                        <span className="mt-0.5 inline-flex shrink-0 rounded-[8px] bg-brand-gradient p-[1.5px]">
                          <span className="inline-flex h-6 min-w-[26px] items-center justify-center rounded-[6.5px] bg-white px-1.5 font-mono text-[11px] font-semibold text-foreground">
                            {step.code}
                          </span>
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground">{step.title}</p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted">{step.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <Link
                    href="/signup/organization"
                    className="lift-hover group block rounded-[18px] border border-border/80 bg-canvas/55 p-4 shadow-sm transition-colors duration-150 hover:border-accent/40 hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="tint-peri rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                        01 · COMPANY WORKSPACE
                      </span>
                      <span className="text-xs font-semibold text-link transition-transform duration-150 group-hover:translate-x-0.5">
                        Set up →
                      </span>
                    </div>
                    <p className="mt-2 font-display text-[17px] font-extrabold tracking-[-0.02em] text-foreground">
                      Verify assets &amp; lock v1 rules
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Enroll TOTP MFA, prove DNS/HTTPS ownership, assign team RBAC, and inspect
                      append-only audit logs.
                    </p>
                  </Link>

                  <Link
                    href="/signup/researcher"
                    className="lift-hover group block rounded-[18px] border border-border/80 bg-canvas/55 p-4 shadow-sm transition-colors duration-150 hover:border-accent/40 hover:bg-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="tint-teal rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                        02 · SECURITY RESEARCHER
                      </span>
                      <span className="text-xs font-semibold text-link transition-transform duration-150 group-hover:translate-x-0.5">
                        Join →
                      </span>
                    </div>
                    <p className="mt-2 font-display text-[17px] font-extrabold tracking-[-0.02em] text-foreground">
                      Separate public handle &amp; private vault
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Publish an allowlisted @handle card while keeping legal name, country, and
                      payout contact private.
                    </p>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
