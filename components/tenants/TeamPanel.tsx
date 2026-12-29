'use client';

import { useState } from 'react';
import Link from 'next/link';
import { platform, useLoad, type Tenant, type TenantMember } from '@/lib/platform';
import {
  Avatar,
  ConfirmDialog,
  EmptyState,
  Icon,
  Notice,
  Section,
  Skeleton,
  formatDate,
  ghostButton,
  inputClass,
  primaryButton,
  timeAgo,
} from './ui';

const selectClass =
  'rounded-lg border border-white/10 bg-kohedha-dark/60 px-2.5 py-1.5 text-sm text-gray-200 transition focus:border-kohedha-yellow/60 focus:outline-none focus:ring-4 focus:ring-kohedha-yellow/10 disabled:opacity-50';

/** The venue's staff. The super admin acts with Owner rights; the backend applies the same rules as the vendor app. */
export function TeamPanel({ tenant, onChanged }: { tenant: Tenant; onChanged?: (message: string) => void }) {
  const members = useLoad(() => platform.listMembers(tenant.id), [tenant.id]);
  const invitations = useLoad(() => platform.listInvitations(tenant.id), [tenant.id]);
  const roles = useLoad(() => platform.listRoles(tenant.id), [tenant.id]);
  const platformSettings = useLoad(() => platform.getSettings(), []);
  const [email, setEmail] = useState('');
  const [roleKey, setRoleKey] = useState('staff');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<TenantMember | null>(null);

  const active = tenant.status === 'active';
  const activeMembers = (members.data ?? []).filter((m) => m.status === 'active');
  const pendingCount = invitations.data?.length ?? 0;
  const seats = activeMembers.length + pendingCount;
  const full = seats >= tenant.limits.maxStaff;
  const roleName = (key: string | null) => roles.data?.find((r) => r.key === key)?.name ?? key ?? '—';

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError('');
    try {
      await action();
      members.reload();
      invitations.reload();
      roles.reload();
      onChanged?.(done);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    const to = email.trim();
    if (await run(() => platform.invite(tenant.id, to, roleKey), `Invitation sent to ${to}`)) setEmail('');
  };

  if (members.loading && !members.data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {(error || members.error || invitations.error || roles.error) && (
        <Notice>{error || members.error || invitations.error || roles.error}</Notice>
      )}
      {!active && <Notice tone="info">The venue must be active to change its team.</Notice>}

      <Section
        title="Invite someone"
        description="They get an email and join with the role you pick."
        actions={
          <span className={`text-sm tabular-nums ${full ? 'text-kohedha-yellow' : 'text-gray-500'}`}>
            {seats} of {tenant.limits.maxStaff} seats used
          </span>
        }
      >
        <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="email"
            required
            aria-label="Email"
            className={`${inputClass} sm:flex-1`}
            placeholder="name@venue.lk"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!active}
          />
          <select
            aria-label="Role"
            className={`${inputClass} sm:w-40`}
            value={roleKey}
            onChange={(e) => setRoleKey(e.target.value)}
            disabled={!active}
          >
            {(roles.data ?? []).map((r) => (
              <option key={r.key} value={r.key}>{r.name}</option>
            ))}
          </select>
          <button type="submit" className={primaryButton} disabled={!active || busy || !email.trim()}>
            {Icon.mail}
            Send invite
          </button>
        </form>
        {platformSettings.data && !platformSettings.data.allowCrossVenueInvitations && (
          <p className="mt-3 text-xs text-gray-500">
            Cross-venue invitations are currently <span className="text-gray-300">OFF</span>. Users who already belong to another venue will be blocked — change this in{' '}
            <Link href="/dashboard/settings" className="text-kohedha-yellow hover:underline">
              Settings
            </Link>
            .
          </p>
        )}
      </Section>

      <Section padded={false} title="Members" description={`${activeMembers.length} ${activeMembers.length === 1 ? 'person' : 'people'} · a venue always keeps at least one Owner`}>
        {activeMembers.length === 0 && pendingCount === 0 ? (
          <EmptyState icon={Icon.users} title="No one here yet" text="People appear here once they accept their invitation." />
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {activeMembers.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-4 px-6 py-3.5">
                <Avatar name={m.name || m.email} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white">{m.name || m.email}</p>
                  <p className="truncate text-xs text-gray-500">
                    {m.name ? `${m.email} · ` : ''}joined {formatDate(m.joinedAt)}
                  </p>
                </div>
                <select
                  aria-label={`Role of ${m.email}`}
                  className={selectClass}
                  value={m.roleKey}
                  disabled={!active || busy}
                  onChange={(e) => {
                    const next = e.target.value;
                    void run(() => platform.changeRole(tenant.id, m.id, next), `${m.name || m.email} is now ${roleName(next)}`);
                  }}
                >
                  {(roles.data ?? []).map((r) => (
                    <option key={r.key} value={r.key}>{r.name}</option>
                  ))}
                </select>
                <button
                  className={`${ghostButton} h-8 px-2.5 hover:text-red-300`}
                  disabled={!active || busy}
                  onClick={() => setRemoving(m)}
                  aria-label={`Remove ${m.email}`}
                  title="Remove"
                >
                  {Icon.trash}
                </button>
              </li>
            ))}
            {(invitations.data ?? []).map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center gap-4 px-6 py-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-dashed border-white/15 text-gray-500">
                  {Icon.mail}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-gray-300">{inv.email}</p>
                  <p className="truncate text-xs text-gray-600">
                    Invited {timeAgo(inv.createdAt)} as {roleName(inv.roleKey)}
                    {inv.expiresAt && ` · expires ${formatDate(inv.expiresAt)}`}
                  </p>
                </div>
                <span className="rounded-full bg-kohedha-yellow/10 px-2.5 py-1 text-xs font-medium text-kohedha-yellow">Pending</span>
                <button
                  className={`${ghostButton} h-8 px-2.5 text-xs`}
                  disabled={!active || busy}
                  onClick={() => void run(() => platform.revokeInvitation(tenant.id, inv.id), `Invitation to ${inv.email} cancelled`)}
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Roles" description="Every venue gets these. Owners can manage their own team from the vendor app.">
        <ul className="grid gap-3 md:grid-cols-3">
          {(roles.data ?? []).map((r) => (
            <li key={r.key} className="rounded-xl bg-kohedha-dark/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-white">{r.name}</p>
                <span className="text-xs tabular-nums text-gray-500">
                  {r.memberCount} {r.memberCount === 1 ? 'person' : 'people'}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-gray-500">{r.description}</p>
              <p className="mt-3 text-xs text-gray-600">{r.permissions.length} permissions</p>
            </li>
          ))}
        </ul>
      </Section>

      <ConfirmDialog
        key={removing?.id ?? 'none'}
        open={removing !== null}
        title={`Remove ${removing?.name || removing?.email}?`}
        body={`They lose access to ${tenant.name} right away.`}
        confirmLabel="Remove"
        danger
        busy={busy}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          const m = removing!;
          if (await run(() => platform.removeMember(tenant.id, m.id), `${m.name || m.email} removed`)) setRemoving(null);
        }}
      />
    </div>
  );
}
