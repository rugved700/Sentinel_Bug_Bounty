import type { Metadata } from 'next';
import { AmbientBlobs } from '../../../components/ambient-blobs';
import { InfoPageHero } from '../../../components/marketing/info-page-hero';
import {
  FinalActionSection,
  ResponseTargetsCard,
  RewardsLadderCard,
  TeamRolesSection,
} from '../../../components/marketing/landing-sections-bottom';
import { FourMomentsSection } from '../../../components/marketing/landing-sections-top';

export const metadata: Metadata = {
  title: 'For Organizations | Project Sentinel',
  description:
    'Verify asset ownership, lock immutable program rules, manage team roles, and prepare authorized vulnerability programs on Project Sentinel.',
};

const VERIFICATION_METHODS = [
  {
    title: 'DNS TXT record',
    targets: 'DOMAIN, WEB_APP, API',
    tint: 'tint-peri',
    detail:
      'Add a unique TXT record at _sentinel-verify.<domain>. The API verifies it before the asset can be marked verified.',
  },
  {
    title: 'HTTPS file check',
    targets: 'DOMAIN, WEB_APP, API',
    tint: 'tint-mint',
    detail:
      'Serve your token at /.well-known/sentinel-verification.txt over HTTPS. Probes block private/reserved IPs, pin the validated IP socket, time out at 5s, and cap reads at 4 KB.',
  },
  {
    title: 'Manual review',
    targets: 'MOBILE_APP, OTHER',
    tint: 'tint-butter',
    detail:
      'Submit written proof (10–500 characters) for Platform Operations review with MFA and a recorded reason.',
  },
] as const;

export default function ForOrganizationsPage() {
  return (
    <>
      <AmbientBlobs variant="public" />
      <div className="relative space-y-[72px] pb-8 md:space-y-[112px]">
        <InfoPageHero
          eyebrow="For organizations"
          title="Open a safe door for reports."
          description="Prove you own every asset before publishing scope, lock rules in immutable versions, and give your team clear least-privilege roles."
          ctaLabel="Start a program"
          ctaHref="/signup/organization"
        />

        <FourMomentsSection />

        <section
          aria-labelledby="asset-verification-heading"
          className="scroll-reveal space-y-8"
        >
          <div className="max-w-[700px] space-y-2.5">
            <h2
              id="asset-verification-heading"
              className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground"
            >
              Asset verification
            </h2>
            <p className="text-base leading-[1.65] text-muted">
              Unverified assets block program publication. Every target matches the rules enforced
              in the current API.
            </p>
          </div>

          <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))]">
            {VERIFICATION_METHODS.map((method) => (
              <div key={method.title} className={`glass ${method.tint} p-6 sm:p-7`}>
                <p className="font-mono text-xs font-semibold text-link">{method.targets}</p>
                <h3 className="mt-2 font-display text-[21px] font-extrabold tracking-[-0.02em] text-foreground">
                  {method.title}
                </h3>
                <p className="mt-2.5 text-sm leading-[1.65] text-muted">{method.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <TeamRolesSection />

        <section aria-labelledby="rewards-targets-heading" className="scroll-reveal space-y-8">
          <div className="space-y-2.5">
            <h2
              id="rewards-targets-heading"
              className="font-display text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em] text-foreground"
            >
              Rewards and response targets
            </h2>
            <p className="text-base text-muted">
              Sentinel records reward decisions and payment status only — no funds are held or paid
              through the platform.
            </p>
          </div>
          <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
            <RewardsLadderCard />
            <ResponseTargetsCard />
          </div>
        </section>

        <FinalActionSection
          title="Set up your organization workspace."
          description="Enroll MFA after signing in to create a workspace, verify assets, and snapshot immutable program versions."
          ctaLabel="Start a program"
          ctaHref="/signup/organization"
          stepsTitle="Organization setup in this demo"
          steps={[
            {
              code: '01',
              title: 'Enroll RFC 6238 TOTP MFA',
              detail: 'Step-up MFA protects owner_admin, program updates, and audit reads.',
            },
            {
              code: '02',
              title: 'Create workspace & verify DNS/HTTPS assets',
              detail: 'Prove ownership via DNS TXT, IP-pinned HTTPS file, or manual review.',
            },
            {
              code: '03',
              title: 'Save immutable v1 scope rules & run preflight',
              detail: 'Locked snapshots cannot be altered and unverified assets block publishing.',
            },
          ]}
        />
      </div>
    </>
  );
}
