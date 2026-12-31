import type { Metadata } from 'next';
import { AmbientBlobs } from '../../../components/ambient-blobs';
import { InfoPageHero } from '../../../components/marketing/info-page-hero';
import {
  FinalActionSection,
  TestingRulesCard,
} from '../../../components/marketing/landing-sections-bottom';
import {
  FlawTypesSection,
  GoodReportAndStatusesSection,
  ProgramTypesSection,
} from '../../../components/marketing/landing-sections-top';
import { ScopeCheckCard } from '../../../components/marketing/scope-check-card';

export const metadata: Metadata = {
  title: 'For Researchers | Project Sentinel',
  description:
    'Learn how authorized vulnerability research, scope checks, testing rules, and report statuses work on Project Sentinel.',
};

export default function ForResearchersPage() {
  return (
    <>
      <AmbientBlobs variant="public" />
      <div className="relative space-y-[72px] pb-8 md:space-y-[112px]">
        <InfoPageHero
          eyebrow="For researchers"
          title="Test with permission."
          description="Find out what is in scope before you begin, keep your private identity separated from your public handle, and follow clear rules on every program."
          ctaLabel="Join as a researcher"
          ctaHref="/signup/researcher"
        />

        <ProgramTypesSection />
        <FlawTypesSection />
        <GoodReportAndStatusesSection />

        <section
          aria-labelledby="researcher-tools-heading"
          className="scroll-reveal space-y-8"
        >
          <div className="space-y-2.5">
            <h2
              id="researcher-tools-heading"
              className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground"
            >
              Scope check and testing rules
            </h2>
            <p className="text-base text-muted">
              Only test assets explicitly listed in a published program’s scope after accepting its
              active rules version.
            </p>
          </div>
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
            <ScopeCheckCard />
            <TestingRulesCard />
          </div>
        </section>

        <FinalActionSection
          title="Create your researcher account."
          description="Keep your public handle separate from private details in the pre-production demo."
          ctaLabel="Join as a researcher"
          ctaHref="/signup/researcher"
          stepsTitle="Researcher setup in this demo"
          steps={[
            {
              code: '01',
              title: 'Verify demo email token',
              detail: 'Register with a synthetic email and verify it with the single-use token.',
            },
            {
              code: '02',
              title: 'Claim @handle & preview public JSON',
              detail: 'Inspect the exact allowlisted response returned on unauthenticated lookup.',
            },
            {
              code: '03',
              title: 'Save allowlist-separated private details',
              detail: 'Legal name, country, and payout contact stay excluded from public views.',
            },
          ]}
        />
      </div>
    </>
  );
}
