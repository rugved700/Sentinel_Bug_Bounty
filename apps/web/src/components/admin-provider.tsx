'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AdminAssetListResponse,
  AdminAssetVerificationDecisionDto,
  AdminOrganizationListResponse,
  AdminProgramListResponse,
  AdminProgramReviewDecisionDto,
  AuditEventDto,
  AuditEventListResponse,
  OrganizationDto,
  OrganizationVerificationStatusDto,
  ProgramAssetDto,
  ProgramDto,
} from '@sentinel/contracts';
import { ApiError, apiRequest, encodePathSegment } from '../lib/api-client';
import { hasControlChars } from '../lib/input-security';
import { useAuth } from './auth-provider';

export type AdminBanner = { tone: 'success' | 'error' | 'info' | 'warning'; message: string } | null;

interface AdminContextValue {
  reason: string;
  setReason: (reason: string) => void;
  banner: AdminBanner;
  setBanner: (banner: AdminBanner) => void;
  busy: boolean;
  organizations: OrganizationDto[];
  assets: ProgramAssetDto[];
  programs: ProgramDto[];
  auditEvents: AuditEventDto[];
  loadOrganizations: (statusFilter?: string) => Promise<void>;
  decideOrganization: (
    organizationId: string,
    decision: OrganizationVerificationStatusDto,
  ) => Promise<void>;
  loadPendingAssets: () => Promise<void>;
  decideAsset: (assetId: string, decision: AdminAssetVerificationDecisionDto) => Promise<void>;
  loadProgramsInReview: () => Promise<void>;
  decideProgram: (programId: string, decision: AdminProgramReviewDecisionDto) => Promise<void>;
  loadPlatformAudit: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [reason, setReason] = useState('');
  const [banner, setBanner] = useState<AdminBanner>(null);
  const [busy, setBusy] = useState(false);
  const [organizations, setOrganizations] = useState<OrganizationDto[]>([]);
  const [assets, setAssets] = useState<ProgramAssetDto[]>([]);
  const [programs, setPrograms] = useState<ProgramDto[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventDto[]>([]);

  useEffect(() => {
    if (!user?.id) {
      setOrganizations([]);
      setAssets([]);
      setPrograms([]);
      setAuditEvents([]);
      setReason('');
      setBanner(null);
    }
  }, [user?.id]);

  const ensureValidReason = useCallback((): boolean => {
    const trimmed = reason.trim();
    if (trimmed.length < 8) {
      setBanner({
        tone: 'error',
        message: 'Enter a recorded reason of at least 8 characters before performing admin actions.',
      });
      return false;
    }
    if (trimmed.length > 500 || hasControlChars(trimmed, false)) {
      setBanner({
        tone: 'error',
        message: 'Recorded reason must be 8–500 printable characters without control characters.',
      });
      return false;
    }
    return true;
  }, [reason]);

  const loadOrganizations = useCallback(
    async (statusFilter = '') => {
      if (!ensureValidReason()) return;
      setBusy(true);
      setBanner(null);
      try {
        const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
        const data = await apiRequest<AdminOrganizationListResponse>(
          `/admin/organizations${query}`,
          { adminReason: reason },
        );
        setOrganizations(data.items);
        setBanner({
          tone: 'info',
          message: `Loaded ${data.items.length} organization(s). Access recorded in audit log.`,
        });
      } catch (err) {
        setBanner({
          tone: 'error',
          message: err instanceof ApiError ? err.message : 'Unable to load organizations.',
        });
      } finally {
        setBusy(false);
      }
    },
    [ensureValidReason, reason],
  );

  const decideOrganization = useCallback(
    async (organizationId: string, decision: OrganizationVerificationStatusDto) => {
      if (!ensureValidReason()) return;
      setBusy(true);
      setBanner(null);
      try {
        const updated = await apiRequest<OrganizationDto>(
          `/admin/organizations/${encodePathSegment(organizationId)}/verification`,
          {
            method: 'POST',
            body: { decision },
            adminReason: reason,
          },
        );
        setOrganizations((prev) => prev.map((org) => (org.id === updated.id ? updated : org)));
        setBanner({
          tone: 'success',
          message: `Updated "${updated.name}" to ${updated.verificationStatus}.`,
        });
      } catch (err) {
        setBanner({
          tone: 'error',
          message: err instanceof ApiError ? err.message : 'Unable to update verification status.',
        });
      } finally {
        setBusy(false);
      }
    },
    [ensureValidReason, reason],
  );

  const loadPendingAssets = useCallback(async () => {
    if (!ensureValidReason()) return;
    setBusy(true);
    setBanner(null);
    try {
      const data = await apiRequest<AdminAssetListResponse>(
        '/admin/assets?status=PENDING_MANUAL_REVIEW&limit=50',
        { adminReason: reason },
      );
      setAssets(data.items);
      setBanner({
        tone: 'info',
        message: `Loaded ${data.items.length} asset(s) awaiting manual review.`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to load pending assets.',
      });
    } finally {
      setBusy(false);
    }
  }, [ensureValidReason, reason]);

  const decideAsset = useCallback(
    async (assetId: string, decision: AdminAssetVerificationDecisionDto) => {
      if (!ensureValidReason()) return;
      setBusy(true);
      setBanner(null);
      try {
        const updated = await apiRequest<ProgramAssetDto>(
          `/admin/assets/${encodePathSegment(assetId)}/verification`,
          {
            method: 'POST',
            body: { decision },
            adminReason: reason,
          },
        );
        setAssets((prev) => prev.map((asset) => (asset.id === updated.id ? updated : asset)));
        setBanner({
          tone: 'success',
          message: `Updated asset "${updated.identifier}" to ${updated.verificationStatus}.`,
        });
      } catch (err) {
        setBanner({
          tone: 'error',
          message: err instanceof ApiError ? err.message : 'Unable to update asset status.',
        });
      } finally {
        setBusy(false);
      }
    },
    [ensureValidReason, reason],
  );

  const loadProgramsInReview = useCallback(async () => {
    if (!ensureValidReason()) return;
    setBusy(true);
    setBanner(null);
    try {
      const data = await apiRequest<AdminProgramListResponse>(
        '/admin/programs?status=IN_REVIEW&limit=50',
        { adminReason: reason },
      );
      setPrograms(data.items);
      setBanner({
        tone: 'info',
        message: `Loaded ${data.items.length} program(s) awaiting review.`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to load programs in review.',
      });
    } finally {
      setBusy(false);
    }
  }, [ensureValidReason, reason]);

  const decideProgram = useCallback(
    async (programId: string, decision: AdminProgramReviewDecisionDto) => {
      if (!ensureValidReason()) return;
      setBusy(true);
      setBanner(null);
      try {
        const updated = await apiRequest<ProgramDto>(
          `/admin/programs/${encodePathSegment(programId)}/review`,
          {
          method: 'POST',
          body: { decision },
          adminReason: reason,
        });
        setPrograms((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setBanner({
          tone: 'success',
          message: `Updated program "${updated.name}" to ${updated.status}.`,
        });
      } catch (err) {
        setBanner({
          tone: 'error',
          message: err instanceof ApiError ? err.message : 'Unable to review program.',
        });
      } finally {
        setBusy(false);
      }
    },
    [ensureValidReason, reason],
  );

  const loadPlatformAudit = useCallback(async () => {
    if (!ensureValidReason()) return;
    setBusy(true);
    setBanner(null);
    try {
      const data = await apiRequest<AuditEventListResponse>('/admin/audit?limit=50', {
        adminReason: reason,
      });
      setAuditEvents(data.items);
      setBanner({
        tone: 'info',
        message: `Loaded ${data.items.length} platform audit event(s).`,
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Unable to load platform audit log.',
      });
    } finally {
      setBusy(false);
    }
  }, [ensureValidReason, reason]);

  return (
    <AdminContext.Provider
      value={{
        reason,
        setReason,
        banner,
        setBanner,
        busy,
        organizations,
        assets,
        programs,
        auditEvents,
        loadOrganizations,
        decideOrganization,
        loadPendingAssets,
        decideAsset,
        loadProgramsInReview,
        decideProgram,
        loadPlatformAudit,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdmin must be used inside AdminProvider.');
  }
  return ctx;
}
