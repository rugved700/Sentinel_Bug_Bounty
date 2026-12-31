import { createAssetVerificationProber } from './asset-verification-prober.port';

describe('NodeAssetVerificationProber SSRF & DNS-rebinding protections', () => {
  it('blocks private, metadata, IPv6 loopback, and mixed public+private resolutions without sending HTTP requests', async () => {
    const cases: Array<Array<{ address: string; family: number }>> = [
      [{ address: '127.0.0.1', family: 4 }],
      [{ address: '169.254.169.254', family: 4 }],
      [{ address: '::1', family: 6 }],
      [
        { address: '93.184.216.34', family: 4 },
        { address: '10.0.0.5', family: 4 },
      ],
    ];

    for (const addresses of cases) {
      const pinnedHttpsGet = jest.fn();
      const prober = createAssetVerificationProber({
        dnsLookup: async () => addresses,
        pinnedHttpsGet,
      });

      const result = await prober.checkHttpFile('target.example.com', 'sentinel-verify=abc123');
      expect(result.verified).toBe(false);
      expect(result.detail).toMatch(/private or reserved/i);
      expect(pinnedHttpsGet).not.toHaveBeenCalled();
    }
  });

  it('pins the validated public IP address and rejects redirects, non-200, oversized bodies, and mismatches', async () => {
    const pinnedHttpsGet = jest.fn().mockResolvedValueOnce({
      statusCode: 200,
      contentLength: 23,
      body: '  sentinel-verify=abc123  \n',
    });

    const prober = createAssetVerificationProber({
      dnsLookup: async () => [{ address: '93.184.216.34', family: 4 }],
      pinnedHttpsGet,
    });

    const ok = await prober.checkHttpFile('target.example.com', 'sentinel-verify=abc123');
    expect(ok.verified).toBe(true);
    expect(pinnedHttpsGet).toHaveBeenCalledWith(
      expect.objectContaining({
        domain: 'target.example.com',
        pinnedAddress: '93.184.216.34',
        pinnedFamily: 4,
        path: '/.well-known/sentinel-verification.txt',
        maxBytes: 4096,
      }),
    );

    // 302 redirect rejected
    pinnedHttpsGet.mockResolvedValueOnce({ statusCode: 302, contentLength: 0, body: '' });
    const redir = await prober.checkHttpFile('target.example.com', 'sentinel-verify=abc123');
    expect(redir.verified).toBe(false);
    expect(redir.detail).toMatch(/redirect/i);

    // Non-200 rejected
    pinnedHttpsGet.mockResolvedValueOnce({ statusCode: 404, contentLength: 0, body: '' });
    const notFound = await prober.checkHttpFile('target.example.com', 'sentinel-verify=abc123');
    expect(notFound.verified).toBe(false);

    // Oversized body rejected
    pinnedHttpsGet.mockResolvedValueOnce({
      statusCode: 200,
      contentLength: 5000,
      body: '',
      exceededMaxBytes: true,
    });
    const tooBig = await prober.checkHttpFile('target.example.com', 'sentinel-verify=abc123');
    expect(tooBig.verified).toBe(false);
    expect(tooBig.detail).toMatch(/4096 bytes/i);

    // Token mismatch rejected
    pinnedHttpsGet.mockResolvedValueOnce({
      statusCode: 200,
      contentLength: 30,
      body: 'sentinel-verify=different-token',
    });
    const mismatch = await prober.checkHttpFile('target.example.com', 'sentinel-verify=abc123');
    expect(mismatch.verified).toBe(false);
  });

  it('matches chunked DNS TXT records across _sentinel-verify host', async () => {
    const prober = createAssetVerificationProber({
      dnsResolveTxt: async (host) => {
        if (host === '_sentinel-verify.target.example.com') {
          return [['sentinel-verify=', 'abc123']];
        }
        return [];
      },
    });

    const ok = await prober.checkDnsTxt('target.example.com', 'sentinel-verify=abc123');
    expect(ok.verified).toBe(true);

    const miss = await prober.checkDnsTxt('target.example.com', 'sentinel-verify=wrong');
    expect(miss.verified).toBe(false);
  });
});
