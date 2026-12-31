'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  MyResearcherProfileResponse,
  PrivateResearcherProfileDto,
} from '@sentinel/contracts';
import { ApiError, apiRequest } from '../lib/api-client';
import {
  hasControlChars,
  isRenderableHttpsUrl,
  isSafeEmailInput,
  isValidCountryCode,
  isValidResearcherHandle,
  normalizeCountryCode,
  normalizeEmail,
  normalizeResearcherHandle,
} from '../lib/input-security';
import { useAuth } from './auth-provider';

export type ResearcherBanner = { tone: 'success' | 'error' | 'info' | 'warning'; message: string } | null;

export interface ResearcherFormState {
  handle: string;
  displayName: string;
  bio: string;
  websiteUrl: string;
  isPublic: boolean;
  legalName: string;
  countryCode: string;
  payoutContactEmail: string;
  taxResidenceNote: string;
}

const EMPTY_FORM: ResearcherFormState = {
  handle: '',
  displayName: '',
  bio: '',
  websiteUrl: '',
  isPublic: true,
  legalName: '',
  countryCode: '',
  payoutContactEmail: '',
  taxResidenceNote: '',
};

interface ResearcherContextValue {
  profile: PrivateResearcherProfileDto | null;
  form: ResearcherFormState;
  setForm: React.Dispatch<React.SetStateAction<ResearcherFormState>>;
  loadingProfile: boolean;
  busy: boolean;
  banner: ResearcherBanner;
  setBanner: (banner: ResearcherBanner) => void;
  saveProfile: (override?: Partial<ResearcherFormState>) => Promise<void>;
  reloadProfile: () => Promise<void>;
}

const ResearcherContext = createContext<ResearcherContextValue | null>(null);

export function ResearcherProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<PrivateResearcherProfileDto | null>(null);
  const [form, setForm] = useState<ResearcherFormState>(EMPTY_FORM);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<ResearcherBanner>(null);

  const reloadProfile = useCallback(async () => {
    if (!user?.id) {
      setProfile(null);
      setForm(EMPTY_FORM);
      setBanner(null);
      return;
    }
    setLoadingProfile(true);
    try {
      const data = await apiRequest<MyResearcherProfileResponse>('/researchers/me/profile');
      if (!data.profile) {
        setProfile(null);
        setForm(EMPTY_FORM);
        return;
      }
      const p = data.profile;
      setProfile(p);
      setForm({
        handle: p.handle,
        displayName: p.displayName,
        bio: p.bio,
        websiteUrl: p.websiteUrl ?? '',
        isPublic: p.isPublic,
        legalName: p.legalName ?? '',
        countryCode: p.countryCode ?? '',
        payoutContactEmail: p.payoutContactEmail ?? '',
        taxResidenceNote: p.taxResidenceNote ?? '',
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setBanner({ tone: 'error', message: err.message });
      }
    } finally {
      setLoadingProfile(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void reloadProfile();
  }, [reloadProfile]);

  const saveProfile = useCallback(
    async (override?: Partial<ResearcherFormState>) => {
      const next = { ...form, ...override };
      const normalizedHandle = normalizeResearcherHandle(next.handle);
      if (!normalizedHandle || !next.displayName.trim()) {
        setBanner({
          tone: 'error',
          message: 'Set your handle and display name in Overview & Public Profile first.',
        });
        return;
      }
      if (!isValidResearcherHandle(normalizedHandle)) {
        setBanner({
          tone: 'error',
          message:
            'Handle must be 3–40 lowercase letters, numbers, hyphens, or underscores (no double separators or reserved names).',
        });
        return;
      }
      if (hasControlChars(next.displayName, false) || hasControlChars(next.bio, true)) {
        setBanner({
          tone: 'error',
          message: 'Display name or bio contains invalid control characters.',
        });
        return;
      }
      const trimmedWebsite = next.websiteUrl.trim();
      if (trimmedWebsite && !isRenderableHttpsUrl(trimmedWebsite)) {
        setBanner({
          tone: 'error',
          message: 'Website URL must be a valid public https:// URL without credentials.',
        });
        return;
      }
      const trimmedCountry = next.countryCode.trim();
      const normalizedCountry = trimmedCountry ? normalizeCountryCode(trimmedCountry) : '';
      if (normalizedCountry && !isValidCountryCode(normalizedCountry)) {
        setBanner({
          tone: 'error',
          message: 'Country code must be a 2-letter ISO code (e.g., IN, US).',
        });
        return;
      }
      const trimmedPayoutEmail = next.payoutContactEmail.trim();
      if (trimmedPayoutEmail && !isSafeEmailInput(trimmedPayoutEmail)) {
        setBanner({
          tone: 'error',
          message: 'Enter a valid payout contact email address.',
        });
        return;
      }
      if (hasControlChars(next.legalName, false) || hasControlChars(next.taxResidenceNote, false)) {
        setBanner({
          tone: 'error',
          message: 'Private identity fields contain invalid control characters.',
        });
        return;
      }
      setBusy(true);
      setBanner(null);
      try {
        const saved = await apiRequest<PrivateResearcherProfileDto>('/researchers/me/profile', {
          method: 'PUT',
          body: {
            handle: normalizedHandle,
            displayName: next.displayName.trim(),
            bio: next.bio.trim(),
            websiteUrl: trimmedWebsite || null,
            isPublic: next.isPublic,
            legalName: next.legalName.trim() || null,
            countryCode: normalizedCountry || null,
            payoutContactEmail: trimmedPayoutEmail ? normalizeEmail(trimmedPayoutEmail) : null,
            taxResidenceNote: next.taxResidenceNote.trim() || null,
          },
        });
        setProfile(saved);
        setForm({
          handle: saved.handle,
          displayName: saved.displayName,
          bio: saved.bio,
          websiteUrl: saved.websiteUrl ?? '',
          isPublic: saved.isPublic,
          legalName: saved.legalName ?? '',
          countryCode: saved.countryCode ?? '',
          payoutContactEmail: saved.payoutContactEmail ?? '',
          taxResidenceNote: saved.taxResidenceNote ?? '',
        });
        setBanner({ tone: 'success', message: `Saved researcher profile @${saved.handle}.` });
      } catch (err) {
        setBanner({
          tone: 'error',
          message: err instanceof ApiError ? err.message : 'Unable to save profile.',
        });
      } finally {
        setBusy(false);
      }
    },
    [form],
  );

  return (
    <ResearcherContext.Provider
      value={{
        profile,
        form,
        setForm,
        loadingProfile,
        busy,
        banner,
        setBanner,
        saveProfile,
        reloadProfile,
      }}
    >
      {children}
    </ResearcherContext.Provider>
  );
}

export function useResearcher(): ResearcherContextValue {
  const ctx = useContext(ResearcherContext);
  if (!ctx) {
    throw new Error('useResearcher must be used inside ResearcherProvider.');
  }
  return ctx;
}
