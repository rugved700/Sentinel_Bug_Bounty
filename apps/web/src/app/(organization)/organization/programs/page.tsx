'use client';

import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  GitBranch,
  Globe,
  Layers,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import {
  AssetTypeDto,
  AssetVerificationMethodDto,
  AssetVerificationResultResponse,
  ProgramAssetDto,
  ProgramDto,
  ProgramPublishReadinessDto,
  ProgramVersionDto,
  ProgramVisibilityDto,
} from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  DataTableWrapper,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  Select,
  SkeletonList,
  StatusBadge,
  Tabs,
  Textarea,
  cn,
} from '@sentinel/ui';
import { ApiError, apiRequest, encodePathSegment } from '../../../../lib/api-client';
import {
  SAFE_SEARCH_MAX_LENGTH,
  hasControlChars,
  isValidAssetIdentifier,
  isValidProgramSlug,
  normalizeAssetIdentifier,
  normalizeProgramSlug,
} from '../../../../lib/input-security';
import { useAuth } from '../../../../components/auth-provider';
import { useOrganization } from '../../../../components/organization-provider';

function assetStatusTone(status: ProgramAssetDto['verificationStatus']) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'FAILED' || status === 'REVOKED') return 'danger' as const;
  if (status === 'PENDING_MANUAL_REVIEW') return 'info' as const;
  return 'warning' as const;
}

function programStatusTone(status: ProgramDto['status']) {
  if (status === 'PUBLISHED') return 'success' as const;
  if (status === 'CLOSED') return 'danger' as const;
  if (status === 'IN_REVIEW') return 'info' as const;
  return 'warning' as const;
}

function isDomainBacked(assetType: AssetTypeDto): boolean {
  return assetType === 'DOMAIN' || assetType === 'WEB_APP' || assetType === 'API';
}

export default function OrganizationProgramsPage() {
  const { user, loading } = useAuth();
  const {
    selectedOrgId,
    selectedOrg,
    programs,
    setPrograms,
    programsLoaded,
    loadingOrgs,
    banner,
    setBanner,
    busy,
    setBusy,
    ensureProgramsLoaded,
  } = useOrganization();

  const canManagePrograms =
    selectedOrg?.membershipRole === 'owner_admin' ||
    selectedOrg?.membershipRole === 'program_manager';

  const [programSearch, setProgramSearch] = useState('');
  const [programStatusFilter, setProgramStatusFilter] = useState<'ALL' | ProgramDto['status']>(
    'ALL',
  );
  const [assetSearch, setAssetSearch] = useState('');
  const [assetStatusFilter, setAssetStatusFilter] = useState<
    'ALL' | ProgramAssetDto['verificationStatus']
  >('ALL');

  const [selectedProgramId, setSelectedProgramId] = useState<string>('');
  const [activeTab, setActiveTab] = useState('assets');
  const [programAssets, setProgramAssets] = useState<ProgramAssetDto[]>([]);
  const [readiness, setReadiness] = useState<ProgramPublishReadinessDto | null>(null);
  const [programVersions, setProgramVersions] = useState<ProgramVersionDto[]>([]);
  const [loadedAssetsKey, setLoadedAssetsKey] = useState<string>('');
  const [loadedVersionsKey, setLoadedVersionsKey] = useState<string>('');
  const [loadedReadinessKey, setLoadedReadinessKey] = useState<string>('');

  const [programName, setProgramName] = useState('');
  const [programSlug, setProgramSlug] = useState('');
  const [programSummary, setProgramSummary] = useState('');
  const [programVisibility, setProgramVisibility] = useState<ProgramVisibilityDto>('PRIVATE');

  const [assetType, setAssetType] = useState<AssetTypeDto>('DOMAIN');
  const [assetIdentifier, setAssetIdentifier] = useState('');
  const [assetInScope, setAssetInScope] = useState(true);
  const [assetNotes, setAssetNotes] = useState('');
  const [manualProofNote, setManualProofNote] = useState('');

  const [verScopeSummary, setVerScopeSummary] = useState('');
  const [verExclusions, setVerExclusions] = useState('');
  const [verRules, setVerRules] = useState('');
  const [verSafeHarbor, setVerSafeHarbor] = useState('');
  const [verRewardPolicy, setVerRewardPolicy] = useState('');

  const [pendingConfirm, setPendingConfirm] = useState<{
    action: 'pause' | 'close';
    label: string;
    title: string;
    description: string;
  } | null>(null);

  const createProgramHeadingId = useId();
  const addAssetHeadingId = useId();
  const createVersionHeadingId = useId();
  const assetsCaptionId = useId();
  const versionsCaptionId = useId();

  useEffect(() => {
    if (user?.id && selectedOrgId) {
      void ensureProgramsLoaded(selectedOrgId);
    }
  }, [user?.id, selectedOrgId, ensureProgramsLoaded]);

  useEffect(() => {
    setProgramAssets([]);
    setReadiness(null);
    setProgramVersions([]);
    setLoadedAssetsKey('');
    setLoadedVersionsKey('');
    setLoadedReadinessKey('');
    setManualProofNote('');
    setVerScopeSummary('');
    setVerExclusions('');
    setVerRules('');
    setVerSafeHarbor('');
    setVerRewardPolicy('');
    setSelectedProgramId((prev) =>
      prev && programs.some((p) => p.id === prev) ? prev : (programs[0]?.id ?? ''),
    );
  }, [selectedOrgId, programs]);

  const loadAssets = useCallback(
    async (orgId: string, programId: string, force = false) => {
      const key = `${orgId}:${programId}`;
      if (!orgId || !programId || (!force && loadedAssetsKey === key)) return;
      try {
        const data = await apiRequest<{ items: ProgramAssetDto[] }>(
          `/organizations/${encodePathSegment(orgId)}/programs/${encodePathSegment(programId)}/assets`,
        );
        setProgramAssets(data.items);
        setLoadedAssetsKey(key);
      } catch (err) {
        setProgramAssets([]);
        if (err instanceof ApiError) {
          setBanner({ tone: 'error', message: err.message });
        }
      }
    },
    [loadedAssetsKey, setBanner],
  );

  const loadVersions = useCallback(
    async (orgId: string, programId: string, force = false) => {
      const key = `${orgId}:${programId}`;
      if (!orgId || !programId || (!force && loadedVersionsKey === key)) return;
      try {
        const data = await apiRequest<{ items: ProgramVersionDto[] }>(
          `/organizations/${encodePathSegment(orgId)}/programs/${encodePathSegment(programId)}/versions`,
        );
        setProgramVersions(data.items);
        setLoadedVersionsKey(key);
      } catch (err) {
        setProgramVersions([]);
        if (err instanceof ApiError) {
          setBanner({ tone: 'error', message: err.message });
        }
      }
    },
    [loadedVersionsKey, setBanner],
  );

  const loadReadiness = useCallback(
    async (orgId: string, programId: string, force = false) => {
      const key = `${orgId}:${programId}`;
      if (!orgId || !programId || (!force && loadedReadinessKey === key)) return;
      try {
        const data = await apiRequest<ProgramPublishReadinessDto>(
          `/organizations/${encodePathSegment(orgId)}/programs/${encodePathSegment(programId)}/publish-readiness`,
        );
        setReadiness(data);
        setLoadedReadinessKey(key);
      } catch (err) {
        setReadiness(null);
        if (err instanceof ApiError) {
          setBanner({ tone: 'error', message: err.message });
        }
      }
    },
    [loadedReadinessKey, setBanner],
  );

  // Lazy-load only the active tab for the selected program (avoids 3 parallel Neon RTTs on every switch)
  useEffect(() => {
    if (!user?.id || !selectedOrgId || !selectedProgramId) {
      return;
    }
    if (activeTab === 'assets') {
      void loadAssets(selectedOrgId, selectedProgramId);
    } else if (activeTab === 'versions') {
      void loadVersions(selectedOrgId, selectedProgramId);
    } else if (activeTab === 'lifecycle') {
      void loadReadiness(selectedOrgId, selectedProgramId);
    }
  }, [user?.id, selectedOrgId, selectedProgramId, activeTab, loadAssets, loadVersions, loadReadiness]);

  async function handleCreateProgram(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrgId || busy) return;
    const trimmedName = programName.trim();
    const normalizedSlug = normalizeProgramSlug(programSlug);
    const trimmedSummary = programSummary.trim();
    if (trimmedName.length < 3 || hasControlChars(trimmedName, false)) {
      setBanner({
        tone: 'error',
        message: 'Program name must be 3–120 printable characters.',
      });
      return;
    }
    if (!isValidProgramSlug(normalizedSlug)) {
      setBanner({
        tone: 'error',
        message: 'Program slug must be 3–63 lowercase letters, numbers, or single hyphens.',
      });
      return;
    }
    if (trimmedSummary && hasControlChars(trimmedSummary, true)) {
      setBanner({
        tone: 'error',
        message: 'Program summary contains invalid control characters.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const created = await apiRequest<ProgramDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/programs`,
        {
          method: 'POST',
          body: {
            name: trimmedName,
            slug: normalizedSlug,
            summary: trimmedSummary,
            visibility: programVisibility,
          },
        },
      );
      setProgramName('');
      setProgramSlug('');
      setProgramSummary('');
      await ensureProgramsLoaded(selectedOrgId, true);
      setSelectedProgramId(created.id);
      setBanner({ tone: 'success', message: `Created program draft "${created.name}".` });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to create program draft.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddAsset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrgId || !selectedProgramId || busy) return;
    const normalizedId = normalizeAssetIdentifier(assetType, assetIdentifier);
    if (!isValidAssetIdentifier(assetType, normalizedId)) {
      setBanner({
        tone: 'error',
        message:
          'Enter a valid asset identifier (public domain name for DOMAIN/WEB_APP/API, no IP literals or control chars).',
      });
      return;
    }
    if (hasControlChars(assetNotes, false)) {
      setBanner({
        tone: 'error',
        message: 'Asset notes contain invalid control characters.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const added = await apiRequest<ProgramAssetDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/programs/${encodePathSegment(selectedProgramId)}/assets`,
        {
          method: 'POST',
          body: {
            assetType,
            identifier: normalizedId,
            inScope: assetInScope,
            notes: assetNotes.trim(),
          },
        },
      );
      setAssetIdentifier('');
      setAssetNotes('');
      setLoadedReadinessKey('');
      await loadAssets(selectedOrgId, selectedProgramId, true);
      setBanner({
        tone: 'success',
        message: `Added ${added.assetType} asset "${added.identifier}" (UNVERIFIED).`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to add asset.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyAsset(assetId: string, method: AssetVerificationMethodDto) {
    if (!selectedOrgId || !selectedProgramId || busy) return;
    if (
      method === 'MANUAL_REVIEW' &&
      (manualProofNote.trim().length < 10 || hasControlChars(manualProofNote, false))
    ) {
      setBanner({
        tone: 'error',
        message:
          'Enter a printable manual review proof note (at least 10 characters) before submitting.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const res = await apiRequest<AssetVerificationResultResponse>(
        `/organizations/${encodePathSegment(selectedOrgId)}/programs/${encodePathSegment(selectedProgramId)}/assets/${encodePathSegment(assetId)}/verify`,
        {
          method: 'POST',
          body:
            method === 'MANUAL_REVIEW'
              ? { method, proofNote: manualProofNote.trim() }
              : { method },
        },
      );
      setLoadedReadinessKey('');
      await loadAssets(selectedOrgId, selectedProgramId, true);
      setBanner({
        tone: res.asset.verificationStatus === 'VERIFIED' ? 'success' : 'info',
        message: `${res.asset.identifier}: ${res.asset.verificationStatus} — ${res.attempt.detail}`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to verify asset.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRunPublishPreflight() {
    if (!selectedOrgId || !selectedProgramId || busy) return;
    setBusy(true);
    setBanner(null);
    try {
      const result = await apiRequest<ProgramPublishReadinessDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/programs/${encodePathSegment(selectedProgramId)}/publish-preflight`,
        { method: 'POST' },
      );
      setReadiness(result);
      setBanner({
        tone: 'success',
        message: 'Publish preflight passed: organization and all in-scope assets are verified.',
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Publish preflight failed.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateVersion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrgId || !selectedProgramId || busy) return;
    if (
      [verScopeSummary, verExclusions, verRules, verSafeHarbor, verRewardPolicy].some((field) =>
        hasControlChars(field, true),
      )
    ) {
      setBanner({
        tone: 'error',
        message: 'Version policy fields contain invalid control characters.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const created = await apiRequest<ProgramVersionDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/programs/${encodePathSegment(selectedProgramId)}/versions`,
        {
          method: 'POST',
          body: {
            scopeSummary: verScopeSummary,
            exclusions: verExclusions,
            rules: verRules,
            safeHarborText: verSafeHarbor,
            rewardPolicy: verRewardPolicy,
          },
        },
      );
      setVerScopeSummary('');
      setVerExclusions('');
      setVerRules('');
      setVerSafeHarbor('');
      setVerRewardPolicy('');
      setPrograms((prev) =>
        prev.map((program) =>
          program.id === selectedProgramId
            ? {
                ...program,
                activeVersionId: created.id,
                activeVersionNumber: created.versionNumber,
              }
            : program,
        ),
      );
      setLoadedReadinessKey('');
      await loadVersions(selectedOrgId, selectedProgramId, true);
      setBanner({
        tone: 'success',
        message: `Published immutable version v${created.versionNumber} (${created.scopeSnapshot.length} snapshotted assets).`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to create program version.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function executeLifecycleAction(
    action: 'submit-review' | 'publish' | 'pause' | 'close',
    label: string,
  ) {
    if (!selectedOrgId || !selectedProgramId || busy) return;
    setBusy(true);
    setBanner(null);
    try {
      const updated = await apiRequest<ProgramDto>(
        `/organizations/${encodePathSegment(selectedOrgId)}/programs/${encodePathSegment(selectedProgramId)}/${action}`,
        { method: 'POST' },
      );
      setPrograms((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setBanner({
        tone: 'success',
        message: `${label}: program "${updated.name}" is now ${updated.status}.`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : `Unable to ${label.toLowerCase()}.`,
      });
    } finally {
      setBusy(false);
      setPendingConfirm(null);
    }
  }

  const selectedProgram = programs.find((p) => p.id === selectedProgramId) ?? null;

  const filteredPrograms = useMemo(() => {
    const query = programSearch.trim().toLowerCase();
    return programs.filter((program) => {
      if (programStatusFilter !== 'ALL' && program.status !== programStatusFilter) return false;
      if (
        query &&
        !program.name.toLowerCase().includes(query) &&
        !program.slug.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [programs, programSearch, programStatusFilter]);

  const filteredAssets = useMemo(() => {
    const query = assetSearch.trim().toLowerCase();
    return programAssets.filter((asset) => {
      if (assetStatusFilter !== 'ALL' && asset.verificationStatus !== assetStatusFilter) {
        return false;
      }
      if (
        query &&
        !asset.identifier.toLowerCase().includes(query) &&
        !asset.assetType.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [programAssets, assetSearch, assetStatusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Verified Assets & Immutable Versions', tone: 'info' }}
        title="Programs & Assets"
        description="Configure program drafts, verify asset ownership (DNS TXT, IP-pinned HTTP file, or manual review), snapshot immutable rules versions, and control publication lifecycle."
      />

      {banner ? <AlertBanner tone={banner.tone}>{banner.message}</AlertBanner> : null}

      {loading || loadingOrgs ? (
        <SkeletonList rows={3} label="Loading programs…" />
      ) : !user ? (
        <SectionCard
          title="Sign in required"
          description="Log in to manage programs and asset verification."
        >
          <Link
            href="/login?next=/organization/programs"
            className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
          >
            Go to log in
          </Link>
        </SectionCard>
      ) : !selectedOrg ? (
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="No organization selected"
          description="Create or select an organization workspace in Overview before adding programs."
          action={
            <Link
              href="/organization"
              className="inline-flex min-h-[48px] items-center rounded-[14px] bg-accent px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-accent-hover"
            >
              Go to Overview
            </Link>
          }
        />
      ) : (
        <>
          {!canManagePrograms ? (
            <AlertBanner tone="info" title="Read-only program role">
              Your current role in <strong>{selectedOrg.name}</strong> is{' '}
              <span className="font-mono">{selectedOrg.membershipRole}</span>. Creating or editing
              programs, assets, immutable versions, and lifecycle transitions requires{' '}
              <span className="font-mono">owner_admin</span> or{' '}
              <span className="font-mono">program_manager</span>. The server enforces this check.
            </AlertBanner>
          ) : null}

          <div className="grid gap-6 xl:grid-cols-12">
            {canManagePrograms ? (
              <div className="xl:col-span-5">
                <SectionCard
                  title="Create Program Draft"
                  description="New programs start as private or public drafts until verified."
                  actions={<Plus className="h-4 w-4 text-muted" aria-hidden="true" />}
                >
                  <form
                    onSubmit={handleCreateProgram}
                    aria-labelledby={createProgramHeadingId}
                    className="space-y-3"
                  >
                    <h3 id={createProgramHeadingId} className="sr-only">
                      Create program draft form
                    </h3>
                    <div className="space-y-1">
                      <Label htmlFor="prog-name">Program name</Label>
                      <Input
                        id="prog-name"
                        name="name"
                        type="text"
                        required
                        minLength={3}
                        maxLength={120}
                        value={programName}
                        onChange={(e) => setProgramName(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="prog-slug">Slug</Label>
                        <Input
                          id="prog-slug"
                          name="slug"
                          type="text"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          required
                          minLength={3}
                          maxLength={63}
                          value={programSlug}
                          onChange={(e) => setProgramSlug(e.target.value)}
                          className="font-mono text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="prog-vis">Visibility</Label>
                        <Select
                          id="prog-vis"
                          name="visibility"
                          value={programVisibility}
                          onChange={(e) =>
                            setProgramVisibility(e.target.value as ProgramVisibilityDto)
                          }
                        >
                          <option value="PRIVATE">PRIVATE</option>
                          <option value="PUBLIC">PUBLIC</option>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Label htmlFor="prog-summary">Summary (optional)</Label>
                        <span className="font-mono text-xs text-muted">
                          {programSummary.length} / 500
                        </span>
                      </div>
                      <Textarea
                        id="prog-summary"
                        name="summary"
                        rows={2}
                        maxLength={500}
                        value={programSummary}
                        onChange={(e) => setProgramSummary(e.target.value)}
                      />
                    </div>
                    <Button type="submit" loading={busy}>
                      Create draft
                    </Button>
                  </form>
                </SectionCard>
              </div>
            ) : null}

            <div className={canManagePrograms ? 'xl:col-span-7' : 'xl:col-span-12'}>
              <SectionCard
                title={`Programs (${filteredPrograms.length}${filteredPrograms.length !== programs.length ? ` of ${programs.length}` : ''})`}
                description="Select a program to inspect assets, immutable scope versions, and lifecycle."
                actions={
                  programs.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor="program-search" className="sr-only">
                        Search programs
                      </Label>
                      <Input
                        id="program-search"
                        type="search"
                        placeholder="Filter name or slug…"
                        maxLength={SAFE_SEARCH_MAX_LENGTH}
                        value={programSearch}
                        onChange={(e) => setProgramSearch(e.target.value)}
                        className="min-h-[44px] w-44 text-xs sm:min-h-[38px]"
                      />
                      <Label htmlFor="program-status-filter" className="sr-only">
                        Filter by program status
                      </Label>
                      <Select
                        id="program-status-filter"
                        value={programStatusFilter}
                        onChange={(e) =>
                          setProgramStatusFilter(e.target.value as 'ALL' | ProgramDto['status'])
                        }
                        className="min-h-[44px] w-36 text-xs sm:min-h-[38px]"
                      >
                        <option value="ALL">All statuses</option>
                        <option value="DRAFT">DRAFT</option>
                        <option value="IN_REVIEW">IN_REVIEW</option>
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="PAUSED">PAUSED</option>
                        <option value="CLOSED">CLOSED</option>
                      </Select>
                    </div>
                  ) : undefined
                }
              >
                {!programsLoaded ? (
                  <SkeletonList rows={3} label="Loading programs…" />
                ) : filteredPrograms.length === 0 ? (
                  <EmptyState
                    icon={<Layers className="h-5 w-5" />}
                    title={programs.length === 0 ? 'No programs yet' : 'No matching programs'}
                    description={
                      programs.length === 0
                        ? canManagePrograms
                          ? 'Create your first program draft using the form to get started.'
                          : 'No programs are available in this workspace yet.'
                        : 'Clear or adjust the program search or status filter.'
                    }
                  />
                ) : (
                  <ul className="space-y-2">
                    {filteredPrograms.map((program) => {
                      const active = selectedProgramId === program.id;
                      return (
                        <li key={program.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedProgramId(program.id)}
                            className={cn(
                              'flex w-full flex-wrap items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-left transition-colors duration-150',
                              active
                                ? 'border-accent bg-accent-soft/75 ring-1 ring-accent/30'
                                : 'border-border/75 bg-white hover:border-accent/40 hover:bg-canvas/70',
                            )}
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-foreground">{program.name}</p>
                              <p className="font-mono text-xs text-muted">
                                {program.slug}
                                {program.activeVersionNumber
                                  ? ` · v${program.activeVersionNumber}`
                                  : ' · no version'}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <StatusBadge label={program.visibility} tone="info" />
                              <StatusBadge
                                label={program.status}
                                tone={programStatusTone(program.status)}
                              />
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </SectionCard>
            </div>
          </div>

          {selectedProgram ? (
            <SectionCard
              title={selectedProgram.name}
              description={`Program workspace · ${selectedProgram.slug}`}
              actions={
                <div className="flex flex-wrap gap-2">
                  <StatusBadge label={selectedProgram.visibility} tone="info" />
                  <StatusBadge
                    label={selectedProgram.status}
                    tone={programStatusTone(selectedProgram.status)}
                  />
                  <StatusBadge
                    label={
                      selectedProgram.activeVersionNumber
                        ? `Active v${selectedProgram.activeVersionNumber}`
                        : 'No version yet'
                    }
                    tone={selectedProgram.activeVersionNumber ? 'success' : 'neutral'}
                  />
                </div>
              }
            >
              <Tabs
                ariaLabel="Selected program sections"
                activeId={activeTab}
                onChange={setActiveTab}
                items={[
                  {
                    id: 'assets',
                    label: 'Assets & Verification',
                    icon: <Globe className="h-4 w-4" />,
                    badge:
                      loadedAssetsKey === `${selectedOrgId}:${selectedProgramId}`
                        ? programAssets.length
                        : undefined,
                  },
                  {
                    id: 'versions',
                    label: 'Immutable Versions',
                    icon: <GitBranch className="h-4 w-4" />,
                    badge:
                      loadedVersionsKey === `${selectedOrgId}:${selectedProgramId}`
                        ? programVersions.length
                        : undefined,
                  },
                  {
                    id: 'lifecycle',
                    label: 'Lifecycle & Readiness',
                    icon: <ShieldAlert className="h-4 w-4" />,
                  },
                ]}
              >
                {activeTab === 'assets' ? (
                  <div className="space-y-5 pt-2">
                    {canManagePrograms ? (
                      <>
                        <form
                          onSubmit={handleAddAsset}
                          aria-labelledby={addAssetHeadingId}
                          className="grid gap-3 rounded-[14px] border border-border/75 bg-canvas/60 p-4 md:grid-cols-12 md:items-end"
                        >
                          <h3
                            id={addAssetHeadingId}
                            className="text-sm font-semibold text-foreground md:col-span-12"
                          >
                            Add asset to program
                          </h3>
                          <div className="space-y-1 md:col-span-2">
                            <Label htmlFor="asset-type" className="text-xs">
                              Asset type
                            </Label>
                            <Select
                              id="asset-type"
                              name="assetType"
                              value={assetType}
                              onChange={(e) => setAssetType(e.target.value as AssetTypeDto)}
                            >
                              <option value="DOMAIN">DOMAIN</option>
                              <option value="WEB_APP">WEB_APP</option>
                              <option value="API">API</option>
                              <option value="MOBILE_APP">MOBILE_APP</option>
                              <option value="OTHER">OTHER</option>
                            </Select>
                          </div>
                          <div className="space-y-1 md:col-span-4">
                            <Label htmlFor="asset-id" className="text-xs">
                              Identifier (domain or app ID)
                            </Label>
                            <Input
                              id="asset-id"
                              name="identifier"
                              type="text"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              minLength={3}
                              maxLength={253}
                              required
                              value={assetIdentifier}
                              onChange={(e) => setAssetIdentifier(e.target.value)}
                              className="font-mono text-sm"
                            />
                          </div>
                          <div className="space-y-1 md:col-span-3">
                            <Label htmlFor="asset-notes" className="text-xs">
                              Notes (optional)
                            </Label>
                            <Input
                              id="asset-notes"
                              name="notes"
                              type="text"
                              maxLength={500}
                              value={assetNotes}
                              onChange={(e) => setAssetNotes(e.target.value)}
                            />
                          </div>
                          <div className="flex min-h-[44px] items-center gap-2 md:col-span-1">
                            <input
                              id="asset-in-scope"
                              type="checkbox"
                              checked={assetInScope}
                              onChange={(e) => setAssetInScope(e.target.checked)}
                              className="h-4 w-4 accent-accent"
                            />
                            <label
                              htmlFor="asset-in-scope"
                              className="cursor-pointer text-xs text-foreground"
                            >
                              In scope
                            </label>
                          </div>
                          <div className="md:col-span-2">
                            <Button type="submit" loading={busy} className="w-full">
                              Add asset
                            </Button>
                          </div>
                        </form>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="manual-asset-proof" className="text-xs">
                              Manual review proof note (required when requesting manual review,
                              10–500 chars)
                            </Label>
                            <span className="font-mono text-xs text-muted">
                              {manualProofNote.length} / 500
                            </span>
                          </div>
                          <Input
                            id="manual-asset-proof"
                            type="text"
                            maxLength={500}
                            value={manualProofNote}
                            onChange={(e) => setManualProofNote(e.target.value)}
                          />
                        </div>
                      </>
                    ) : null}

                    {programAssets.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Label htmlFor="asset-search" className="sr-only">
                          Filter assets
                        </Label>
                        <Input
                          id="asset-search"
                          type="search"
                          placeholder="Filter identifier or type…"
                          maxLength={SAFE_SEARCH_MAX_LENGTH}
                          value={assetSearch}
                          onChange={(e) => setAssetSearch(e.target.value)}
                          className="min-h-[44px] w-52 text-xs sm:min-h-[38px]"
                        />
                        <Label htmlFor="asset-status-filter" className="sr-only">
                          Filter by verification status
                        </Label>
                        <Select
                          id="asset-status-filter"
                          value={assetStatusFilter}
                          onChange={(e) =>
                            setAssetStatusFilter(
                              e.target.value as 'ALL' | ProgramAssetDto['verificationStatus'],
                            )
                          }
                          className="min-h-[44px] w-48 text-xs sm:min-h-[38px]"
                        >
                          <option value="ALL">All statuses</option>
                          <option value="VERIFIED">VERIFIED</option>
                          <option value="UNVERIFIED">UNVERIFIED</option>
                          <option value="PENDING_MANUAL_REVIEW">PENDING_MANUAL_REVIEW</option>
                          <option value="FAILED">FAILED</option>
                          <option value="REVOKED">REVOKED</option>
                        </Select>
                      </div>
                    ) : null}

                    {filteredAssets.length === 0 ? (
                      <EmptyState
                        icon={<Globe className="h-5 w-5" />}
                        title={
                          programAssets.length === 0 ? 'No assets added' : 'No matching assets'
                        }
                        description={
                          programAssets.length === 0
                            ? 'Add domains, web apps, APIs, or mobile apps above to start ownership verification.'
                            : 'Clear or adjust the asset search or verification status filter.'
                        }
                      />
                    ) : (
                      <DataTableWrapper
                        caption="Program assets and verification status"
                        captionId={assetsCaptionId}
                      >
                        <thead className="sticky top-0 z-10 bg-canvas text-xs uppercase text-muted">
                          <tr>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Asset
                            </th>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Scope
                            </th>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Status
                            </th>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Challenge / Record
                            </th>
                            {canManagePrograms ? (
                              <th scope="col" className="border-b border-border px-4 py-2.5">
                                Verify
                              </th>
                            ) : null}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {filteredAssets.map((asset) => (
                            <tr key={asset.id} className="align-top hover:bg-canvas/70">
                              <td data-label="Asset" className="px-4 py-3">
                                <div className="font-mono font-semibold text-foreground">
                                  {asset.identifier}
                                </div>
                                <div className="text-muted">{asset.assetType}</div>
                              </td>
                              <td data-label="Scope" className="px-4 py-3">
                                {asset.inScope ? 'In scope' : 'Out of scope'}
                              </td>
                              <td data-label="Status" className="px-4 py-3">
                                <StatusBadge
                                  label={asset.verificationStatus}
                                  tone={assetStatusTone(asset.verificationStatus)}
                                />
                              </td>
                              <td
                                data-label="Challenge / Record"
                                className="px-4 py-3"
                              >
                                <div className="space-y-0.5 rounded-[11px] border border-border bg-canvas/70 p-2.5 font-mono text-[11px] text-foreground">
                                  <div className="break-all">{asset.verificationToken}</div>
                                  {asset.dnsTxtHost ? (
                                    <div className="text-muted">TXT: {asset.dnsTxtHost}</div>
                                  ) : null}
                                  {asset.httpVerificationUrl ? (
                                    <div className="break-all text-muted">
                                      HTTP: {asset.httpVerificationUrl}
                                    </div>
                                  ) : null}
                                </div>
                              </td>
                              {canManagePrograms ? (
                                <td data-label="Verify" className="px-4 py-3">
                                  <div className="flex flex-wrap gap-1.5">
                                    {isDomainBacked(asset.assetType) ? (
                                      <>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          disabled={busy}
                                          onClick={() => handleVerifyAsset(asset.id, 'DNS_TXT')}
                                        >
                                          Check DNS TXT
                                          <span className="sr-only"> for {asset.identifier}</span>
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          disabled={busy}
                                          onClick={() => handleVerifyAsset(asset.id, 'HTTP_FILE')}
                                        >
                                          Check HTTP File
                                          <span className="sr-only"> for {asset.identifier}</span>
                                        </Button>
                                      </>
                                    ) : null}
                                    <Button
                                      size="sm"
                                      variant="warning"
                                      disabled={busy}
                                      onClick={() => handleVerifyAsset(asset.id, 'MANUAL_REVIEW')}
                                    >
                                      Manual Review
                                      <span className="sr-only"> for {asset.identifier}</span>
                                    </Button>
                                  </div>
                                </td>
                              ) : null}
                            </tr>
                          ))}
                        </tbody>
                      </DataTableWrapper>
                    )}
                  </div>
                ) : null}

                {activeTab === 'versions' ? (
                  <div className="space-y-6 pt-2">
                    {canManagePrograms ? (
                      <form
                        onSubmit={handleCreateVersion}
                        aria-labelledby={createVersionHeadingId}
                        className="space-y-5 rounded-[14px] border border-border/75 bg-canvas/60 p-4"
                      >
                        <div>
                          <h3
                            id={createVersionHeadingId}
                            className="text-sm font-semibold text-foreground"
                          >
                            Create new immutable scope &amp; rules version
                          </h3>
                          <p className="mt-0.5 text-xs text-muted">
                            Each text field requires 10–4000 characters. Saved versions cannot be
                            edited.
                          </p>
                        </div>

                        <fieldset className="grid gap-4 md:grid-cols-2">
                          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted md:col-span-2">
                            1. Scope &amp; exclusions
                          </legend>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <Label htmlFor="ver-scope" className="text-xs">
                                Scope summary
                              </Label>
                              <span className="font-mono text-xs text-muted">
                                {verScopeSummary.length} / 4000 (min 10)
                              </span>
                            </div>
                            <Textarea
                              id="ver-scope"
                              required
                              minLength={10}
                              maxLength={4000}
                              rows={2}
                              value={verScopeSummary}
                              onChange={(e) => setVerScopeSummary(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <Label htmlFor="ver-exclusions" className="text-xs">
                                Exclusions
                              </Label>
                              <span className="font-mono text-xs text-muted">
                                {verExclusions.length} / 4000 (min 10)
                              </span>
                            </div>
                            <Textarea
                              id="ver-exclusions"
                              required
                              minLength={10}
                              maxLength={4000}
                              rows={2}
                              value={verExclusions}
                              onChange={(e) => setVerExclusions(e.target.value)}
                            />
                          </div>
                        </fieldset>

                        <fieldset className="grid gap-4 border-t border-border pt-4 md:grid-cols-2">
                          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted md:col-span-2">
                            2. Rules &amp; safe harbor
                          </legend>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <Label htmlFor="ver-rules" className="text-xs">
                                Program rules
                              </Label>
                              <span className="font-mono text-xs text-muted">
                                {verRules.length} / 4000 (min 10)
                              </span>
                            </div>
                            <Textarea
                              id="ver-rules"
                              required
                              minLength={10}
                              maxLength={4000}
                              rows={2}
                              value={verRules}
                              onChange={(e) => setVerRules(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <Label htmlFor="ver-safeharbor" className="text-xs">
                                Safe harbor text
                              </Label>
                              <span className="font-mono text-xs text-muted">
                                {verSafeHarbor.length} / 4000 (min 10)
                              </span>
                            </div>
                            <Textarea
                              id="ver-safeharbor"
                              required
                              minLength={10}
                              maxLength={4000}
                              rows={2}
                              value={verSafeHarbor}
                              onChange={(e) => setVerSafeHarbor(e.target.value)}
                            />
                          </div>
                        </fieldset>

                        <fieldset className="space-y-1 border-t border-border pt-4">
                          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                            3. Reward policy
                          </legend>
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="ver-reward" className="text-xs">
                              Reward policy (decisions only; no payouts processed on platform)
                            </Label>
                            <span className="font-mono text-xs text-muted">
                              {verRewardPolicy.length} / 4000 (min 10)
                            </span>
                          </div>
                          <Textarea
                            id="ver-reward"
                            required
                            minLength={10}
                            maxLength={4000}
                            rows={2}
                            value={verRewardPolicy}
                            onChange={(e) => setVerRewardPolicy(e.target.value)}
                          />
                        </fieldset>

                        <div>
                          <Button type="submit" loading={busy}>
                            Save immutable version
                          </Button>
                        </div>
                      </form>
                    ) : null}

                    {programVersions.length === 0 ? (
                      <EmptyState
                        icon={<GitBranch className="h-5 w-5" />}
                        title="No immutable versions yet"
                        description="Create version v1 before submitting or publishing this program. Saved versions cannot be altered."
                      />
                    ) : (
                      <DataTableWrapper
                        caption="Immutable program scope and rules version history"
                        captionId={versionsCaptionId}
                      >
                        <thead className="sticky top-0 z-10 bg-canvas text-xs uppercase text-muted">
                          <tr>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Version
                            </th>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Snapshot
                            </th>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Scope summary
                            </th>
                            <th scope="col" className="border-b border-border px-4 py-2.5">
                              Created (UTC)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {programVersions.map((ver) => {
                            const isActive = ver.id === selectedProgram.activeVersionId;
                            return (
                              <tr
                                key={ver.id}
                                className={cn(isActive ? 'tint-peri' : 'hover:bg-canvas/70')}
                              >
                                <td
                                  data-label="Version"
                                  className="px-4 py-3 font-mono font-semibold text-foreground"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span>v{ver.versionNumber}</span>
                                    <StatusBadge
                                      label={isActive ? 'Active' : 'Read-only'}
                                      tone={isActive ? 'info' : 'neutral'}
                                    />
                                  </div>
                                </td>
                                <td data-label="Snapshot" className="px-4 py-3">
                                  {ver.scopeSnapshot.length} asset(s)
                                </td>
                                <td
                                  data-label="Scope summary"
                                  className="max-w-md px-4 py-3 text-foreground"
                                >
                                  {ver.scopeSummary}
                                </td>
                                <td
                                  data-label="Created (UTC)"
                                  className="px-4 py-3 font-mono text-muted"
                                >
                                  {ver.createdAt}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </DataTableWrapper>
                    )}
                  </div>
                ) : null}

                {activeTab === 'lifecycle' ? (
                  <div className="space-y-5 pt-2">
                    {selectedProgram.reviewDecisionReason ? (
                      <AlertBanner tone="info" title="Last Platform Operations review note">
                        {selectedProgram.reviewDecisionReason}
                      </AlertBanner>
                    ) : null}

                    <div className="space-y-3 rounded-[14px] border border-border/75 bg-canvas/60 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
                          <p className="text-sm font-semibold text-foreground">
                            Publish Readiness Gate
                          </p>
                        </div>
                        {canManagePrograms ? (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={busy}
                            onClick={handleRunPublishPreflight}
                          >
                            Run publish preflight
                          </Button>
                        ) : null}
                      </div>

                      {readiness ? (
                        <div className="space-y-2">
                          <StatusBadge
                            label={
                              readiness.publishable ? 'Ready for Publish' : 'Blocked from Publish'
                            }
                            tone={readiness.publishable ? 'success' : 'danger'}
                          />
                          {readiness.reasons.length > 0 ? (
                            <ul className="list-disc pl-5 text-xs text-rose-900">
                              {readiness.reasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-emerald-900">
                              Organization and all in-scope assets are verified.
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted">
                          Run publish preflight to verify organization status and all in-scope
                          assets.
                        </p>
                      )}
                    </div>

                    {canManagePrograms ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() => executeLifecycleAction('submit-review', 'Submit for review')}
                        >
                          Submit for review
                        </Button>
                        <Button
                          disabled={busy}
                          onClick={() => executeLifecycleAction('publish', 'Publish / Resume')}
                        >
                          Publish / Resume
                        </Button>
                        <Button
                          variant="warning"
                          disabled={busy}
                          onClick={() =>
                            setPendingConfirm({
                              action: 'pause',
                              label: 'Pause',
                              title: `Pause "${selectedProgram.name}"?`,
                              description:
                                'Pausing halts new program activity until resumed. You can resume this program later.',
                            })
                          }
                        >
                          Pause
                        </Button>
                        <Button
                          variant="dangerOutline"
                          disabled={busy}
                          onClick={() =>
                            setPendingConfirm({
                              action: 'close',
                              label: 'Close',
                              title: `Permanently close "${selectedProgram.name}"?`,
                              description:
                                'Closing a program is permanent and terminal. Closed programs cannot be reopened or verify assets again.',
                            })
                          }
                        >
                          Close program
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </Tabs>
            </SectionCard>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={pendingConfirm !== null}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.action === 'close' ? 'Close permanently' : 'Pause program'}
        tone={pendingConfirm?.action === 'close' ? 'danger' : 'warning'}
        busy={busy}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          if (pendingConfirm) {
            void executeLifecycleAction(pendingConfirm.action, pendingConfirm.label);
          }
        }}
      />
    </div>
  );
}
