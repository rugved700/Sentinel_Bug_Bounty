import { URL } from 'node:url';

/** @type {import('next').NextConfig} */
function getApiOrigin() {
  const raw = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
  try {
    return new URL(raw).origin;
  } catch {
    return 'http://localhost:4000';
  }
}

const isProd = process.env.NODE_ENV === 'production';
const apiOrigin = getApiOrigin();
const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin}${isProd ? '' : ' ws: wss:'}`,
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];
if (isProd && apiOrigin.startsWith('https://')) {
  cspDirectives.push('upgrade-insecure-requests');
}

const nextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@sentinel/contracts', '@sentinel/domain', '@sentinel/ui'],
  experimental: {
    optimizePackageImports: ['lucide-react', '@sentinel/ui'],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
          {
            key: 'Content-Security-Policy',
            value: cspDirectives.join('; '),
          },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
