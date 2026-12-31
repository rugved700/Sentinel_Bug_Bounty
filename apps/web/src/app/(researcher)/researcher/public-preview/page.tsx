'use client';

import React, { useEffect, useId, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { PublicResearcherProfileDto } from '@sentinel/contracts';
import {
  AlertBanner,
  Button,
  EmptyState,
  Input,
  Label,
  PageHeader,
  SectionCard,
  SkeletonCard,
  StatusBadge,
} from '@sentinel/ui';
import { ApiError, apiRequest } from '../../../../lib/api-client';
import {
  isRenderableHttpsUrl,
  isValidResearcherHandle,
  normalizeResearcherHandle,
} from '../../../../lib/input-security';
import { useResearcher } from '../../../../components/researcher-provider';

export default function ResearcherPublicPreviewPage() {
  const { profile } = useResearcher();
  const [lookupHandle, setLookupHandle] = useState('');
  const [publicPreview, setPublicPreview] = useState<PublicResearcherProfileDto | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lookupHeadingId = useId();

  useEffect(() => {
    if (profile?.handle && !lookupHandle) {
      setLookupHandle(profile.handle);
    }
  }, [profile?.handle, lookupHandle]);

  async function handleLookupPublicProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeResearcherHandle(lookupHandle);
    if (!isValidResearcherHandle(normalized)) {
      setLookupError(
        'Enter a valid researcher handle (3–40 lowercase letters, numbers, hyphens, or underscores; reserved handles excluded).',
      );
      setPublicPreview(null);
      return;
    }
    setBusy(true);
    setLookupError(null);
    setPublicPreview(null);
    try {
      const data = await apiRequest<PublicResearcherProfileDto>(
        `/researchers/public/${encodeURIComponent(normalized)}`,
      );
      setPublicPreview(data);
    } catch (err) {
      setLookupError(
        err instanceof ApiError ? err.message : 'Unable to load public researcher profile.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        badge={{ label: 'Unauthenticated View Check', tone: 'info' }}
        title="Public Profile Lookup"
        description="Inspect the exact response returned by GET /api/v1/researchers/public/:handle. Hidden and nonexistent handles return identical 404 responses."
      />

      <SectionCard
        title="Look up handle"
        description="Verify that no private identity fields ever appear in public API responses."
      >
        <form
          onSubmit={handleLookupPublicProfile}
          aria-labelledby={lookupHeadingId}
          className="flex flex-wrap items-end gap-3"
        >
          <h3 id={lookupHeadingId} className="sr-only">
            Public profile lookup form
          </h3>
          <div className="min-w-[240px] flex-1 space-y-1">
            <Label htmlFor="lookup-handle">Researcher handle</Label>
            <Input
              id="lookup-handle"
              name="handle"
              type="text"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              minLength={3}
              maxLength={40}
              required
              value={lookupHandle}
              onChange={(e) => setLookupHandle(e.target.value)}
              className="font-mono"
            />
          </div>
          <Button type="submit" variant="outline" loading={busy}>
            <Search className="h-4 w-4" aria-hidden="true" />
            Preview public profile
          </Button>
        </form>
      </SectionCard>

      {busy ? <SkeletonCard label="Fetching public researcher profile…" /> : null}

      {lookupError ? <AlertBanner tone="error">{lookupError}</AlertBanner> : null}

      {!busy && !lookupError && !publicPreview ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No profile loaded yet"
          description='Enter a researcher handle above and click "Preview public profile" to inspect the allowlisted public response.'
        />
      ) : null}

      {publicPreview ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            title={publicPreview.displayName}
            description={`@${publicPreview.handle}`}
            actions={<StatusBadge label="Public Card" tone="success" />}
          >
            <div className="space-y-3 text-sm text-foreground">
              <p>{publicPreview.bio || 'No bio provided.'}</p>
              {publicPreview.websiteUrl ? (
                isRenderableHttpsUrl(publicPreview.websiteUrl) ? (
                  <a
                    href={publicPreview.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    referrerPolicy="no-referrer"
                    className="inline-flex items-center gap-1.5 font-medium text-link hover:text-link-hover hover:underline"
                  >
                    {publicPreview.websiteUrl}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <p className="text-xs text-muted">Blocked unsafe URL</p>
                )
              ) : (
                <p className="text-xs text-muted">No website URL provided.</p>
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Raw Public JSON Response"
            description="Only explicitly allowlisted public fields are returned."
          >
            <pre className="overflow-x-auto rounded-[14px] border border-slate-300/80 bg-white/90 p-4 font-mono text-xs text-foreground">
              {JSON.stringify(publicPreview, null, 2)}
            </pre>
          </SectionCard>
        </div>
      ) : null}
    </div>
  );
}
