import { createHmac } from 'node:crypto';
import { expect, test } from '@playwright/test';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function decodeBase32(input: string): Buffer {
  const cleaned = input.replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error(`Invalid Base32 char: ${char}`);
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateTotpForStep(secretBase32: string, step: number): string {
  const key = decodeBase32(secretBase32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step), 0);
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

const PUBLIC_AND_PORTAL_ROUTES = [
  { path: '/', heading: 'Hear about the flaw before it hurts.' },
  { path: '/for-researchers', heading: 'Test with permission.' },
  { path: '/for-organizations', heading: 'Open a safe door for reports.' },
  { path: '/security', heading: 'How access is protected.' },
  { path: '/login', heading: 'Sign in' },
  { path: '/signup', heading: 'Create your account' },
  { path: '/researcher', heading: 'Researcher Portal' },
  { path: '/researcher/private-details', heading: 'Private Identity Details' },
  { path: '/researcher/public-preview', heading: 'Public Profile Lookup' },
  { path: '/organization', heading: 'Organization Portal' },
  { path: '/organization/settings', heading: 'Organization Settings' },
  { path: '/organization/programs', heading: 'Programs & Assets' },
  { path: '/organization/members', heading: 'Team & RBAC' },
  { path: '/organization/audit', heading: 'Organization Audit Log' },
  { path: '/admin', heading: 'Platform Operations Portal' },
  { path: '/admin/assets', heading: 'Asset Verification Queue' },
  { path: '/admin/programs', heading: 'Program Publication Review' },
  { path: '/admin/audit', heading: 'Platform Audit Events' },
] as const;

test.describe('Project Sentinel UI smoke and security flows', () => {
  test('renders landing page, tabs, FAQ, info pages, and /auth redirect', async ({ page }) => {
    await page.goto('/');
    // Skip link exists and targets #main-content
    await expect(page.locator('a[href="#main-content"]')).toHaveCount(1);
    await expect(page.locator('#main-content')).toHaveCount(1);
    await expect(page.locator('header').getByRole('link', { name: /Sentinel/i })).toBeVisible();
    await expect(
      page.locator('footer').getByText(
        '© 2026 Project Sentinel · Demo with sample data · Not open for real vulnerability reports',
      ),
    ).toBeVisible();
    await expect(
      page.locator('footer').getByRole('link', { name: 'Team workspace' }),
    ).toHaveAttribute('href', '/login?next=/organization');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Hear about the flaw before it hurts.' }),
    ).toBeVisible();
    await expect(page.getByText('Report SEN-042 · Sample')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'New to bug bounties?' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What researchers report' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'One report, four moments' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What a good report contains' })).toBeVisible();

    // All 12 distinct report statuses must be visible
    for (const status of [
      'Submitted',
      'In triage',
      'Needs information',
      'Accepted',
      'Resolved',
      'Duplicate',
      'Rejected',
      'Informative',
      'Out of scope',
      'Spam',
      'Withdrawn',
      'Disputed',
    ]) {
      await expect(page.locator('main').getByText(status, { exact: true }).first()).toBeVisible();
    }

    // Public ticket list must NEVER include the private Ledgerly sample from the mockup
    const programsSection = page.locator('#programs');
    await expect(programsSection.getByText('Northwind')).toBeVisible();
    await expect(programsSection.getByText('Harbor Health')).toBeVisible();
    await expect(programsSection.getByText('Kestrel Cloud')).toBeVisible();
    await expect(programsSection.getByText('Ledgerly')).toHaveCount(0);

    // Interactive Scope check (static sample, aria-pressed + aria-live)
    const insideSection = page.locator('#inside');
    await expect(insideSection.getByRole('button', { name: 'app.northwind.example' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await insideSection.getByRole('button', { name: 'blog.northwind.example' }).click();
    await expect(insideSection.getByRole('button', { name: 'blog.northwind.example' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(insideSection.locator('[aria-live="polite"]')).toContainText('Out of scope');

    // Workspace Tabs switch (Company -> Researcher, plus keyboard ArrowLeft/ArrowRight)
    const workspaceSection = page.locator('#workspace');
    await expect(workspaceSection.getByRole('heading', { name: 'Triage inbox' })).toBeVisible();
    const companyTab = workspaceSection.getByRole('tab', { name: 'Company' });
    const researcherTab = workspaceSection.getByRole('tab', { name: 'Researcher' });
    await researcherTab.click();
    await expect(workspaceSection.getByRole('heading', { name: 'My reports' })).toBeVisible();
    await expect(workspaceSection.getByText('Always know what is next')).toBeVisible();
    await researcherTab.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(companyTab).toBeFocused();
    await expect(workspaceSection.getByRole('heading', { name: 'Triage inbox' })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(researcherTab).toBeFocused();
    await expect(workspaceSection.getByRole('heading', { name: 'My reports' })).toBeVisible();

    // Privacy, team roles, FAQ, final CTA
    await expect(page.getByRole('heading', { name: 'Private stays private' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Who does what in a company team' }),
    ).toBeVisible();
    const faqSection = page.locator('#faq');
    await faqSection.getByText('Does Sentinel scan systems?').click();
    await expect(
      faqSection.locator('details').filter({ hasText: 'Does Sentinel scan systems?' }),
    ).toHaveAttribute('open', '');
    await expect(page.getByRole('heading', { name: 'Start with one program.' })).toBeVisible();
    const startSection = page.locator('#start');
    await expect(startSection.getByRole('link', { name: /Verify assets & lock v1 rules/i })).toHaveAttribute(
      'href',
      '/signup/organization',
    );
    await expect(
      startSection.getByRole('link', { name: /Separate public handle & private vault/i }),
    ).toHaveAttribute('href', '/signup/researcher');

    // Smooth in-page anchor navigation for all 6 signed-out header links with sticky header clearance
    const headerAnchorChecks = [
      { label: 'Programs', hash: '#programs', headingId: 'sample-programs-heading' },
      { label: 'How it works', hash: '#how', headingId: 'four-moments-heading' },
      { label: 'For Researchers', hash: '#inside', headingId: 'inside-heading' },
      { label: 'For Organizations', hash: '#workspace', headingId: 'workspace-heading' },
      { label: 'Security', hash: '#privacy', headingId: 'privacy-heading' },
      { label: 'FAQ', hash: '#faq', headingId: 'faq-heading' },
    ] as const;

    for (const check of headerAnchorChecks) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
      await page.locator('header').getByRole('link', { name: check.label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`\\/${check.hash}$`));
      await expect
        .poll(async () => page.evaluate(() => window.scrollY), { timeout: 5_000 })
        .toBeGreaterThan(200);
      await expect
        .poll(
          async () =>
            page.evaluate((id) => {
              const heading = document.getElementById(id);
              if (!heading) return false;
              const top = heading.getBoundingClientRect().top;
              return top >= 72 && top < window.innerHeight;
            }, check.headingId),
          { timeout: 5_000 },
        )
        .toBe(true);
    }

    // /auth redirects to /login
    await page.goto('/auth');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Info pages
    await page.goto('/for-researchers');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Test with permission.' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Scope check', exact: true })).toBeVisible();

    await page.goto('/for-organizations');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Open a safe door for reports.' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Asset verification' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Who does what in a company team' }),
    ).toBeVisible();

    await page.goto('/security');
    await expect(
      page.getByRole('heading', { level: 1, name: 'How access is protected.' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What we do not claim' })).toBeVisible();
  });

  test('renders every portal route with its expected H1', async ({ page }) => {
    for (const route of PUBLIC_AND_PORTAL_ROUTES) {
      await page.goto(route.path);
      const h1 = page.locator('h1');
      await expect(h1, `Expected single H1 on ${route.path}`).toHaveCount(1);
      await expect(h1).toContainText(route.heading);
    }
  });

  test('mobile menu opens, closes on Escape, and returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    const menuButton = page.getByRole('button', { name: 'Menu' });
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await menuButton.click();
    const closeButton = page.getByRole('button', { name: 'Close' });
    await expect(closeButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#mobile-site-menu')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();
  });

  test('portal drawer below 860px opens, lists links, closes on Escape, and returns focus', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/organization');

    const drawerTrigger = page.getByRole('button', { name: 'Sections' });
    await expect(drawerTrigger).toBeVisible();
    await expect(drawerTrigger).toHaveAttribute('aria-expanded', 'false');

    await drawerTrigger.click();
    await expect(drawerTrigger).toHaveAttribute('aria-expanded', 'true');
    const drawer = page.locator('#portal-drawer-nav');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Programs' })).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Settings' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);
    await expect(drawerTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(drawerTrigger).toBeFocused();
  });

  test('has no horizontal page overflow at 360px, 768px, and 1280px', async ({ page }) => {
    const checkRoutes = [
      '/',
      '/for-researchers',
      '/for-organizations',
      '/security',
      '/login',
      '/signup',
      '/researcher',
      '/organization',
      '/organization/programs',
      '/admin',
    ];
    const widths = [360, 768, 1280];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      for (const route of checkRoutes) {
        await page.goto(route);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow on ${route} at ${width}px (${overflow.scrollWidth} > ${overflow.innerWidth})`,
        ).toBeLessThanOrEqual(overflow.innerWidth);
      }
    }
  });

  test('signup, email verify, safe redirect, MFA enrollment, logout, and MFA step-up redirect', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const uniqueEmail = `e2e.ui.${Date.now()}@example.invalid`;
    const password = `SentinelDemo!${Date.now()}`;

    // 1. Signup choice -> researcher signup
    await page.goto('/signup');
    await expect(page.locator('main').getByRole('link', { name: /Company/i })).toBeVisible();
    await page.locator('main').getByRole('link', { name: /Researcher/i }).click();
    await expect(page).toHaveURL(/\/signup\/researcher$/);
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.locator('input[name="new-password"]').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Check your email')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Go to email verification' }).click();
    await expect(page).toHaveURL(/\/verify-email/);

    // Verify ?token= query param prefill works
    await page.goto('/verify-email?token=demo-prefill-check-token');
    await expect(page.getByLabel(/Verification token/i)).toHaveValue('demo-prefill-check-token');

    // 2. Load local demo verification token and verify
    await page.goto(`/verify-email?email=${encodeURIComponent(uniqueEmail)}&next=%2Fresearcher`);
    await page.getByRole('button', { name: 'Load demo token' }).click();
    await expect(page.getByLabel(/Verification token/i)).not.toHaveValue('', { timeout: 15_000 });
    await page.getByRole('button', { name: 'Verify email' }).click();
    await expect(page.getByText('Email verified')).toBeVisible({ timeout: 15_000 });

    // 3. Safe redirect: external URL must fall back to /researcher on same origin
    await page.goto('/login?next=https://evil.example');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/^http:\/\/localhost:3000\/researcher$/, { timeout: 15_000 });
    await expect(page.getByLabel('Handle', { exact: true })).toBeVisible({ timeout: 15_000 });

    // 4. Enroll and confirm TOTP MFA on /account/security
    await page.goto('/account/security');
    await page.getByRole('button', { name: 'Start MFA enrollment' }).click();
    const secretLabel = page.getByText('Base32 Secret', { exact: true });
    await expect(secretLabel).toBeVisible({ timeout: 15_000 });
    const secretValue = (await secretLabel.locator('xpath=following::p[1]').textContent())?.trim() ?? '';
    expect(secretValue.length).toBeGreaterThanOrEqual(16);

    const enrollStep = Math.floor(Date.now() / 1000 / 30);
    const enrollCode = generateTotpForStep(secretValue, enrollStep);
    await page.locator('#security-mfa-code').fill(enrollCode);
    await page.getByRole('button', { name: /Enable & verify MFA/i }).click();
    await expect(page.getByText('MFA Enrolled', { exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Session Verified', { exact: true })).toBeVisible({
      timeout: 15_000,
    });

    // 5. Sign out via account menu
    await page.getByRole('button', { name: new RegExp(uniqueEmail, 'i') }).click();
    await page.locator('#account-menu-panel').getByRole('button', { name: 'Sign out' }).click();
    await expect(page.locator('header').getByRole('link', { name: 'Sign in' })).toBeVisible({
      timeout: 15_000,
    });

    // 6. MFA step-up redirect: login with next=/organization must route through /mfa
    await page.goto('/login?next=/organization');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/mfa\?next=%2Forganization$/, { timeout: 15_000 });
    const currentStep = Math.floor(Date.now() / 1000 / 30);
    const stepUpStep = Math.max(enrollStep + 1, currentStep);
    const stepUpCode = generateTotpForStep(secretValue, stepUpStep);
    await page.locator('#mfa-verify-code').fill(stepUpCode);
    await page.getByRole('button', { name: 'Verify and continue' }).click();
    await expect(page).toHaveURL(/^http:\/\/localhost:3000\/organization$/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1, name: 'Organization Portal' })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('blocks SQL injection, XSS, and malformed token/handle payloads on login and forms and enforces strict CSP headers', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const cspViolations: string[] = [];
    const trackedApiCalls: Array<{ method: string; url: string; status: number }> = [];

    await page.addInitScript(() => {
      const win = window as unknown as { __cspViolations?: string[] };
      win.__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        win.__cspViolations?.push(`${event.violatedDirective}:${event.blockedURI}`);
      });
    });

    page.on('response', (res) => {
      if (res.url().includes('/api/v1/')) {
        trackedApiCalls.push({
          method: res.request().method(),
          url: res.url(),
          status: res.status(),
        });
      }
    });

    // 1. Strict CSP & anti-malware headers on /login
    const loginRes = await page.goto('/login');
    expect(loginRes).not.toBeNull();
    const headers = loginRes!.headers();
    const csp = headers['content-security-policy'] ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(headers['x-permitted-cross-domain-policies']).toBe('none');

    // 2. SQLi & XSS payloads rejected client-side on /login without hitting the API
    const malformedEmails = [
      "' OR 1=1 --",
      "admin'--@example.com",
      '<script>window.__xss=1</script>@example.com',
    ];
    for (const payload of malformedEmails) {
      await page.getByLabel('Email address').fill(payload);
      await page.locator('input[name="password"]').fill('ValidPass123!');
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    }
    expect(
      trackedApiCalls.filter((c) => c.url.includes('/auth/login')),
      'Malformed emails must be blocked before calling /auth/login',
    ).toHaveLength(0);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

    // 3. Valid-format email + SQLi password returns clean 401 (no 500, no auth bypass)
    const loginResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST',
      { timeout: 15_000 },
    );
    await page.getByLabel('Email address').fill('sqli.probe@example.invalid');
    await page.locator('input[name="password"]').fill("ValidPass123!' OR '1'='1 --");
    await page.getByRole('button', { name: 'Sign in' }).click();
    const loginApiRes = await loginResponsePromise;
    expect(loginApiRes.status()).toBe(401);
    await expect(page).toHaveURL(/\/login$/);

    cspViolations.push(
      ...(await page.evaluate(() => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [])),
    );

    // 4. Malformed SQLi token rejected client-side on /verify-email
    await page.goto('/verify-email');
    await page.getByLabel(/Verification token/i).fill("' OR '1'='1' -- malicioustoken");
    await page.getByRole('button', { name: 'Verify email' }).click();
    await expect(page.getByText('Enter a valid single-use verification token.')).toBeVisible();
    expect(
      trackedApiCalls.filter((c) => c.url.includes('/auth/verify-email')),
      'Malformed tokens must be blocked before calling /auth/verify-email',
    ).toHaveLength(0);

    cspViolations.push(
      ...(await page.evaluate(() => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [])),
    );

    // 5. SQLi & XSS handles rejected client-side on /researcher/public-preview
    await page.goto('/researcher/public-preview');
    for (const badHandle of ["' UNION SELECT * FROM users --", '<img src=x onerror=window.__xss=1>']) {
      await page.getByLabel('Researcher handle').fill(badHandle);
      await page.getByRole('button', { name: 'Preview public profile' }).click();
      await expect(page.getByText(/Enter a valid researcher handle/i)).toBeVisible();
    }
    expect(
      trackedApiCalls.filter((c) => c.url.includes('/researchers/public/')),
      'Malformed handles must be blocked before calling /researchers/public/',
    ).toHaveLength(0);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

    cspViolations.push(
      ...(await page.evaluate(() => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [])),
    );
    expect(cspViolations, `Unexpected CSP violations: ${cspViolations.join(', ')}`).toEqual([]);
  });
});
