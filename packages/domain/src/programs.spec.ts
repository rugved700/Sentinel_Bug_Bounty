import {
  buildAssetVerificationToken,
  buildDnsTxtRecordHost,
  buildHttpVerificationUrl,
  canTransitionProgramStatus,
  evaluateProgramPublishReadiness,
  isAllowedVerificationMethod,
  isPrivateOrReservedIp,
  isValidAssetIdentifier,
  isValidProgramSlug,
  normalizeAssetIdentifier,
  normalizeProgramSlug,
} from './programs';

describe('Day 5 programs, assets & verification domain rules', () => {
  it('validates and normalizes program slugs', () => {
    expect(normalizeProgramSlug('  Acme-Core-VDP  ')).toBe('acme-core-vdp');
    expect(isValidProgramSlug('acme-core-vdp')).toBe(true);
    expect(isValidProgramSlug('ab')).toBe(false);
    expect(isValidProgramSlug('-acme')).toBe(false);
    expect(isValidProgramSlug('acme--vdp')).toBe(false);
    expect(isValidProgramSlug('acme_vdp')).toBe(false);
  });

  it('enforces asset identifier validation and allowed verification methods', () => {
    expect(normalizeAssetIdentifier('DOMAIN', '  API.Example.COM ')).toBe('api.example.com');
    expect(isValidAssetIdentifier('DOMAIN', 'api.example.com')).toBe(true);
    expect(isValidAssetIdentifier('DOMAIN', 'localhost')).toBe(false);
    expect(isValidAssetIdentifier('DOMAIN', 'service.internal')).toBe(false);
    expect(isValidAssetIdentifier('DOMAIN', '127.0.0.1')).toBe(false);
    expect(isValidAssetIdentifier('MOBILE_APP', 'com.acme.security.app')).toBe(true);
    expect(isValidAssetIdentifier('MOBILE_APP', 'bad\u0000id')).toBe(false);

    expect(isAllowedVerificationMethod('DOMAIN', 'DNS_TXT')).toBe(true);
    expect(isAllowedVerificationMethod('WEB_APP', 'HTTP_FILE')).toBe(true);
    expect(isAllowedVerificationMethod('API', 'MANUAL_REVIEW')).toBe(true);
    expect(isAllowedVerificationMethod('MOBILE_APP', 'DNS_TXT')).toBe(false);
    expect(isAllowedVerificationMethod('MOBILE_APP', 'HTTP_FILE')).toBe(false);
    expect(isAllowedVerificationMethod('MOBILE_APP', 'MANUAL_REVIEW')).toBe(true);
    expect(isAllowedVerificationMethod('OTHER', 'HTTP_FILE')).toBe(false);
    expect(isAllowedVerificationMethod('OTHER', 'MANUAL_REVIEW')).toBe(true);

    expect(buildAssetVerificationToken('abc123')).toBe('sentinel-verify=abc123');
    expect(buildDnsTxtRecordHost('example.com')).toBe('_sentinel-verify.example.com');
    expect(buildHttpVerificationUrl('example.com')).toBe(
      'https://example.com/.well-known/sentinel-verification.txt',
    );
  });

  it('blocks private, loopback, metadata, link-local, and mapped IPv4/IPv6 addresses for SSRF protection', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('100.64.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('0.0.0.0')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('::')).toBe(true);
    expect(isPrivateOrReservedIp('fc00::1')).toBe(true);
    expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:a9fe:a9fe')).toBe(true);
    expect(isPrivateOrReservedIp('192.88.99.1')).toBe(true);
    expect(isPrivateOrReservedIp('198.51.100.5')).toBe(true);
    expect(isPrivateOrReservedIp('203.0.113.9')).toBe(true);
    expect(isPrivateOrReservedIp('64:ff9b::127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('64:ff9b::93.184.216.34')).toBe(true);
    expect(isPrivateOrReservedIp('2002:7f00:0001::1')).toBe(true);
    expect(isPrivateOrReservedIp('2001:db8::1')).toBe(true);
    expect(isPrivateOrReservedIp('fec0::1')).toBe(true);
    expect(isPrivateOrReservedIp('::127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('93.184.216.34')).toBe(false);
    expect(isPrivateOrReservedIp('2606:2800:220:1:248:1893:25c8:1946')).toBe(false);
  });

  it('evaluates program publish readiness and blocks unverified in-scope assets', () => {
    const blocked = evaluateProgramPublishReadiness({
      organizationVerificationStatus: 'PENDING_VERIFICATION',
      assets: [
        { id: 'a1', inScope: true, verificationStatus: 'UNVERIFIED' },
        { id: 'a2', inScope: false, verificationStatus: 'UNVERIFIED' },
      ],
    });
    expect(blocked.publishable).toBe(false);
    expect(blocked.unverifiedInScopeAssetIds).toEqual(['a1']);
    expect(blocked.reasons.length).toBe(2);

    const noInScope = evaluateProgramPublishReadiness({
      organizationVerificationStatus: 'VERIFIED',
      assets: [{ id: 'a2', inScope: false, verificationStatus: 'UNVERIFIED' }],
    });
    expect(noInScope.publishable).toBe(false);

    const ready = evaluateProgramPublishReadiness({
      organizationVerificationStatus: 'VERIFIED',
      assets: [
        { id: 'a1', inScope: true, verificationStatus: 'VERIFIED' },
        { id: 'a2', inScope: false, verificationStatus: 'UNVERIFIED' },
      ],
    });
    expect(ready.publishable).toBe(true);
    expect(ready.unverifiedInScopeAssetIds).toEqual([]);
    expect(ready.reasons).toEqual([]);

    const missingVersion = evaluateProgramPublishReadiness({
      organizationVerificationStatus: 'VERIFIED',
      assets: [{ id: 'a1', inScope: true, verificationStatus: 'VERIFIED' }],
      versionCount: 0,
    });
    expect(missingVersion.publishable).toBe(false);
    expect(missingVersion.reasons[0]).toMatch(/version/i);
  });

  it('enforces program lifecycle transitions and public program review requirement', () => {
    expect(
      canTransitionProgramStatus({
        from: 'DRAFT',
        to: 'PUBLISHED',
        visibility: 'PUBLIC',
        actor: 'org',
      }).allowed,
    ).toBe(false);
    expect(
      canTransitionProgramStatus({
        from: 'DRAFT',
        to: 'PUBLISHED',
        visibility: 'PRIVATE',
        actor: 'org',
      }).allowed,
    ).toBe(true);
    expect(
      canTransitionProgramStatus({
        from: 'DRAFT',
        to: 'IN_REVIEW',
        visibility: 'PUBLIC',
        actor: 'org',
      }).allowed,
    ).toBe(true);
    expect(
      canTransitionProgramStatus({
        from: 'IN_REVIEW',
        to: 'PUBLISHED',
        visibility: 'PUBLIC',
        actor: 'org',
      }).allowed,
    ).toBe(false);
    expect(
      canTransitionProgramStatus({
        from: 'IN_REVIEW',
        to: 'PUBLISHED',
        visibility: 'PUBLIC',
        actor: 'platform_operations',
      }).allowed,
    ).toBe(true);
    expect(
      canTransitionProgramStatus({
        from: 'IN_REVIEW',
        to: 'DRAFT',
        visibility: 'PUBLIC',
        actor: 'platform_operations',
      }).allowed,
    ).toBe(true);
    expect(
      canTransitionProgramStatus({
        from: 'PUBLISHED',
        to: 'PAUSED',
        visibility: 'PUBLIC',
        actor: 'org',
      }).allowed,
    ).toBe(true);
    expect(
      canTransitionProgramStatus({
        from: 'PAUSED',
        to: 'PUBLISHED',
        visibility: 'PUBLIC',
        actor: 'org',
      }).allowed,
    ).toBe(true);
    expect(
      canTransitionProgramStatus({
        from: 'CLOSED',
        to: 'PUBLISHED',
        visibility: 'PRIVATE',
        actor: 'platform_operations',
      }).allowed,
    ).toBe(false);
  });
});
