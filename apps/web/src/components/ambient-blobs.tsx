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
    className: 'blob-shape blob-teal',
    style: { width: 680, height: 600, right: -140, top: '-2%' },
  },
  {
    className: 'blob-shape blob-blue',
    style: { width: 460, height: 460, right: '24%', top: '6%' },
  },
  {
    className: 'blob-shape blob-lavender',
    style: { width: 540, height: 600, left: -210, top: '11%' },
  },
  {
    className: 'blob-shape blob-sky',
    style: { width: 500, height: 500, right: -130, top: '19%' },
  },
  {
    className: 'blob-shape blob-blue',
    style: { width: 560, height: 460, left: '6%', top: '33%' },
  },
  {
    className: 'blob-shape blob-teal',
    style: { width: 480, height: 480, right: '2%', top: '43%' },
  },
  {
    className: 'blob-shape blob-lavender',
    style: { width: 540, height: 520, left: -140, top: '55%' },
  },
  {
    className: 'blob-shape blob-sky',
    style: { width: 520, height: 440, right: '1%', top: '67%' },
  },
  {
    className: 'blob-shape blob-blue',
    style: { width: 480, height: 480, left: '14%', top: '79%' },
  },
  {
    className: 'blob-shape blob-lavender',
    style: { width: 580, height: 460, right: -110, top: '90%' },
  },
];

const AUTH_BLOBS: BlobSpec[] = [
  {
    className: 'blob-shape blob-teal',
    style: { width: 620, height: 540, right: -160, top: -120 },
  },
  {
    className: 'blob-shape blob-lavender',
    style: { width: 520, height: 540, left: -180, top: 140 },
  },
  {
    className: 'blob-shape blob-sky',
    style: { width: 460, height: 440, right: '10%', bottom: -140 },
  },
];

const PORTAL_BLOBS: BlobSpec[] = [
  {
    className: 'blob-shape blob-blue',
    style: { width: 560, height: 480, right: -170, top: -130 },
  },
  {
    className: 'blob-shape blob-teal',
    style: { width: 480, height: 440, left: -160, bottom: -140 },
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
