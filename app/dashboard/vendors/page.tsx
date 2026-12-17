'use client';


import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getAdminToken } from '@/lib/adminAuth';
import { useRouter } from 'next/navigation';
import { Notice, PageNav, ReviewPill, StatusPill } from '@/components/tenants/ui';
import type { TenantStatus } from '@/lib/contract';
import { platform, useLoad, type Tenant } from '@/lib/platform';

// A vendor and its venue (tenant) share one id: Tenant = Vendor.
interface Row {
  id: string;
  vendor?: Vendor;
  tenant?: Tenant;
}

type Filter = TenantStatus | 'all' | 'in_review';

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'in_review', label: 'In review' },
  { value: 'active', label: 'Active' },
  { value: 'provisioning', label: 'Setting up' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'archived', label: 'Archived' },
];

interface Vendor {
  _id: string;
  email: string;
  companyName?: string;
  businessCategory?: string;
  vendorMobile?: string;
  isProfileComplete: boolean;
  registrationStep: number;
  createdAt: string;
  location?: {
    city?: string;
    district?: string;
  };
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
}

export default function VendorsPage() {
  const router = useRouter();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: 100,
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [showImpersonateModal, setShowImpersonateModal] = useState(false);
  const [impersonateReason, setImpersonateReason] = useState('');
  const [impersonating, setImpersonating] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [appliedSearch, setAppliedSearch] = useState('');
  const tenants = useLoad(() => platform.listTenants(), []);
  const stats = useLoad(() => platform.getStats(), []);

  const fetchVendors = async (page: number = 1, search: string = '') => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';
      
      const queryParams = new URLSearchParams({
        page: page.toString(),
        limit: pagination.limit.toString(),
        ...(search && { search }),
      });

      const response = await fetch(`${apiUrl}/api/admin/vendors?${queryParams}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        setVendors(data.data);
        setPagination(data.pagination);
      }
    } catch (error) {
      console.error('Error fetching vendors:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, [router]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchTerm.trim().toLowerCase());
    fetchVendors(1, searchTerm);
  };

  // Join vendor profiles with their venues. A venue still being set up may
  // have no vendor profile yet; list it too once every vendor is loaded.
  const tenantById = new Map((tenants.data ?? []).map((t) => [t.id, t]));
  const rows: Row[] = vendors.map((vendor) => ({ id: vendor._id, vendor, tenant: tenantById.get(vendor._id) }));
  if (vendors.length >= pagination.total) {
    const listed = new Set(rows.map((r) => r.id));
    for (const tenant of tenants.data ?? []) {
      const matches =
        !appliedSearch ||
        tenant.name.toLowerCase().includes(appliedSearch) ||
        tenant.adminEmail.toLowerCase().includes(appliedSearch);
      if (!listed.has(tenant.id) && matches) rows.push({ id: tenant.id, tenant });
    }
  }
  const matchesFilter = (row: Row, value: Filter) =>
    value === 'all' || (value === 'in_review' ? row.tenant?.review?.status === 'in_review' : row.tenant?.status === value);
  const countFor = (value: Filter) => rows.filter((r) => matchesFilter(r, value)).length;
  const visibleRows = rows.filter((r) => matchesFilter(r, filter));

  const summary = [
    { label: 'Total Vendors', value: Math.max(pagination.total, tenants.data?.length ?? 0) },
    { label: 'Active', value: stats.data?.tenantsByStatus.active },
    { label: 'Suspended', value: stats.data?.tenantsByStatus.suspended },
    { label: 'Staff', value: stats.data?.totalMembers },
  ];

  const handlePageChange = (newPage: number) => {
    fetchVendors(newPage, searchTerm);
  };

  const openImpersonateModal = (vendor: Vendor) => {
    setSelectedVendor(vendor);
    setShowImpersonateModal(true);
    setImpersonateReason('');
  };

  const handleImpersonate = async () => {
    if (!selectedVendor) return;

    setImpersonating(true);
    try {
      const token = await getAdminToken();
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';

      const response = await fetch(
        `${apiUrl}/api/admin/vendors/${selectedVendor._id}/impersonate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          credentials: 'include', // ✅ Important: Allow cookies to be set
          body: JSON.stringify({
            reason: impersonateReason || 'Admin support',
          }),
        }
      );

      const data = await response.json();

      if (data.success) {
        setShowImpersonateModal(false);
        
        // ✅ SECURE: Cookie is already set by backend
        // Simply open the vendor dashboard - no token in URL!
        const vendorUrl = process.env.NEXT_PUBLIC_VENDOR_URL || 'http://localhost:3000';
        window.open(`${vendorUrl}/vendors/dashboard`, '_blank');
        
        // Show success message
        alert(`Impersonation session started for ${selectedVendor.email}\nOpening vendor dashboard...`);
      } else {
        alert(data.message || 'Failed to start impersonation');
      }
    } catch (error) {
      console.error('Error starting impersonation:', error);
      alert('Failed to start impersonation session');
    } finally {
      setImpersonating(false);
    }
  };

  const getStatusBadge = (vendor: Vendor) => {
    if (vendor.isProfileComplete) {
      return (
        <span className="whitespace-nowrap px-2 py-1 text-xs font-medium bg-green-500/10 text-green-500 rounded-full">
          Profile complete
        </span>
      );
    }
    return (
      <span className="whitespace-nowrap px-2 py-1 text-xs font-medium bg-yellow-500/10 text-yellow-500 rounded-full">
        Profile step {vendor.registrationStep}/3
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-kohedha-dark">
      <PageNav trail={[{ label: 'Vendors' }]} />

      {/* Main Content */}
      <main className="w-full px-4 sm:px-6 lg:px-10 py-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold text-white mb-2">Vendor Management</h2>
            <p className="text-gray-400">Each vendor is a venue with its own team, data and features</p>
          </div>
          <Link
            href="/dashboard/vendors/new"
            className="inline-flex items-center gap-2 px-5 py-3 bg-kohedha-yellow text-kohedha-dark font-bold rounded-lg hover:bg-kohedha-yellow/90 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
            </svg>
            Add vendor
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {summary.map(({ label, value }) => (
            <div key={label} className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-4">
              <p className="text-gray-400 text-sm font-medium">{label}</p>
              <p className="text-2xl font-bold text-white mt-1 tabular-nums">
                {value === undefined ? <span className="inline-block h-7 w-8 animate-pulse rounded bg-white/5 align-middle" /> : value}
              </p>
            </div>
          ))}
        </div>

        {stats.data && stats.data.failedProvisioning > 0 && (
          <div className="mb-6">
            <Notice tone="warning">
              {stats.data.failedProvisioning === 1 ? 'One vendor' : `${stats.data.failedProvisioning} vendors`} didn&apos;t finish
              setting up. Open it with Manage to try again.
            </Notice>
          </div>
        )}

        {/* Filters and Search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-6">
          <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] rounded-lg bg-kohedha-gray border border-kohedha-light-gray p-1">
            {FILTERS.map(({ value, label }) => {
              const active = filter === value;
              const count = countFor(value);
              return (
                <button
                  key={value}
                  onClick={() => setFilter(value)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active ? 'bg-kohedha-light-gray text-white' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {label}
                  {count > 0 && <span className={`text-xs tabular-nums ${active ? 'text-kohedha-yellow' : 'text-gray-600'}`}>{count}</span>}
                </button>
              );
            })}
          </div>
          <form onSubmit={handleSearch} className="flex gap-2 lg:w-[480px]">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by email or company name..."
              className="flex-1 px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent"
            />
            <button
              type="submit"
              className="px-6 py-3 bg-kohedha-yellow text-kohedha-dark font-bold rounded-lg hover:bg-kohedha-yellow/90 transition-colors"
            >
              Search
            </button>
          </form>
        </div>

        {/* Vendors Table */}
        <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl overflow-hidden">
          {tenants.error && (
            <div className="p-4 border-b border-kohedha-light-gray">
              <Notice>Venue details couldn&apos;t load: {tenants.error}</Notice>
            </div>
          )}
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-kohedha-yellow">Loading vendors...</div>
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <svg
                className="w-16 h-16 text-gray-600 mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                />
              </svg>
              <p className="text-gray-400 text-lg">No vendors found</p>
              <p className="text-gray-600 text-sm mt-2">
                {searchTerm || filter !== 'all' ? 'Try a different search term or filter' : 'No vendors registered yet'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-kohedha-light-gray">
                    <tr>
                      <th className="px-4 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Company / Email
                      </th>
                      <th className="px-4 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Category
                      </th>
                      <th className="px-4 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Location
                      </th>
                      <th className="px-4 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-4 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Staff
                      </th>
                      <th className="px-4 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Joined
                      </th>
                      <th className="px-4 py-4 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kohedha-light-gray">
                    {visibleRows.map(({ id, vendor, tenant }) => (
                      <tr key={id} className="hover:bg-kohedha-light-gray/50 transition-colors">
                        <td className="px-4 py-4">
                          <div>
                            <div className="flex items-center gap-2">
                              {tenant ? (
                                <Link href={`/dashboard/vendors/${id}`} className="text-sm font-medium text-white hover:text-kohedha-yellow transition-colors">
                                  {vendor?.companyName || tenant.name}
                                </Link>
                              ) : (
                                <span className="text-sm font-medium text-white">{vendor?.companyName || 'Unnamed Company'}</span>
                              )}
                              {tenant?.source === 'self_signup' && (
                                <span className="px-2 py-0.5 text-[11px] font-medium bg-white/5 text-gray-400 rounded-full">Signed up</span>
                              )}
                            </div>
                            <div className="text-sm text-gray-400">{vendor?.email ?? tenant?.adminEmail}</div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm text-gray-300">
                            {vendor?.businessCategory || '-'}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm text-gray-300">
                            {vendor?.location?.city || '-'}
                            {vendor?.location?.district && `, ${vendor.location.district}`}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-col items-start gap-1.5">
                            {tenant ? (
                              <div className="flex flex-wrap gap-1.5">
                                <StatusPill status={tenant.status} />
                                {tenant.review && tenant.status !== 'provisioning' && <ReviewPill status={tenant.review.status} />}
                              </div>
                            ) : (
                              <span className="px-2 py-1 text-xs font-medium bg-white/5 text-gray-400 rounded-full">No venue</span>
                            )}
                            {vendor && getStatusBadge(vendor)}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div
                            className={`text-sm tabular-nums ${
                              tenant && tenant.usage.members >= tenant.limits.maxStaff ? 'text-kohedha-yellow' : 'text-gray-300'
                            }`}
                          >
                            {tenant ? `${tenant.usage.members}/${tenant.limits.maxStaff}` : '-'}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-sm text-gray-400">
                            {new Date(vendor?.createdAt ?? tenant!.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {tenant && (
                              <button
                                onClick={() => router.push(`/dashboard/vendors/${id}`)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 bg-kohedha-light-gray text-gray-300 hover:text-white hover:bg-kohedha-light-gray/70 rounded-lg font-medium text-sm transition-colors"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                Manage
                              </button>
                            )}
                            {vendor && (
                              <>
                                <button
                                  onClick={() => router.push(`/dashboard/vendors/${id}/payment-settings`)}
                                  title="Payment settings"
                                  aria-label="Payment settings"
                                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-kohedha-light-gray text-gray-300 hover:text-white hover:bg-kohedha-light-gray/70 rounded-lg font-medium text-sm transition-colors"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                  </svg>
                                  <span className="hidden 2xl:inline">Payment</span>
                                </button>
                                <button
                                  onClick={() => openImpersonateModal(vendor)}
                                  title="Impersonate"
                                  aria-label="Impersonate"
                                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-kohedha-yellow/10 text-kohedha-yellow hover:bg-kohedha-yellow/20 rounded-lg font-medium text-sm transition-colors"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                  </svg>
                                  <span className="hidden 2xl:inline">Impersonate</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.total > pagination.limit && (
                <div className="px-6 py-4 border-t border-kohedha-light-gray flex items-center justify-between">
                  <div className="text-sm text-gray-400">
                    Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
                    {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                    {pagination.total} vendors
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page === 1}
                      className="px-4 py-2 bg-kohedha-light-gray text-white rounded-lg hover:bg-kohedha-light-gray/70 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={
                        pagination.page >= Math.ceil(pagination.total / pagination.limit)
                      }
                      className="px-4 py-2 bg-kohedha-light-gray text-white rounded-lg hover:bg-kohedha-light-gray/70 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Impersonate Modal */}
      {showImpersonateModal && selectedVendor && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-2xl max-w-md w-full p-6">
            <h3 className="text-2xl font-bold text-white mb-4">
              Impersonate Vendor
            </h3>
            <div className="mb-6">
              <div className="bg-kohedha-light-gray rounded-lg p-4 mb-4">
                <p className="text-sm text-gray-400 mb-2">Vendor:</p>
                <p className="text-white font-medium">
                  {selectedVendor.companyName || 'Unnamed Company'}
                </p>
                <p className="text-gray-400 text-sm">{selectedVendor.email}</p>
              </div>

              <label className="block text-sm font-medium text-gray-300 mb-2">
                Reason (Optional)
              </label>
              <textarea
                value={impersonateReason}
                onChange={(e) => setImpersonateReason(e.target.value)}
                placeholder="e.g., Customer support, Debug issue"
                className="w-full px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent resize-none"
                rows={3}
              />
              <p className="text-xs text-gray-500 mt-2">
                This action will be logged in the audit trail
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowImpersonateModal(false)}
                disabled={impersonating}
                className="flex-1 px-4 py-3 bg-kohedha-light-gray text-white rounded-lg hover:bg-kohedha-light-gray/70 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                onClick={handleImpersonate}
                disabled={impersonating}
                className="flex-1 px-4 py-3 bg-kohedha-yellow text-kohedha-dark font-bold rounded-lg hover:bg-kohedha-yellow/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {impersonating ? 'Starting...' : 'Start Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
