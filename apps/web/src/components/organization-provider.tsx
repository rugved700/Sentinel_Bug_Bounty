'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AuditEventDto,
  AuditEventListResponse,
  OrganizationMemberDto,
  OrganizationSummaryDto,
  ProgramDto,
} from '@sentinel/contracts';
import { ApiError, apiRequest, encodePathSegment } from '../lib/api-client';
import { useAuth } from './auth-provider';

export type OrgBanner = { tone: 'success' | 'error' | 'info' | 'warning'; message: string } | null;

interface OrganizationContextValue {
  orgs: OrganizationSummaryDto[];
  selectedOrgId: string;
  setSelectedOrgId: (orgId: string) => void;
  selectedOrg: OrganizationSummaryDto | null;
  members: OrganizationMemberDto[];
  auditEvents: AuditEventDto[];
  programs: ProgramDto[];
  setPrograms: React.Dispatch<React.SetStateAction<ProgramDto[]>>;
  programsLoaded: boolean;
  membersLoaded: boolean;
  auditLoaded: boolean;
  loadingOrgs: boolean;
  banner: OrgBanner;
  setBanner: (banner: OrgBanner) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  loadOrganizations: () => Promise<void>;
  ensureProgramsLoaded: (orgId: string, force?: boolean) => Promise<void>;
  ensureMembersLoaded: (orgId: string, force?: boolean) => Promise<void>;
  ensureAuditLoaded: (orgId: string, force?: boolean) => Promise<void>;
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState<OrganizationSummaryDto[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [members, setMembers] = useState<OrganizationMemberDto[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventDto[]>([]);
  const [programs, setPrograms] = useState<ProgramDto[]>([]);
  const [loadedProgramsOrgId, setLoadedProgramsOrgId] = useState<string>('');
  const [loadedMembersOrgId, setLoadedMembersOrgId] = useState<string>('');
  const [loadedAuditOrgId, setLoadedAuditOrgId] = useState<string>('');
  const [loadingOrgs, setLoadingOrgs] = useState(false);
  const [banner, setBanner] = useState<OrgBanner>(null);
  const [busy, setBusy] = useState(false);

  const activeOrgRef = useRef<string>('');
  activeOrgRef.current = selectedOrgId;

  const selectedOrg = useMemo(
    () => orgs.find((org) => org.id === selectedOrgId) ?? null,
    [orgs, selectedOrgId],
  );

  const loadOrganizations = useCallback(async () => {
    setLoadingOrgs(true);
    try {
      const data = await apiRequest<{ items: OrganizationSummaryDto[] }>('/organizations');
      setOrgs(data.items);
      setSelectedOrgId((prev) =>
        prev && data.items.some((org) => org.id === prev) ? prev : (data.items[0]?.id ?? ''),
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setBanner({ tone: 'error', message: err.message });
      }
    } finally {
      setLoadingOrgs(false);
    }
  }, []);

  const ensureProgramsLoaded = useCallback(
    async (orgId: string, force = false) => {
      if (!orgId) return;
      if (!force && loadedProgramsOrgId === orgId) return;
      try {
        const data = await apiRequest<{ items: ProgramDto[] }>(
          `/organizations/${encodePathSegment(orgId)}/programs`,
        );
        if (activeOrgRef.current !== orgId) return;
        setPrograms(data.items);
        setLoadedProgramsOrgId(orgId);
      } catch {
        if (activeOrgRef.current !== orgId) return;
        setPrograms([]);
        setLoadedProgramsOrgId(orgId);
      }
    },
    [loadedProgramsOrgId],
  );

  const ensureMembersLoaded = useCallback(
    async (orgId: string, force = false) => {
      if (!orgId) return;
      if (!force && loadedMembersOrgId === orgId) return;
      try {
        const data = await apiRequest<{ items: OrganizationMemberDto[] }>(
          `/organizations/${encodePathSegment(orgId)}/members`,
        );
        if (activeOrgRef.current !== orgId) return;
        setMembers(data.items);
        setLoadedMembersOrgId(orgId);
      } catch {
        if (activeOrgRef.current !== orgId) return;
        setMembers([]);
        setLoadedMembersOrgId(orgId);
      }
    },
    [loadedMembersOrgId],
  );

  const ensureAuditLoaded = useCallback(
    async (orgId: string, force = false) => {
      if (!orgId) return;
      if (!force && loadedAuditOrgId === orgId) return;
      try {
        const data = await apiRequest<AuditEventListResponse>(
          `/organizations/${encodePathSegment(orgId)}/audit`,
        );
        if (activeOrgRef.current !== orgId) return;
        setAuditEvents(data.items);
        setLoadedAuditOrgId(orgId);
      } catch {
        if (activeOrgRef.current !== orgId) return;
        setAuditEvents([]);
        setLoadedAuditOrgId(orgId);
      }
    },
    [loadedAuditOrgId],
  );

  useEffect(() => {
    if (!user?.id) {
      setOrgs([]);
      setSelectedOrgId('');
      setMembers([]);
      setAuditEvents([]);
      setPrograms([]);
      setLoadedProgramsOrgId('');
      setLoadedMembersOrgId('');
      setLoadedAuditOrgId('');
      setBanner(null);
      return;
    }
    void loadOrganizations();
  }, [user?.id, loadOrganizations]);

  // Immediately clear cross-org data and banners whenever the active organization changes
  useEffect(() => {
    setMembers([]);
    setAuditEvents([]);
    setPrograms([]);
    setLoadedProgramsOrgId('');
    setLoadedMembersOrgId('');
    setLoadedAuditOrgId('');
    setBanner(null);
  }, [selectedOrgId]);

  return (
    <OrganizationContext.Provider
      value={{
        orgs,
        selectedOrgId,
        setSelectedOrgId,
        selectedOrg,
        members,
        auditEvents,
        programs,
        setPrograms,
        programsLoaded: Boolean(selectedOrgId && loadedProgramsOrgId === selectedOrgId),
        membersLoaded: Boolean(selectedOrgId && loadedMembersOrgId === selectedOrgId),
        auditLoaded: Boolean(selectedOrgId && loadedAuditOrgId === selectedOrgId),
        loadingOrgs,
        banner,
        setBanner,
        busy,
        setBusy,
        loadOrganizations,
        ensureProgramsLoaded,
        ensureMembersLoaded,
        ensureAuditLoaded,
      }}
    >
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization(): OrganizationContextValue {
  const ctx = useContext(OrganizationContext);
  if (!ctx) {
    throw new Error('useOrganization must be used inside OrganizationProvider.');
  }
  return ctx;
}
