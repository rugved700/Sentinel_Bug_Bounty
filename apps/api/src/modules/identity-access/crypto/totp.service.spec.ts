import { TotpService, base32Decode, base32Encode } from './totp.service';

describe('TotpService (RFC 6238 + AES-256-GCM)', () => {
  const originalKey = process.env.MFA_ENCRYPTION_KEY;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.MFA_ENCRYPTION_KEY = 'unit-test-mfa-encryption-key-with-at-least-32-chars!';
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.MFA_ENCRYPTION_KEY;
    } else {
      process.env.MFA_ENCRYPTION_KEY = originalKey;
    }
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  });

  it('round-trips Base32 encoding and builds otpauth URI', () => {
    const raw = Buffer.from('12345678901234567890', 'ascii');
    const encoded = base32Encode(raw);
    expect(encoded).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(base32Decode(encoded)).toEqual(raw);

    const service = new TotpService();
    const uri = service.buildOtpAuthUri('owner@example.com', encoded);
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain(`secret=${encoded}`);
    expect(uri).toContain('digits=6');
    expect(uri).toContain('period=30');
  });

  it('matches RFC 6238 SHA-1 test vector (t=59 -> 287082)', () => {
    const service = new TotpService();
    const secret = base32Encode(Buffer.from('12345678901234567890', 'ascii'));
    expect(service.generateTotpCode(secret, 59_000)).toBe('287082');
    expect(service.generateTotpCode(secret, 1_111_111_109_000)).toBe('081804');
  });

  it('allows +/- 1 time step skew and blocks code replay', () => {
    const service = new TotpService();
    const secret = service.generateBase32Secret();
    const nowMs = 1_700_000_000_000;
    const currentStep = service.getTimeStep(nowMs);
    const codeCurrent = service.generateTotpCodeForStep(secret, currentStep);
    const codePrev = service.generateTotpCodeForStep(secret, currentStep - 1);
    const codeTooOld = service.generateTotpCodeForStep(secret, currentStep - 2);

    const first = service.verifyTotpCode(secret, codeCurrent, null, nowMs);
    expect(first).toEqual({ valid: true, matchedStep: currentStep });

    // Replaying same step or older step fails
    expect(service.verifyTotpCode(secret, codeCurrent, currentStep, nowMs)).toEqual({
      valid: false,
    });
    expect(service.verifyTotpCode(secret, codePrev, currentStep, nowMs)).toEqual({ valid: false });

    // +/- 1 step accepted when never used before
    expect(service.verifyTotpCode(secret, codePrev, null, nowMs)).toEqual({
      valid: true,
      matchedStep: currentStep - 1,
    });
    expect(service.verifyTotpCode(secret, codeTooOld, null, nowMs)).toEqual({ valid: false });
  });

  it('encrypts/decrypts secrets with AES-256-GCM and rejects tampering', () => {
    const service = new TotpService();
    const secret = service.generateBase32Secret();
    const encrypted = service.encryptSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(encrypted.startsWith('v1$')).toBe(true);
    expect(service.decryptSecret(encrypted)).toBe(secret);

    const parts = encrypted.split('$');
    const tampered = `${parts[0]}$${parts[1]}$${parts[2]}$${'00'.repeat((parts[3]?.length ?? 2) / 2)}`;
    expect(() => service.decryptSecret(tampered)).toThrow();
  });

  it('fails closed in production when MFA_ENCRYPTION_KEY is missing', () => {
    delete process.env.MFA_ENCRYPTION_KEY;
    process.env.NODE_ENV = 'production';
    const service = new TotpService();
    expect(() => service.encryptSecret('GEZDGNBVGY3TQOJQ')).toThrow(
      'MFA_ENCRYPTION_KEY (>= 32 chars) must be set in production.',
    );
  });

  it('rejects negative or non-integer TOTP steps cleanly', () => {
    const service = new TotpService();
    const secret = service.generateBase32Secret();
    expect(() => service.generateTotpCodeForStep(secret, -1)).toThrow(RangeError);
    expect(() => service.generateTotpCodeForStep(secret, 1.5)).toThrow(RangeError);
  });
});
