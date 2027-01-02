/**
 * Types for what kohedha-backend's /api/platform returns. The backend owns the
 * config schema, templates and permissions (kohedha-backend/platform) and
 * validates everything; these types only describe the shapes for the UI.
 * Keep them in step with kohedha-backend/platform/config/schema.js.
 */

export type ModuleKey =
  | "dashboard"
  | "menu"
  | "menuAiImport"
  | "menuCsvImport"
  | "floorPlan"
  | "bookings"
  | "onlinePayments"
  | "events"
  | "deals"
  | "loyalty"
  | "beacon"
  | "mobileListing";

export type TenantStatus = "provisioning" | "active" | "suspended" | "archived";

export type PaymentProvider = "payhere" | "stripe";
export const PAYMENT_PROVIDERS: Array<{ key: PaymentProvider; label: string }> = [
  { key: "payhere", label: "PayHere" },
  { key: "stripe", label: "Stripe" },
];

interface Toggle {
  enabled: boolean;
}

export interface TenantLimits {
  maxStaff: number;
  maxMenuItems: number;
  maxTables: number;
  maxActiveEvents: number;
  maxActiveDeals: number;
  storageGb: number;
}

export interface TenantConfig {
  schemaVersion: number;
  branding: {
    displayName: string;
    shortName: string;
    tagline: string;
    logoUrl: string | null;
    primaryColor: string;
    supportEmail: string | null;
    supportPhone: string | null;
    whatsappNumber: string | null;
  };
  locale: {
    currency: string;
    timezone: string;
    locale: string;
  };
  modules: {
    dashboard: Toggle;
    menu: Toggle & { allowItemVoting: boolean };
    menuAiImport: Toggle;
    menuCsvImport: Toggle;
    floorPlan: Toggle;
    bookings: Toggle & {
      publicBookingLink: boolean;
      leadTimeHours: number;
      cancellationHours: number;
      maxPartySize: number;
    };
    onlinePayments: Toggle & { providers: PaymentProvider[]; depositPercent: number };
    events: Toggle;
    deals: Toggle & { maxClaimsPerCustomer: number };
    loyalty: Toggle;
    beacon: Toggle;
    mobileListing: Toggle;
  };
  limits: TenantLimits;
}

export interface ModuleMeta {
  key: ModuleKey;
  label: string;
  description: string;
  requires: ModuleKey[];
}

export interface ConfigTemplate {
  key: string;
  label: string;
  description: string;
  config: TenantConfig;
}

export interface PermissionMeta {
  key: string;
  group: string;
  label: string;
  module: ModuleKey | null;
}

export interface SystemRole {
  key: string;
  name: string;
  description: string;
  permissions: string[];
  system: boolean;
}

/** GET /api/platform/meta: the config contract and permission catalog. */
export interface PlatformMeta {
  configSchemaVersion: number;
  configJsonSchema: Record<string, unknown>;
  modules: ModuleMeta[];
  templates: ConfigTemplate[];
  tenantStatuses: TenantStatus[];
  tenantStatusTransitions: Record<TenantStatus, TenantStatus[]>;
  provisioningSteps: Array<{ key: string; label: string }>;
  permissions: PermissionMeta[];
  systemRoles: SystemRole[];
}

export interface ConfigIssue {
  /** Dotted path such as `modules.bookings.maxPartySize`; empty for the whole document. */
  path: string;
  message: string;
}

export interface ConfigChange {
  path: string;
  kind: "added" | "removed" | "changed";
  before?: unknown;
  after?: unknown;
}

/** Result of POST /api/platform/tenants/:id/config/validate. */
export interface ConfigValidation {
  valid: boolean;
  issues: ConfigIssue[];
  /** The normalized config (defaults applied); present when valid. */
  config?: TenantConfig;
  changes: ConfigChange[];
}

export interface CreateTenantInput {
  name: string;
  slug: string;
  template: string;
  adminEmail: string;
  adminName?: string;
  limits?: Partial<TenantLimits>;
}
