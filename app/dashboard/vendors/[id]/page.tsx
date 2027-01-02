'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { FeaturesPanel } from '@/components/tenants/FeaturesPanel';
import { HistoryPanel } from '@/components/tenants/HistoryPanel';
import { ProvisioningTimeline } from '@/components/tenants/ProvisioningTimeline';
import { ReviewPanel } from '@/components/tenants/ReviewPanel';
import { PublishBar } from '@/components/tenants/PublishBar';
import { SettingsPanel } from '@/components/tenants/SettingsPanel';
import { TeamPanel } from '@/components/tenants/TeamPanel';
import { VenuePhotosSection } from '@/components/tenants/VenuePhotos';
import {
  Avatar,
  ConfirmDialog,
  Icon,
  Meter,
  Notice,
  PageNav,
  ReviewPill,
  Section,
  Skeleton,
  StatusPill,
  Tabs,
  dangerButton,
  formatDateTime,
  primaryButton,
  secondaryButton,
  statusLabel,
  timeAgo,
  useToast,
} from '@/components/tenants/ui';
import type { ConfigIssue, TenantConfig, TenantStatus } from '@/lib/contract';
import { platform, useLoad } from '@/lib/platform';

type Tab = 'overview' | 'features' | 'settings' | 'team' | 'history';

const ACTIONS: Record<TenantStatus, { label: string; title: string; body: string; danger?: boolean }> = {
  active: { label: 'Activate', title: 'Activate this venue?', body: 'The team can sign in to the vendor app again.' },
  suspended: {
    label: 'Suspend',
    title: 'Suspend this venue?',
    body: 'Everyone at the venue is signed out of the vendor app and can’t sign back in until you activate it. Nothing is deleted.',
    danger: true,
  },
  archived: {
    label: 'Archive',
    title: 'Archive this venue?',
    body: 'The venue is closed for good. Once it’s archived you can delete it.',
    danger: true,
  },
  provisioning: { label: 'Set up again', title: 'Run setup again?', body: 'Runs the setup steps that haven’t finished.' },
};

type Pending = { kind: 'status'; status: TenantStatus } | { kind: 'delete' } | null;

const setupLabel = (status: 'running' | 'succeeded' | 'failed') =>
  ({ running: 'In progress', succeeded: 'Finished', failed: 'Stopped' })[status];

export default function TenantDetailPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('overview');
  const { toast, showToast } = useToast();

  const tenant = useLoad(() => platform.getTenant(id), [id]);
  const meta = useLoad(() => platform.getMeta(), []);
  const job = useLoad(() => platform.getProvisioning(id), [id]);
  const active = useLoad(() => platform.getActiveConfig(id), [id]);
  const profile = useLoad(() => platform.getProfile(id), [id]);
  const activity = useLoad(() => platform.listAudit({ tenantId: id, limit: 10 }), [id]);

  // null while the form shows the published config unchanged.
  const [draft, setDraft] = useState<TenantConfig | null>(null);
  const [issues, setIssues] = useState<ConfigIssue[]>([]);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const t = tenant.data;
  const published = active.data?.config ?? null;
  const current = draft ?? published;
  const dirty = draft !== null && published !== null && JSON.stringify(draft) !== JSON.stringify(published);

  const update = (mutate: (d: TenantConfig) => void) =>
    setDraft((prev) => {
      const next = structuredClone(prev ?? published!);
      mutate(next);
      return next;
    });
  const issue = (path: string) => issues.find((i) => i.path === path)?.message;

  const reloadAll = () => {
    tenant.reload();
    job.reload();
    active.reload();
    profile.reload();
    activity.reload();
  };

  const closeDialog = () => {
    if (busy) return;
    setPending(null);
    setActionError('');
  };

  const confirm = async (typed: string) => {
    if (!pending || !t) return;
    setBusy(true);
    setActionError('');
    try {
      if (pending.kind === 'delete') {
        await platform.deleteTenant(id, typed);
        router.push('/dashboard/vendors');
        return;
      }
      await platform.setStatus(id, pending.status);
      showToast(`${t.name} is now ${statusLabel(pending.status).toLowerCase()}`);
      setPending(null);
      reloadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const retry = async () => {
    setBusy(true);
    setActionError('');
    try {
      await platform.retryProvisioning(id);
      showToast('Setup restarted');
      reloadAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not restart setup');
    } finally {
      setBusy(false);
    }
  };

  if (tenant.error && !t) {
    return (
      <div className="min-h-screen bg-kohedha-dark">
        <PageNav trail={[{ label: 'Vendors', href: '/dashboard/vendors' }, { label: 'Unavailable' }]} />
        <main className="w-full px-4 sm:px-6 lg:px-10 py-8 space-y-4">
          <Notice>{tenant.error}</Notice>
          <button className={primaryButton} onClick={reloadAll}>
            Try again
          </button>
        </main>
      </div>
    );
  }

  if (!t || !meta.data) {
    return (
      <div className="min-h-screen bg-kohedha-dark">
        <PageNav trail={[{ label: 'Vendors', href: '/dashboard/vendors' }, { label: '…' }]} />
        <main className="w-full px-4 sm:px-6 lg:px-10 space-y-6 py-8">
          <div className="flex items-center gap-4">
            <Skeleton className="h-16 w-16 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-7 w-56" />
              <Skeleton className="h-4 w-40" />
            </div>
          </div>
          <Skeleton className="h-10" />
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-56 lg:col-span-2" />
            <Skeleton className="h-56" />
          </div>
        </main>
      </div>
    );
  }

  const failedStep = job.data?.steps.find((s) => s.status === 'failed');
  const deletable = t.status === 'archived' || (t.status === 'provisioning' && job.data?.status === 'failed');
  const action = pending?.kind === 'status' ? ACTIONS[pending.status] : null;
  const enabledCount = published ? meta.data.modules.filter((m) => published.modules[m.key].enabled).length : 0;

  return (
    <div className="min-h-screen bg-kohedha-dark">
      <PageNav trail={[{ label: 'Vendors', href: '/dashboard/vendors' }, { label: t.name }]} />

      <main className={`w-full px-4 sm:px-6 lg:px-10 pt-8 ${dirty ? 'pb-40' : 'pb-16'}`}>
        <header className="flex flex-wrap items-center justify-between gap-6 animate-rise">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={t.name} size="lg" color={published?.branding.primaryColor} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="truncate text-2xl font-bold tracking-tight text-white sm:text-3xl">{t.name}</h1>
                <StatusPill status={t.status} />
                {t.status !== 'provisioning' && t.review && <ReviewPill status={t.review.status} />}
              </div>
              <p className="mt-1 truncate text-sm text-gray-500">
                <span className="font-mono">{t.slug}</span> · {t.adminEmail}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {t.status !== 'provisioning' && (
              <button className={secondaryButton} onClick={() => router.push(`/dashboard/vendors/${t.id}/payment-settings`)}>
                Payment settings
              </button>
            )}
            {job.data?.status === 'failed' && (
              <button className={primaryButton} disabled={busy} onClick={retry}>
                Try setup again
              </button>
            )}
            {t.allowedTransitions.map((status) => (
              <button
                key={status}
                disabled={busy}
                onClick={() => setPending({ kind: 'status', status })}
                className={status === 'active' ? primaryButton : ACTIONS[status].danger ? dangerButton : secondaryButton}
              >
                {ACTIONS[status].label}
              </button>
            ))}
            {deletable && (
              <button className={dangerButton} disabled={busy} onClick={() => setPending({ kind: 'delete' })}>
                {Icon.trash}
                Delete
              </button>
            )}
          </div>
        </header>

        {(failedStep || (actionError && !pending)) && (
          <div className="mt-6 space-y-3">
            {failedStep && (
              <Notice>
                Setup stopped at “{failedStep.label}”: {failedStep.error ?? 'unknown error'}
              </Notice>
            )}
            {actionError && !pending && <Notice>{actionError}</Notice>}
          </div>
        )}

        <div className="mt-8">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { key: 'overview', label: 'Overview' },
              { key: 'features', label: 'Features', badge: dirty },
              { key: 'settings', label: 'Settings', badge: dirty },
              { key: 'team', label: 'Team' },
              { key: 'history', label: 'History' },
            ]}
          />
        </div>

        <div key={tab} className="mt-6 animate-fade-in">
          {tab === 'overview' && (
            <div className="grid gap-6 lg:grid-cols-3">
              {t.status !== 'provisioning' && (
                <ReviewPanel
                  tenantId={t.id}
                  className="lg:col-span-3"
                  onChanged={(message) => {
                    showToast(message);
                    tenant.reload();
                    activity.reload();
                  }}
                />
              )}
              {t.status !== 'provisioning' && (
                <VenuePhotosSection profile={profile.data} loading={profile.loading} className="lg:col-span-3" />
              )}
              <Section title="Usage" description="Against the plan limits" className="lg:col-span-2">
                <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                  <Meter label="Staff" icon={Icon.users} used={t.usage.members} limit={t.limits.maxStaff} />
                  <Meter label="Menu items" icon={Icon.menu} used={t.usage.menuItems} limit={t.limits.maxMenuItems} />
                  <Meter label="Tables" icon={Icon.table} used={t.usage.tables} limit={t.limits.maxTables} />
                  <Meter label="Live events" icon={Icon.clock} used={t.usage.activeEvents ?? 0} limit={t.limits.maxActiveEvents} />
                  <Meter label="Live deals" icon={Icon.sparkle} used={t.usage.activeDeals ?? 0} limit={t.limits.maxActiveDeals} />
                </div>
              </Section>

              <Section title="Owner">
                <div className="flex items-center gap-3">
                  <Avatar name={t.adminName || t.adminEmail} size="sm" />
                  <div className="min-w-0">
                    {t.adminName && <p className="truncate text-sm font-medium text-white">{t.adminName}</p>}
                    <p className="truncate text-sm text-gray-400">{t.adminEmail}</p>
                  </div>
                </div>
                <p className="mt-4 flex items-center gap-2 text-xs text-gray-500">
                  {Icon.mail}
                  {t.source === 'self_signup'
                    ? 'Signed up in the vendor app'
                    : job.data?.steps.find((s) => s.key === 'invite_admin')?.status === 'done'
                      ? 'Invitation sent'
                      : 'Invitation not sent yet'}
                </p>
              </Section>

              <Section
                title="Features"
                description={published ? `${enabledCount} of ${meta.data.modules.length} on` : 'Nothing published yet'}
                className="lg:col-span-2"
                actions={
                  published && (
                    <button className="text-sm font-medium text-kohedha-yellow hover:underline" onClick={() => setTab('features')}>
                      Manage
                    </button>
                  )
                }
              >
                {published && (
                  <div className="flex flex-wrap gap-2">
                    {meta.data.modules.map((m) => {
                      const on = published.modules[m.key].enabled;
                      return (
                        <span
                          key={m.key}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                            on ? 'bg-kohedha-yellow/10 text-kohedha-yellow' : 'bg-white/[0.03] text-gray-600'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-kohedha-yellow' : 'bg-gray-700'}`} />
                          {m.label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </Section>

              <Section title="Workspace">
                <dl className="space-y-3 text-sm">
                  {[
                    ['Settings', t.activeConfigVersion ? `Version ${t.activeConfigVersion}` : 'Not published'],
                    ['Created', formatDateTime(t.createdAt)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3">
                      <dt className="text-gray-500">{label}</dt>
                      <dd className="text-right text-gray-300">{value}</dd>
                    </div>
                  ))}
                </dl>
                <details className="group mt-4 border-t border-white/[0.06] pt-3">
                  <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300">
                    <span className="transition-transform group-open:rotate-90">{Icon.chevron}</span>
                    Technical details
                  </summary>
                  <dl className="mt-3 space-y-2 text-xs">
                    {[
                      ['Tenant ID', t.id],
                      ['Database', t.dbName],
                      ['Clerk org', t.clerkOrgId ?? 'Not created'],
                      ['Template', t.template],
                      ['Added by', t.source === 'self_signup' ? 'Vendor sign-up' : 'Super admin'],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-gray-600">{label}</dt>
                        <dd className="break-all font-mono text-gray-400">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </Section>

              <Section title="Recent activity" className="lg:col-span-2">
                {activity.data?.length ? (
                  <ol className="space-y-4">
                    {activity.data.map((entry) => (
                      <li key={entry.id} className="flex gap-3">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-kohedha-yellow/60" />
                        <div className="min-w-0">
                          <p className="text-sm text-gray-200">{entry.summary}</p>
                          <p className="mt-0.5 text-xs text-gray-600" title={formatDateTime(entry.at)}>
                            {entry.actor.name} · {timeAgo(entry.at)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-sm text-gray-500">No activity yet.</p>
                )}
              </Section>

              <Section title="Setup" description={job.data ? setupLabel(job.data.status) : 'No setup recorded'}>
                {job.data && <ProvisioningTimeline steps={job.data.steps} />}
              </Section>
            </div>
          )}

          {(tab === 'features' || tab === 'settings') &&
            (!current ? (
              <Notice tone="info">{active.error ?? 'This venue has no settings yet. Finish setup first.'}</Notice>
            ) : tab === 'features' ? (
              <FeaturesPanel meta={meta.data} draft={current} update={update} issue={issue} />
            ) : (
              <SettingsPanel
                tenantId={t.id}
                draft={current}
                update={update}
                issue={issue}
                usage={t.usage}
                onProfileSaved={() => {
                  showToast('Venue profile saved');
                  reloadAll();
                }}
              />
            ))}

          {tab === 'team' && <TeamPanel tenant={t} onChanged={showToast} />}

          {tab === 'history' && (
            <HistoryPanel
              tenantId={id}
              activeVersion={active.data?.version ?? null}
              onRestored={(version) => {
                setDraft(null);
                showToast(`Settings from version ${version} restored`);
                reloadAll();
              }}
            />
          )}
        </div>
      </main>

      {dirty && (
        <PublishBar
          key={JSON.stringify(draft)}
          tenantId={id}
          draft={draft!}
          baseVersion={active.data?.version ?? null}
          onIssues={setIssues}
          onDiscard={() => {
            setDraft(null);
            setIssues([]);
          }}
          onPublished={(version) => {
            setDraft(null);
            setIssues([]);
            showToast(`Published version ${version}`);
            reloadAll();
          }}
        />
      )}

      <ConfirmDialog
        key={pending ? JSON.stringify(pending) : 'none'}
        open={pending !== null}
        title={pending?.kind === 'delete' ? `Delete ${t.name}?` : action?.title ?? ''}
        body={
          pending?.kind === 'delete'
            ? 'This removes the venue’s workspace, its database (menu, tables, bookings, events, deals, team) and all its settings. It can’t be undone.'
            : action?.body
        }
        confirmLabel={pending?.kind === 'delete' ? 'Delete for good' : action?.label ?? ''}
        danger={pending?.kind === 'delete' || action?.danger}
        typeToConfirm={pending?.kind === 'delete' ? t.slug : undefined}
        busy={busy}
        error={actionError}
        onConfirm={confirm}
        onClose={closeDialog}
      />

      {toast}
    </div>
  );
}
