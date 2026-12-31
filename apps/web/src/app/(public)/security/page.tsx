import type { Metadata } from 'next';
import { AmbientBlobs } from '../../../components/ambient-blobs';
import { InfoPageHero } from '../../../components/marketing/info-page-hero';
import {
  FinalActionSection,
  PrivateStaysPrivateSection,
} from '../../../components/marketing/landing-sections-bottom';

export const metadata: Metadata = {
  title: 'Security Practices | Project Sentinel',
  description:
    'Plain-language summary of the access control, verified assets, tenant isolation, MFA, and audit controls implemented in the Project Sentinel demo.',
};

const IMPLEMENTED_CONTROLS = [
  {
    title: 'Verified assets',
    tint: 'tint-peri',
    points: [
      'Programs cannot be published unless the organization and every in-scope asset are verified.',
      'DOMAIN, WEB_APP, and API targets support DNS TXT (_sentinel-verify.<domain>) and HTTPS file (/.well-known/sentinel-verification.txt) checks.',
      'HTTPS probes block private and reserved IPs, pin the resolved IP address on the socket to stop DNS rebinding, time out after 5 seconds, and cap responses at 4 KB.',
      'MOBILE_APP and OTHER targets go through manual review by Platform Operations.',
    ],
  },
  {
    title: 'Tenant isolation',
    tint: 'tint-teal',
    points: [
      'OrgRoleGuard enforces deny-by-default permissions using :organizationId strictly from the route URL (never headers or request body).',
      'Suspended organizations are rejected immediately across workspace routes.',
      'Public researcher lookup (GET /api/v1/researchers/public/:handle) uses a strict allowlist so legal name, country, payout email, and tax note never leak.',
      'Passwords use scrypt (N=16384, r=8, p=1) with constant-time checks; opaque sessions live in HttpOnly, SameSite=Lax cookies (Secure in production) with constant-time X-CSRF-Token validation.',
    ],
  },
  {
    title: 'MFA',
    tint: 'tint-blue',
    points: [
      'RFC 6238 6-digit TOTP codes (30-second window) with no third-party QR code library bundled.',
      'Secrets are encrypted at rest with AES-256-GCM, and mfa_last_used_step blocks code replay.',
      'Session-level MFA verification is enforced on the server for owner_admin, reward_approver, and platform_operations.',
      'Completing a password reset immediately revokes all active sessions.',
    ],
  },
  {
    title: 'Audit history',
    tint: 'tint-lavender',
    points: [
      'PostgreSQL trigger audit_events_append_only blocks UPDATE and DELETE on audit_events, which intentionally has no cascading foreign keys.',
      'PostgreSQL trigger program_versions_immutable blocks UPDATE on saved program_versions rows so rule snapshots cannot be altered.',
      'PlatformOpsGuard requires platform_operations, verified MFA, and an X-Admin-Reason header (8–500 characters) saved to audit_events on every privileged read and decision.',
      'Write endpoints require application/json (HTTP 415 otherwise), a 64 KB body cap, and standard security headers including CSP frame-ancestors \'none\'.',
    ],
  },
] as const;

const NOT_CLAIMED = [
  'This is a pre-production demo for synthetic data only — not open for real vulnerability reports.',
  'No SOC 2, ISO 27001, PCI DSS, HIPAA, or third-party certification or audit is claimed.',
  'Project Sentinel is not an automated vulnerability scanner or exploit marketplace.',
  'The platform does not hold funds or process bounty payouts.',
  'Report submission, private evidence scanning, triage, and reward tracking are planned and not built yet.',
] as const;

export default function SecurityPage() {
  return (
    <>
      <AmbientBlobs variant="public" />
      <div className="relative space-y-[72px] pb-8 md:space-y-[112px]">
        <InfoPageHero
          eyebrow="Security practices"
          title="How access is protected."
          description="Plain-language summary of controls verified in the current codebase. We do not claim compliance certifications or describe planned features as live."
          ctaLabel="Create demo account"
          ctaHref="/signup"
        />

        <section
          aria-labelledby="implemented-controls-heading"
          className="scroll-reveal grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]"
        >
          <h2 id="implemented-controls-heading" className="sr-only">
            Implemented security controls
          </h2>
          {IMPLEMENTED_CONTROLS.map((section) => (
            <div key={section.title} className={`glass ${section.tint} p-6 sm:p-8`}>
              <h3 className="font-display text-[23px] font-extrabold tracking-[-0.02em] text-foreground">
                {section.title}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm leading-[1.65] text-foreground">
                {section.points.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <PrivateStaysPrivateSection />

        <section aria-labelledby="not-claimed-heading" className="scroll-reveal">
          <div className="glass tint-pale shape-cut p-6 sm:p-8">
            <h2
              id="not-claimed-heading"
              className="pr-12 font-display text-[26px] font-extrabold tracking-[-0.03em] text-foreground sm:text-[30px]"
            >
              What we do not claim
            </h2>
            <ul className="mt-4 max-w-[68ch] space-y-2.5 text-sm leading-[1.65] text-foreground">
              {NOT_CLAIMED.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-warn-text"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <FinalActionSection
          title="Explore the security controls yourself."
          description="Create a synthetic demo account, enroll TOTP MFA, and inspect the workspace."
          ctaLabel="Create demo account"
          ctaHref="/signup"
        />
      </div>
    </>
  );
}
