import { Injectable, Logger } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_PERIOD_SECONDS = 30;
const TOTP_DIGITS = 6;
const DEV_FALLBACK_KEY = 'sentinel-local-dev-mfa-encryption-key-not-for-production-2026!';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase();
  if (!cleaned) {
    throw new Error('Base32 secret is empty.');
  }

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error('Invalid Base32 character.');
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

@Injectable()
export class TotpService {
  private readonly logger = new Logger(TotpService.name);
  private warnedDevKey = false;

  generateBase32Secret(byteLength = 20): string {
    return base32Encode(randomBytes(byteLength));
  }

  buildOtpAuthUri(email: string, secretBase32: string, issuer = 'Project Sentinel'): string {
    const encodedIssuer = encodeURIComponent(issuer);
    const encodedLabel = encodeURIComponent(`${issuer}:${email}`);
    return `otpauth://totp/${encodedLabel}?secret=${secretBase32}&issuer=${encodedIssuer}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD_SECONDS}`;
  }

  encryptSecret(plaintext: string): string {
    const key = this.resolveEncryptionKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `v1$${iv.toString('hex')}$${authTag.toString('hex')}$${ciphertext.toString('hex')}`;
  }

  decryptSecret(encoded: string): string {
    const parts = encoded.split('$');
    if (parts.length !== 4 || parts[0] !== 'v1') {
      throw new Error('Malformed encrypted MFA secret.');
    }
    const iv = Buffer.from(parts[1] ?? '', 'hex');
    const authTag = Buffer.from(parts[2] ?? '', 'hex');
    const ciphertext = Buffer.from(parts[3] ?? '', 'hex');
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      throw new Error('Invalid encrypted MFA secret parameters.');
    }

    const key = this.resolveEncryptionKey();
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString('utf8');
  }

  getTimeStep(epochMs: number = Date.now()): number {
    return Math.floor(epochMs / 1000 / TOTP_PERIOD_SECONDS);
  }

  generateTotpCodeForStep(secretBase32: string, step: number): string {
    if (!Number.isInteger(step) || step < 0) {
      throw new RangeError('TOTP time step must be a non-negative integer.');
    }
    const key = base32Decode(secretBase32);
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step), 0);

    const hmac = createHmac('sha1', key).update(counter).digest();
    const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
    const binary =
      (((hmac[offset] ?? 0) & 0x7f) << 24) |
      (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
      (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
      ((hmac[offset + 3] ?? 0) & 0xff);

    const code = binary % 10 ** TOTP_DIGITS;
    return String(code).padStart(TOTP_DIGITS, '0');
  }

  generateTotpCode(secretBase32: string, epochMs: number = Date.now()): string {
    return this.generateTotpCodeForStep(secretBase32, this.getTimeStep(epochMs));
  }

  verifyTotpCode(
    secretBase32: string,
    code: string,
    lastUsedStep: number | null,
    nowMs: number = Date.now(),
  ): { valid: true; matchedStep: number } | { valid: false } {
    if (!/^\d{6}$/.test(code)) {
      return { valid: false };
    }

    const currentStep = this.getTimeStep(nowMs);
    const providedBuf = Buffer.from(code, 'utf8');
    let matchedStep: number | null = null;

    // Check -1, 0, +1 time step window (30s skew tolerance)
    for (const offset of [-1, 0, 1]) {
      const candidateStep = currentStep + offset;
      if (candidateStep < 0) {
        continue;
      }
      const expectedCode = this.generateTotpCodeForStep(secretBase32, candidateStep);
      const expectedBuf = Buffer.from(expectedCode, 'utf8');
      if (timingSafeEqual(providedBuf, expectedBuf)) {
        matchedStep = candidateStep;
      }
    }

    if (matchedStep === null) {
      return { valid: false };
    }

    // Strict replay protection: each step can only be accepted once
    if (lastUsedStep !== null && matchedStep <= lastUsedStep) {
      return { valid: false };
    }

    return { valid: true, matchedStep };
  }

  private resolveEncryptionKey(): Buffer {
    const rawKey = process.env.MFA_ENCRYPTION_KEY;
    if (rawKey && rawKey.length >= 32) {
      return createHash('sha256').update(rawKey, 'utf8').digest();
    }
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MFA_ENCRYPTION_KEY (>= 32 chars) must be set in production.');
    }
    if (!this.warnedDevKey) {
      this.logger.warn(
        'MFA_ENCRYPTION_KEY not set (or < 32 chars); using non-production fallback key.',
      );
      this.warnedDevKey = true;
    }
    return createHash('sha256').update(DEV_FALLBACK_KEY, 'utf8').digest();
  }
}
