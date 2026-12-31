import { sanitizeAuditMetadata } from './audit.service';

describe('sanitizeAuditMetadata', () => {
  it('redacts sensitive keys including otp, totp, apiKey, and private_key recursively', () => {
    const result = sanitizeAuditMetadata({
      actionDetail: 'member_updated',
      password: 'plain-password',
      nested: {
        token: 'raw-token',
        secret: 'raw-secret',
        totpCode: '123456',
        otp: '654321',
        apiKey: 'sk-test-123',
        private_key: '-----BEGIN KEY-----',
        safeField: 'kept',
      },
    });

    expect(result).toEqual({
      actionDetail: 'member_updated',
      password: '[redacted]',
      nested: {
        token: '[redacted]',
        secret: '[redacted]',
        totpCode: '[redacted]',
        otp: '[redacted]',
        apiKey: '[redacted]',
        private_key: '[redacted]',
        safeField: 'kept',
      },
    });
  });

  it('truncates oversized strings and caps object keys at 50', () => {
    const longString = 'a'.repeat(650);
    const manyKeys: Record<string, unknown> = { longString };
    for (let i = 0; i < 60; i += 1) {
      manyKeys[`field_${i}`] = i;
    }

    const result = sanitizeAuditMetadata(manyKeys);
    expect(result.longString).toBe(`${'a'.repeat(500)}...[truncated]`);
    expect(result._truncated).toBe(true);
    // 50 allowed keys + 1 `_truncated` marker
    expect(Object.keys(result)).toHaveLength(51);
  });
});
