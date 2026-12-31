import React from 'react';

export interface AmbientBlobsProps {
  variant?: 'public' | 'auth' | 'portal';
}

interface BlobSpec {
  className: string;
  style: React.CSSProperties;
}

const PUBLIC_BLOBS: BlobSpec[] = [
  {
    className: 'blob-drift bg-blob-mint',
    style: { width: 520, height: 440, borderRadius: '42% 58% 60% 40%', right: -90, top: '-1%' },
  },
  {
    className: 'blob-drift bg-blob-blue',
    style: { width: 320, height: 320, borderRadius: '50%', right: '28%', top: '7%' },
  },
  {
    className: 'blob-drift bg-blob-lilac',
    style: { width: 380, height: 460, borderRadius: '60% 40%', left: -160, top: '12%' },
  },
  {
    className: 'blob-drift bg-blob-sand',
    style: { width: 360, height: 360, borderRadius: '45% 55%', right: -80, top: '20%' },
  },
  {
    className: 'blob-drift bg-blob-blue',
    style: { width: 420, height: 320, borderRadius: '55% 45%', left: '10%', top: '34%' },
  },
  {
    className: 'blob-drift bg-blob-mint',
    style: { width: 340, height: 340, borderRadius: '50%', right: '6%', top: '44%' },
  },
  {
    className: 'blob-drift bg-blob-lilac',
    style: { width: 400, height: 380, borderRadius: '40% 60%', left: -90, top: '56%' },
  },
  {
    className: 'blob-drift bg-blob-sand',
    style: { width: 380, height: 320, borderRadius: '50%', right: '4%', top: '68%' },
  },
  {
    className: 'blob-drift bg-blob-blue',
    style: { width: 340, height: 340, borderRadius: '60% 40%', left: '18%', top: '80%' },
  },
  {
    className: 'blob-drift bg-blob-lilac',
    style: { width: 440, height: 340, borderRadius: '50%', right: -60, top: '91%' },
  },
];

const AUTH_BLOBS: BlobSpec[] = [
  {
    className: 'blob-drift bg-blob-mint',
    style: { width: 460, height: 380, borderRadius: '42% 58% 60% 40%', right: -100, top: -80 },
  },
  {
    className: 'blob-drift bg-blob-lilac',
    style: { width: 380, height: 400, borderRadius: '60% 40%', left: -120, top: 180 },
  },
  {
    className: 'blob-drift bg-blob-sand',
    style: { width: 320, height: 300, borderRadius: '50%', right: '14%', bottom: -100 },
  },
];

const PORTAL_BLOBS: BlobSpec[] = [
  {
    className: 'blob-static bg-blob-blue',
    style: { width: 420, height: 360, borderRadius: '45% 55%', right: -120, top: -90 },
  },
  {
    className: 'blob-static bg-blob-mint',
    style: { width: 360, height: 320, borderRadius: '55% 45%', left: -110, bottom: -100 },
  },
];

const BLOBS_BY_VARIANT: Record<NonNullable<AmbientBlobsProps['variant']>, BlobSpec[]> = {
  public: PUBLIC_BLOBS,
  auth: AUTH_BLOBS,
  portal: PORTAL_BLOBS,
};

export function AmbientBlobs({ variant = 'public' }: AmbientBlobsProps) {
  const blobs = BLOBS_BY_VARIANT[variant];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {blobs.map((blob, index) => (
        <div
          key={`${variant}-${index}`}
          className={`absolute ${blob.className}`}
          style={blob.style}
        />
      ))}
    </div>
  );
}
