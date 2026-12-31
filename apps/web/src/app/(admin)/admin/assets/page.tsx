'use client';

import React, { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { FileCheck2, RefreshCw, ShieldAlert } from 'lucide-react';
import { ProgramAssetDto } from '@sentinel/contracts';
import {
  Button,
  ConfirmDialog,
  DataTableWrapper,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  SkeletonCard,
  SkeletonList,
  StatusBadge,
} from '@sentinel/ui';
import { useAuth } from '../../../../components/auth-provider';
import { useAdmin } from '../../../../components/admin-provider';
import { SAFE_SEARCH_MAX_LENGTH } from '../../../../lib/input-security';

function assetStatusTone(status: ProgramAssetDto['verificationStatus']) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'FAILED' || status === 'REVOKED') return 'danger' as const;
  if (status === 'PENDING_MANUAL_REVIEW') return 'info' as const;
  return 'warning' as const;
}

export default function AdminAssetsPage() {
  const { user, loading } = useAuth();
  const { assets, busy, loadPendingAssets, decideAsset } = useAdmin();
  const [revokeTarget, setRevokeTarget] = useState<ProgramAssetDto | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const captionId = useId();

  const filteredAssets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return assets;
    return assets.filter(
      (asset) =>
        asset.identifier.toLowerCase().includes(query) ||
        asset.assetType.toLowerCase().includes(query),
    );
  }, [assets, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Manual Ownership Review', tone: 'info' }}
        title="Asset Verification Queue"
        description="Approve, fail, or revoke program assets submitted for manual ownership review."
      />

      {loading ? (
        <SkeletonCard label="Checking session…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in with a platform_operations account and verify TOTP MFA."
        >
          <Link
            href="/login?next=/admin/assets"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !user.isPlatformOperations ? (
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6" />}
          title="No permission"
          description="This queue requires the platform_operations role with verified MFA."
        />
      ) : (
        <SectionCard
          title={`Pending Assets (${filteredAssets.length})`}
          description="Loads assets currently in PENDING_MANUAL_REVIEW status."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {assets.length > 0 ? (
                <>
                  <Label htmlFor="admin-asset-search" className="sr-only">
                    Filter pending assets
                  </Label>
                  <Input
                    id="admin-asset-search"
                    type="search"
                    placeholder="Filter identifier or type…"
                    maxLength={SAFE_SEARCH_MAX_LENGTH}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="min-h-[44px] w-48 text-xs sm:min-h-[38px]"
                  />
                </>
              ) : null}
              <Button size="sm" loading={busy} onClick={loadPendingAssets}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Load pending assets
              </Button>
            </div>
          }
        >
          {busy && assets.length === 0 ? (
            <SkeletonList rows={3} label="Loading pending assets…" />
          ) : filteredAssets.length === 0 ? (
            <EmptyState
              icon={<FileCheck2 className="h-5 w-5" />}
              title={assets.length === 0 ? 'No pending assets loaded' : 'No matching assets'}
              description={
                assets.length === 0
                  ? 'Enter a recorded reason above and click "Load pending assets".'
                  : 'Clear or adjust the search filter.'
              }
            />
          ) : (
            <DataTableWrapper
              caption="Program assets awaiting manual verification"
              captionId={captionId}
            >
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-muted">
                <tr>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Asset
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Proof note
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Status
                  </th>
                  <th scope="col" className="border-b border-border px-4 py-2.5">
                    Decision
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAssets.map((asset) => (
                  <tr key={asset.id} className="align-top hover:bg-slate-50/70">
                    <td data-label="Asset" className="px-4 py-3">
                      <div className="font-mono text-xs font-semibold text-foreground">
                        {asset.identifier}
                      </div>
                      <div className="text-xs text-muted">{asset.assetType}</div>
                    </td>
                    <td
                      data-label="Proof note"
                      className="max-w-xs px-4 py-3 text-xs text-foreground"
                    >
                      {asset.verificationProofNote ?? 'No proof note submitted'}
                    </td>
                    <td data-label="Status" className="px-4 py-3">
                      <StatusBadge
                        label={asset.verificationStatus}
                        tone={assetStatusTone(asset.verificationStatus)}
                      />
                    </td>
                    <td data-label="Decision" className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="success"
                          disabled={busy}
                          onClick={() => decideAsset(asset.id, 'VERIFIED')}
                        >
                          Verify {asset.identifier}
                        </Button>
                        <Button
                          size="sm"
                          variant="warning"
                          disabled={busy}
                          onClick={() => decideAsset(asset.id, 'FAILED')}
                        >
                          Fail {asset.identifier}
                        </Button>
                        <Button
                          size="sm"
                          variant="dangerOutline"
                          disabled={busy}
                          onClick={() => setRevokeTarget(asset)}
                        >
                          Revoke {asset.identifier}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTableWrapper>
          )}
        </SectionCard>
      )}

      <ConfirmDialog
        open={revokeTarget !== null}
        title={revokeTarget ? `Revoke asset "${revokeTarget.identifier}"?` : 'Revoke asset?'}
        description="Revoking marks this asset unverified and blocks publishing or activating new live program versions that include it in scope."
        confirmLabel="Revoke asset"
        tone="danger"
        busy={busy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) {
            const id = revokeTarget.id;
            setRevokeTarget(null);
            void decideAsset(id, 'REVOKED');
          }
        }}
      />
    </div>
  );
}
