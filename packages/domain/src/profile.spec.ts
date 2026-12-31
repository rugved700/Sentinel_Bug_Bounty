import {
  containsUnsafeControlChars,
  isValidCountryCode,
  isValidResearcherHandle,
  isValidSafeHttpsUrl,
  isValidVerificationDecision,
  normalizeCountryCode,
  normalizeResearcherHandle,
} from './profile';

describe('Day 4 profile & verification domain rules', () => {
  it('validates and normalizes researcher handles while blocking reserved names', () => {
    expect(normalizeResearcherHandle('  Alice_Sec-1 ')).toBe('alice_sec-1');
    expect(isValidResearcherHandle('alice_sec-1')).toBe(true);
    expect(isValidResearcherHandle('ab')).toBe(false);
    expect(isValidResearcherHandle('-alice')).toBe(false);
    expect(isValidResearcherHandle('alice_')).toBe(false);
    expect(isValidResearcherHandle('alice--sec')).toBe(false);
    expect(isValidResearcherHandle('alice__sec')).toBe(false);
    expect(isValidResearcherHandle('admin')).toBe(false);
    expect(isValidResearcherHandle('sentinel')).toBe(false);
    expect(isValidResearcherHandle('security')).toBe(false);
    expect(isValidResearcherHandle('a'.repeat(41))).toBe(false);
  });

  it('validates ISO 3166-1 alpha-2 country codes', () => {
    expect(normalizeCountryCode(' in ')).toBe('IN');
    expect(isValidCountryCode('US')).toBe(true);
    expect(isValidCountryCode('IN')).toBe(true);
    expect(isValidCountryCode('USA')).toBe(false);
    expect(isValidCountryCode('us')).toBe(false);
    expect(isValidCountryCode('1A')).toBe(false);
  });

  it('allows only credential-free https URLs for researcher website links', () => {
    expect(isValidSafeHttpsUrl('https://alice.example.com/research')).toBe(true);
    expect(isValidSafeHttpsUrl('http://alice.example.com')).toBe(false);
    expect(isValidSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isValidSafeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isValidSafeHttpsUrl('https://user:pass@alice.example.com')).toBe(false);
    expect(isValidSafeHttpsUrl('https://localhost')).toBe(false);
    expect(isValidSafeHttpsUrl('https://127.0.0.1/path')).toBe(false);
    expect(isValidSafeHttpsUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isValidSafeHttpsUrl('https://[::1]/')).toBe(false);
    expect(isValidSafeHttpsUrl('https://service.internal')).toBe(false);
    expect(isValidSafeHttpsUrl('https://printer.local')).toBe(false);
    expect(isValidSafeHttpsUrl('https://app.localhost')).toBe(false);
    expect(isValidSafeHttpsUrl(`https://a.example/${'x'.repeat(250)}`)).toBe(false);
  });

  it('detects unsafe ASCII control characters accurately', () => {
    expect(containsUnsafeControlChars('Normal Name')).toBe(false);
    expect(containsUnsafeControlChars('Bad\u0000Name')).toBe(true);
    expect(containsUnsafeControlChars('Bad\u001bName')).toBe(true);
    expect(containsUnsafeControlChars('Line 1\nLine 2', false)).toBe(true);
    expect(containsUnsafeControlChars('Line 1\nLine 2', true)).toBe(false);
    expect(containsUnsafeControlChars('Line 1\u0000\nLine 2', true)).toBe(true);
  });

  it('validates organization verification decisions', () => {
    expect(isValidVerificationDecision('VERIFIED')).toBe(true);
    expect(isValidVerificationDecision('SUSPENDED')).toBe(true);
    expect(isValidVerificationDecision('PENDING_VERIFICATION')).toBe(true);
    expect(isValidVerificationDecision('APPROVED')).toBe(false);
  });
});
