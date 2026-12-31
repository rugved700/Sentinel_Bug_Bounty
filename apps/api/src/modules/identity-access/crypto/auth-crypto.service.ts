import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_SALT_BYTES = 16;

function deriveScrypt(password: string, salt: Buffer, keylen: number, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, { N: n, r, p }, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

@Injectable()
export class AuthCryptoService {
  private dummyHashPromise: Promise<string> | null = null;

  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(SCRYPT_SALT_BYTES);
    const derived = await deriveScrypt(password, salt, SCRYPT_KEYLEN, SCRYPT_N, SCRYPT_R, SCRYPT_P);
    return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derived.toString('hex')}`;
  }

  async verifyPassword(password: string, storedHash: string): Promise<boolean> {
    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') {
      return false;
    }

    const n = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const saltHex = parts[4];
    const hashHex = parts[5];

    if (
      !Number.isInteger(n) ||
      !Number.isInteger(r) ||
      !Number.isInteger(p) ||
      n < 1024 ||
      n > 65_536 ||
      (n & (n - 1)) !== 0 ||
      r < 1 ||
      r > 16 ||
      p < 1 ||
      p > 4 ||
      !/^[0-9a-f]+$/i.test(saltHex) ||
      !/^[0-9a-f]+$/i.test(hashHex) ||
      saltHex.length % 2 !== 0 ||
      hashHex.length % 2 !== 0
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    if (salt.length < 16 || salt.length > 64 || expected.length < 32 || expected.length > 128) {
      return false;
    }

    try {
      const actual = await deriveScrypt(password, salt, expected.length, n, r, p);
      if (actual.length !== expected.length) {
        return false;
      }
      return timingSafeEqual(actual, expected);
    } catch {
      return false;
    }
  }

  async verifyDummyPassword(password: string): Promise<void> {
    if (!this.dummyHashPromise) {
      this.dummyHashPromise = this.hashPassword('sentinel-dummy-timing-equalization-2026!');
    }
    const dummyHash = await this.dummyHashPromise;
    await this.verifyPassword(password, dummyHash);
  }

  generateOpaqueToken(byteLength = 32): { raw: string; hash: string } {
    const raw = randomBytes(byteLength).toString('base64url');
    return { raw, hash: this.sha256Hex(raw) };
  }

  sha256Hex(value: string): string {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }

  constantTimeHexEqual(hexA: string, hexB: string): boolean {
    if (
      hexA.length !== hexB.length ||
      hexA.length === 0 ||
      hexA.length % 2 !== 0 ||
      !/^[0-9a-f]+$/i.test(hexA) ||
      !/^[0-9a-f]+$/i.test(hexB)
    ) {
      return false;
    }
    const bufA = Buffer.from(hexA, 'hex');
    const bufB = Buffer.from(hexB, 'hex');
    return timingSafeEqual(bufA, bufB);
  }
}
