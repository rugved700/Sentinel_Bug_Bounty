import { PORTAL_ROUTES } from '@sentinel/contracts';
import { HashNavLink } from './hash-nav-link';

const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    links: [
      { href: '/#programs', label: 'Programs' },
      { href: '/#how', label: 'How it works' },
    ],
  },
  {
    heading: 'Researchers',
    links: [
      { href: '/signup/researcher', label: 'Create account' },
      { href: '/login', label: 'Sign in' },
    ],
  },
  {
    heading: 'Companies',
    links: [
      { href: '/signup/organization', label: 'Start a program' },
      { href: `/login?next=${PORTAL_ROUTES.organization}`, label: 'Team workspace' },
    ],
  },
  {
    heading: 'Security',
    links: [
      { href: '/security', label: 'Report privacy' },
      { href: '/for-researchers', label: 'Testing rules' },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <div className="px-4 pb-7 pt-10">
      <footer className="glass mx-auto max-w-[1080px] px-6 pb-6 pt-9 sm:px-8">
        <div className="grid gap-7 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
          <div>
            <HashNavLink
              href={PORTAL_ROUTES.public}
              className="inline-flex items-center gap-1.5 font-display text-[19px] font-extrabold tracking-[-0.03em] text-foreground transition-colors duration-150 hover:text-link-hover"
            >
              <span aria-hidden="true" className="text-accent">
                ◈
              </span>
              <span>Sentinel</span>
            </HashNavLink>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Authorized security research.
            </p>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.heading} className="flex flex-col gap-2.5">
              <h2 className="font-sans text-sm font-bold tracking-normal text-foreground">
                {col.heading}
              </h2>
              <ul className="flex flex-col gap-0.5 text-sm sm:gap-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <HashNavLink
                      href={link.href}
                      className="inline-flex min-h-[44px] items-center text-link transition-colors duration-150 hover:text-link-hover hover:underline sm:min-h-0"
                    >
                      {link.label}
                    </HashNavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-7 border-t border-border/75 pt-4 text-[13px] text-muted">
          © 2026 Project Sentinel · Demo with sample data · Not open for real vulnerability reports
        </p>
      </footer>
    </div>
  );
}
