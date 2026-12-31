import { Injectable } from '@nestjs/common';
import { lookup, resolveTxt } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import {
  buildDnsTxtRecordHost,
  buildHttpVerificationUrl,
  isPrivateOrReservedIp,
} from '@sentinel/domain';

export const ASSET_VERIFICATION_PROBER_PORT = Symbol('ASSET_VERIFICATION_PROBER_PORT');

export interface AssetProbeResult {
  verified: boolean;
  detail: string;
}

export interface AssetVerificationProberPort {
  checkDnsTxt(domain: string, expectedToken: string): Promise<AssetProbeResult>;
  checkHttpFile(domain: string, expectedToken: string): Promise<AssetProbeResult>;
}

export interface ResolvedAddress {
  address: string;
  family: number;
}

export interface PinnedHttpResponse {
  statusCode: number;
  contentLength: number | null;
  body: string;
  exceededMaxBytes?: boolean;
}

export type DnsLookupFn = (domain: string) => Promise<ResolvedAddress[]>;
export type DnsResolveTxtFn = (host: string) => Promise<string[][]>;
export type PinnedHttpsGetFn = (input: {
  domain: string;
  pinnedAddress: string;
  pinnedFamily: number;
  path: string;
  timeoutMs: number;
  maxBytes: number;
}) => Promise<PinnedHttpResponse>;

const PROBE_TIMEOUT_MS = 5_000;
const MAX_HTTP_BODY_BYTES = 4_096;
const HTTP_VERIFICATION_PATH = '/.well-known/sentinel-verification.txt';

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function matchesExactLine(text: string, expectedToken: string): boolean {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .some((line) => line === expectedToken);
}

const defaultDnsLookup: DnsLookupFn = (domain) => lookup(domain, { all: true });
const defaultResolveTxt: DnsResolveTxtFn = (host) => resolveTxt(host);

const defaultPinnedHttpsGet: PinnedHttpsGetFn = ({
  domain,
  pinnedAddress,
  pinnedFamily,
  path,
  timeoutMs,
  maxBytes,
}) =>
  new Promise<PinnedHttpResponse>((resolve, reject) => {
    let settled = false;
    const finishResolve = (value: PinnedHttpResponse) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    const finishReject = (err: Error) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const req = httpsRequest(
      {
        hostname: domain,
        port: 443,
        path,
        method: 'GET',
        servername: domain,
        rejectUnauthorized: true,
        timeout: timeoutMs,
        headers: {
          Host: domain,
          Accept: 'text/plain',
          'User-Agent': 'ProjectSentinel-AssetVerify/1.0',
        },
        // Pin the already-validated IP address to eliminate DNS rebinding TOCTOU
        lookup: (_hostname, _opts, callback) => {
          callback(null, pinnedAddress, pinnedFamily);
        },
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        const rawLength = res.headers['content-length'];
        const contentLength =
          typeof rawLength === 'string' && rawLength.trim().length > 0 ? Number(rawLength) : null;

        if (statusCode !== 200) {
          res.resume();
          finishResolve({ statusCode, contentLength, body: '' });
          return;
        }

        if (contentLength !== null && Number.isFinite(contentLength) && contentLength > maxBytes) {
          res.destroy();
          finishResolve({ statusCode, contentLength, body: '', exceededMaxBytes: true });
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        res.on('data', (chunk: Buffer | string) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.byteLength;
          if (totalBytes > maxBytes) {
            res.destroy();
            finishResolve({ statusCode, contentLength, body: '', exceededMaxBytes: true });
            return;
          }
          chunks.push(buf);
        });

        res.on('end', () => {
          finishResolve({
            statusCode,
            contentLength,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });

        res.on('error', (err) => finishReject(err));
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error('HTTP verification request timed out.'));
    });
    req.on('error', (err) => finishReject(err));
    req.end();
  });

export interface NodeAssetVerificationProberDeps {
  dnsLookup?: DnsLookupFn;
  dnsResolveTxt?: DnsResolveTxtFn;
  pinnedHttpsGet?: PinnedHttpsGetFn;
}

export function createAssetVerificationProber(
  deps: NodeAssetVerificationProberDeps = {},
): AssetVerificationProberPort {
  const dnsLookup = deps.dnsLookup ?? defaultDnsLookup;
  const dnsResolveTxt = deps.dnsResolveTxt ?? defaultResolveTxt;
  const pinnedHttpsGet = deps.pinnedHttpsGet ?? defaultPinnedHttpsGet;

  return {
    async checkDnsTxt(domain: string, expectedToken: string): Promise<AssetProbeResult> {
      const hosts = [buildDnsTxtRecordHost(domain), domain];
      for (const host of hosts) {
        try {
          const records = await withTimeout(
            dnsResolveTxt(host),
            PROBE_TIMEOUT_MS,
            `DNS TXT lookup timed out for ${host}`,
          );
          const flat = records.map((chunks) => chunks.join('').trim());
          if (flat.some((entry) => entry === expectedToken)) {
            return { verified: true, detail: `Matched TXT record at ${host}.` };
          }
        } catch {
          // Continue checking fallback host; avoid leaking internal DNS error details
        }
      }
      return {
        verified: false,
        detail: `Expected TXT record not found at ${buildDnsTxtRecordHost(domain)} or ${domain}.`,
      };
    },

    async checkHttpFile(domain: string, expectedToken: string): Promise<AssetProbeResult> {
      let addresses: ResolvedAddress[];
      try {
        addresses = await withTimeout(
          dnsLookup(domain),
          PROBE_TIMEOUT_MS,
          `DNS resolution timed out for ${domain}`,
        );
      } catch {
        return { verified: false, detail: `Unable to resolve host ${domain}.` };
      }

      if (addresses.length === 0) {
        return { verified: false, detail: `No IP addresses resolved for ${domain}.` };
      }

      // Strict SSRF check: EVERY resolved address must be globally routable (public)
      if (addresses.some((entry) => isPrivateOrReservedIp(entry.address))) {
        return {
          verified: false,
          detail: 'Blocked HTTP verification: host resolves to a private or reserved IP address.',
        };
      }

      const pinned = addresses[0]!;
      const targetUrl = buildHttpVerificationUrl(domain);
      try {
        const response = await pinnedHttpsGet({
          domain,
          pinnedAddress: pinned.address,
          pinnedFamily: pinned.family,
          path: HTTP_VERIFICATION_PATH,
          timeoutMs: PROBE_TIMEOUT_MS,
          maxBytes: MAX_HTTP_BODY_BYTES,
        });

        if (response.statusCode >= 300 && response.statusCode < 400) {
          return {
            verified: false,
            detail: `HTTP verification blocked redirect (${response.statusCode}) from ${targetUrl}.`,
          };
        }

        if (response.statusCode !== 200) {
          return {
            verified: false,
            detail: `HTTP verification returned status ${response.statusCode} from ${targetUrl}.`,
          };
        }

        if (response.exceededMaxBytes) {
          return {
            verified: false,
            detail: `HTTP verification file exceeded ${MAX_HTTP_BODY_BYTES} bytes.`,
          };
        }

        if (matchesExactLine(response.body, expectedToken)) {
          return { verified: true, detail: `Matched verification token at ${targetUrl}.` };
        }
        return {
          verified: false,
          detail: `Verification token not found in ${targetUrl}.`,
        };
      } catch {
        return {
          verified: false,
          detail: `HTTP verification request failed for ${targetUrl}.`,
        };
      }
    },
  };
}

@Injectable()
export class NodeAssetVerificationProber implements AssetVerificationProberPort {
  private readonly prober = createAssetVerificationProber();

  checkDnsTxt(domain: string, expectedToken: string): Promise<AssetProbeResult> {
    return this.prober.checkDnsTxt(domain, expectedToken);
  }

  checkHttpFile(domain: string, expectedToken: string): Promise<AssetProbeResult> {
    return this.prober.checkHttpFile(domain, expectedToken);
  }
}
