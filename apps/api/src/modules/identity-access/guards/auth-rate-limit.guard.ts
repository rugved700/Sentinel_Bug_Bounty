import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { normalizeEmail } from '@sentinel/domain';
import { RequestWithAuth } from '../auth-context';

interface RateLimitBucket {
  timestamps: number[];
}

export const AUTH_RATE_LIMIT_MAX_BUCKETS = 10_000;

@Injectable()
export class AuthRateLimiterService {
  private readonly buckets = new Map<string, RateLimitBucket>();

  consume(
    key: string,
    maxAttempts: number,
    windowMs: number,
    nowMs: number = Date.now(),
    maxBuckets: number = AUTH_RATE_LIMIT_MAX_BUCKETS,
  ): {
    allowed: boolean;
    retryAfterSeconds: number;
  } {
    const windowStart = nowMs - windowMs;
    const existing = this.buckets.get(key) ?? { timestamps: [] };
    existing.timestamps = existing.timestamps.filter((ts) => ts > windowStart);

    if (existing.timestamps.length >= maxAttempts) {
      const oldest = existing.timestamps[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      this.buckets.set(key, existing);
      return { allowed: false, retryAfterSeconds };
    }

    if (!this.buckets.has(key) && this.buckets.size >= maxBuckets) {
      for (const [bucketKey, bucket] of this.buckets.entries()) {
        const active = bucket.timestamps.filter((ts) => ts > windowStart);
        if (active.length === 0) {
          this.buckets.delete(bucketKey);
        } else {
          bucket.timestamps = active;
        }
      }
      if (this.buckets.size >= maxBuckets) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
    }

    existing.timestamps.push(nowMs);
    this.buckets.set(key, existing);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  getBucketCount(): number {
    return this.buckets.size;
  }

  reset(): void {
    this.buckets.clear();
  }
}

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimiter: AuthRateLimiterService) {}

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithAuth & { body?: { email?: unknown } }>();
    const response = http.getResponse<{ setHeader: (name: string, value: string) => void }>();

    const maxAttempts = Math.max(1, Number(process.env.AUTH_RATE_LIMIT_MAX ?? 10));
    const windowMs = Math.max(1_000, Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 60_000));
    const ip = request.ip ?? request.socket?.remoteAddress ?? 'unknown';
    const routeKey = `${context.getClass().name}.${context.getHandler().name}`;

    const ipResult = this.rateLimiter.consume(`${routeKey}:ip:${ip}`, maxAttempts, windowMs);
    if (!ipResult.allowed) {
      response.setHeader('Retry-After', String(ipResult.retryAfterSeconds));
      throw new HttpException(
        'Too many authentication requests. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const bodyEmail = request.body?.email;
    if (typeof bodyEmail === 'string' && bodyEmail.trim().length > 0) {
      const normalized = normalizeEmail(bodyEmail).slice(0, 320);
      const emailResult = this.rateLimiter.consume(
        `${routeKey}:email:${normalized}`,
        maxAttempts,
        windowMs,
      );
      if (!emailResult.allowed) {
        response.setHeader('Retry-After', String(emailResult.retryAfterSeconds));
        throw new HttpException(
          'Too many authentication requests. Please try again later.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const authenticatedUserId = request.authContext?.user?.id;
    if (authenticatedUserId) {
      const userResult = this.rateLimiter.consume(
        `${routeKey}:user:${authenticatedUserId}`,
        maxAttempts,
        windowMs,
      );
      if (!userResult.allowed) {
        response.setHeader('Retry-After', String(userResult.retryAfterSeconds));
        throw new HttpException(
          'Too many authentication requests. Please try again later.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    return true;
  }
}
