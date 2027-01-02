'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiUrl, getAdminToken } from './adminAuth';
import type {
  ConfigChange,
  ConfigIssue,
  ConfigValidation,
  CreateTenantInput,
  PlatformMeta,
  TenantConfig,
  TenantLimits,
  TenantStatus,
} from './contract';

/** Types for kohedha-backend's /api/platform (see kohedha-backend/routes/platformRoutes.js). */

export interface Actor {
  id: string;
  name: string;
}

export interface TenantUsage {
  members: number;
  menuItems: number;
  tables: number;
  activeEvents: number;
  activeDeals: number;
  storageGb: number;
}

export interface TenantPhoto {
  id: string;
  url: string;
  caption: string;
  uploadedAt: string | null;
}

export interface TenantProfile {
  tenantId: string;
  name: string;
  slug: string;
  email: string;
  vendorMobile: string;
  businessCategory: string;
  businessRegistrationNo: string;
  website: string;
  description: string;
  mainImage: string | null;
  profilePicture: string | null;
  images: TenantPhoto[];
  location: {
    streetAddress: string;
    city: string;
    district: string;
    postalCode: string;
    country: string;
  };
}

export type TenantProfileUpdate = Omit<TenantProfile, 'tenantId' | 'email' | 'mainImage' | 'profilePicture' | 'images'>;

/** A venue's way onto the mobile map: set up, onboarding, submitted, then approved (live) or rejected. */
export type ReviewStatus = 'pending' | 'onboarding' | 'in_review' | 'approved' | 'rejected';

export interface TenantReview {
  status: ReviewStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: Actor | null;
  /** Why it was rejected. */
  reason: string | null;
}

export interface ReviewChecklistItem {
  key: 'profile' | 'menu';
  label: string;
  /** False when the feature is turned off for the venue. */
  required: boolean;
  done: boolean;
  count?: number;
}

export interface VenueReview {
  tenantId: string;
  name: string;
  review: TenantReview;
  checklist: ReviewChecklistItem[];
  /** Every required item is done. */
  ready: boolean;
  /** "live" when the venue shows on the mobile map. */
  listing: 'live' | 'draft' | null;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: TenantStatus;
  allowedTransitions: TenantStatus[];
  template: string;
  /** Added by a super admin, or by the vendor signing up in the vendor app. */
  source: 'admin' | 'self_signup';
  adminEmail: string;
  adminName: string | null;
  clerkOrgId: string | null;
  dbName: string;
  activeConfigVersion: number | null;
  limits: TenantLimits;
  usage: TenantUsage;
  currency: string | null;
  review: TenantReview;
  createdAt: string;
  updatedAt: string;
}

export interface ProvisioningStep {
  key: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  error?: string;
  finishedAt?: string;
}

export interface ProvisioningJob {
  id: string;
  tenantId: string;
  status: 'running' | 'succeeded' | 'failed';
  steps: ProvisioningStep[];
  startedAt: string;
  finishedAt: string | null;
}

export interface ConfigVersion {
  tenantId: string;
  version: number;
  config: TenantConfig;
  note: string;
  createdBy: Actor;
  createdAt: string;
}

export interface ConfigVersionWithChanges extends ConfigVersion {
  changes: ConfigChange[];
}

export interface TenantMember {
  id: string;
  clerkUserId: string;
  name: string | null;
  email: string;
  roleKey: string;
  status: 'active' | 'removed';
  joinedAt: string;
  removedAt: string | null;
}

export interface TenantInvitation {
  id: string;
  email: string;
  roleKey: string | null;
  createdAt: string;
  expiresAt: string | null;
}

export interface TenantRole {
  key: string;
  name: string;
  description: string;
  permissions: string[];
  system: boolean;
  memberCount: number;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: Actor;
  action: string;
  tenantId: string;
  tenantName: string;
  summary: string;
}

export interface PlatformStats {
  tenantsByStatus: Record<TenantStatus, number>;
  totalMembers: number;
  failedProvisioning: number;
}

export interface PlatformSettings {
  allowCrossVenueInvitations: boolean;
  updatedAt: string | null;
  updatedBy: Actor | null;
}

export class PlatformError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly issues: ConfigIssue[] = [],
  ) {
    super(message);
    this.name = 'PlatformError';
  }
}

const RETRY_DELAYS_MS = [1500, 3000, 5000];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const canRetry = method === 'GET';
  const maxAttempts = canRetry ? RETRY_DELAYS_MS.length + 1 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const token = await getAdminToken();
    let res: Response;
    try {
      res = await fetch(`${apiUrl}/api/platform${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      if (attempt < maxAttempts - 1) {
        await sleep(RETRY_DELAYS_MS[attempt]!);
        continue;
      }
      throw new PlatformError('Cannot reach the backend. It may still be waking up — please try again.', 0, 'network');
    }

    // Retry transient gateway/cold-start errors on GET requests.
    if (canRetry && [502, 503, 504].includes(res.status) && attempt < maxAttempts - 1) {
      await sleep(RETRY_DELAYS_MS[attempt]!);
      continue;
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new PlatformError(
        data?.error?.message ?? `Request failed (${res.status})`,
        res.status,
        data?.error?.code ?? 'unknown',
        data?.error?.issues ?? [],
      );
    }
    return data as T;
  }

  throw new PlatformError('Cannot reach the backend. Please try again.', 0, 'network');
}

const tenantPath = (tenantId: string) => `/tenants/${encodeURIComponent(tenantId)}`;

export const platform = {
  getMeta: () => call<PlatformMeta>('GET', '/meta'),
  getStats: () => call<PlatformStats>('GET', '/stats'),
  getSettings: () => call<PlatformSettings>('GET', '/settings'),
  updateSettings: (input: { allowCrossVenueInvitations: boolean }) => call<PlatformSettings>('PATCH', '/settings', input),
  listTenants: () => call<Tenant[]>('GET', '/tenants'),
  getTenant: (id: string) => call<Tenant>('GET', tenantPath(id)),
  getProfile: (id: string) => call<TenantProfile>('GET', `${tenantPath(id)}/profile`),
  updateProfile: (id: string, input: TenantProfileUpdate) =>
    call<TenantProfile>('PATCH', `${tenantPath(id)}/profile`, input),
  createTenant: (input: CreateTenantInput) => call<{ tenant: Tenant; job: ProvisioningJob }>('POST', '/tenants', input),
  setStatus: (id: string, status: TenantStatus) => call<Tenant>('PATCH', `${tenantPath(id)}/status`, { status }),
  deleteTenant: (id: string, confirmSlug: string) => call<{ id: string; deleted: boolean }>('DELETE', tenantPath(id), { confirmSlug }),
  getReview: (id: string) => call<VenueReview>('GET', `${tenantPath(id)}/review`),
  approveReview: (id: string) => call<VenueReview>('POST', `${tenantPath(id)}/review/approve`),
  rejectReview: (id: string, reason: string) => call<VenueReview>('POST', `${tenantPath(id)}/review/reject`, { reason }),
  getProvisioning: (id: string) => call<ProvisioningJob | null>('GET', `${tenantPath(id)}/provisioning`),
  retryProvisioning: (id: string) => call<ProvisioningJob>('POST', `${tenantPath(id)}/provisioning/retry`),
  getActiveConfig: (id: string) => call<ConfigVersion | null>('GET', `${tenantPath(id)}/config`),
  listConfigVersions: (id: string) => call<ConfigVersionWithChanges[]>('GET', `${tenantPath(id)}/config/versions`),
  validateConfig: (id: string, config: TenantConfig) => call<ConfigValidation>('POST', `${tenantPath(id)}/config/validate`, { config }),
  publishConfig: (id: string, config: TenantConfig, note: string, baseVersion: number | null) =>
    call<ConfigVersion>('POST', `${tenantPath(id)}/config`, { config, note, baseVersion }),
  restoreConfig: (id: string, version: number, baseVersion: number | null) =>
    call<ConfigVersion>('POST', `${tenantPath(id)}/config/versions/${version}/restore`, { baseVersion }),
  listAudit: (filter: { tenantId?: string; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (filter.tenantId) query.set('tenantId', filter.tenantId);
    if (filter.limit) query.set('limit', String(filter.limit));
    return call<AuditEntry[]>('GET', `/audit${query.size ? `?${query}` : ''}`);
  },
  listMembers: (id: string) => call<TenantMember[]>('GET', `${tenantPath(id)}/members`),
  listInvitations: (id: string) => call<TenantInvitation[]>('GET', `${tenantPath(id)}/invitations`),
  listRoles: (id: string) => call<TenantRole[]>('GET', `${tenantPath(id)}/roles`),
  invite: (id: string, email: string, roleKey: string) => call<TenantInvitation>('POST', `${tenantPath(id)}/invitations`, { email, roleKey }),
  changeRole: (id: string, memberId: string, roleKey: string) =>
    call<TenantMember>('PATCH', `${tenantPath(id)}/members/${encodeURIComponent(memberId)}`, { roleKey }),
  removeMember: (id: string, memberId: string) => call<TenantMember>('DELETE', `${tenantPath(id)}/members/${encodeURIComponent(memberId)}`),
  revokeInvitation: (id: string, invitationId: string) =>
    call<{ id: string; revoked: boolean }>('DELETE', `${tenantPath(id)}/invitations/${encodeURIComponent(invitationId)}`),
};

/** Loads data for a page; `reload()` fetches it again. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    load().then(
      (data) => alive && setState({ data, loading: false }),
      (error: Error) => alive && setState((prev) => ({ data: prev.data, error: error.message, loading: false })),
    );
    return () => {
      alive = false;
    };
  }, [...deps, nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}
