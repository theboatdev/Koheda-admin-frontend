'use client';

import { Fragment, useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

// ─── Interfaces ────────────────────────────────────────────────────────────────

interface AdminData {
  _id: string;
  email: string;
  name?: string;
  role: string;
}

interface MobileUser {
  _id: string;
  firebaseUid: string;
  fullName: string;
  email: string;
  vibes: string[];
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

// ─── Main Component ────────────────────────────────────────────────────────────

export default function MmrUsersPage() {
  const router = useRouter();
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [users, setUsers] = useState<MobileUser[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: 50,
    totalPages: 1,
  });
  const [activeUserCount, setActiveUserCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';

  // ─── Fetch users ───────────────────────────────────────────────────────────

  const fetchUsers = useCallback(
    async (page = 1, search = '', silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const token = localStorage.getItem('admin_token');
        const params = new URLSearchParams({ page: String(page), limit: '50' });
        if (search.trim()) params.set('search', search.trim());

        const res = await fetch(`${apiUrl}/api/admin/mmr/users?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.status === 401 || res.status === 403) {
          router.push('/login');
          return;
        }

        const data = await res.json();

        if (data.success) {
          setUsers(data.data);
          setPagination(data.pagination);
          if (data.activeUserCount !== undefined) {
            setActiveUserCount(data.activeUserCount);
          }
        } else {
          setError(data.message || 'Failed to load users.');
        }
      } catch (err) {
        console.error('Error fetching users:', err);
        setError(
          'Could not reach the server. Please check your connection and try again.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiUrl, router],
  );

  // ─── Mount: auth check + initial fetch ─────────────────────────────────────

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    const raw = localStorage.getItem('admin_data');

    if (!token || !raw) {
      router.push('/login');
      return;
    }

    try {
      const parsed = JSON.parse(raw) as AdminData;
      if (parsed.role !== 'mmr_admin' && parsed.role !== 'super_admin') {
        router.push('/dashboard');
        return;
      }
      setAdminData(parsed);
    } catch {
      router.push('/login');
      return;
    }

    fetchUsers(1, '', false);
  }, [router, fetchUsers]);

  // ─── Search with debounce ──────────────────────────────────────────────────

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      fetchUsers(1, value, false);
    }, 400);
  };

  const clearSearch = () => {
    setSearchQuery('');
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    fetchUsers(1, '', false);
  };

  // ─── Pagination ────────────────────────────────────────────────────────────

  const handlePageChange = (newPage: number) => {
    fetchUsers(newPage, searchQuery, false);
  };

  // ─── Refresh ───────────────────────────────────────────────────────────────

  const handleRefresh = () => {
    fetchUsers(pagination.page, searchQuery, true);
  };

  // ─── Logout ────────────────────────────────────────────────────────────────

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_data');
    router.push('/login');
  };

  // ─── Expand/collapse row ───────────────────────────────────────────────────

  const toggleExpand = (userId: string) => {
    setExpandedUserId((prev) => (prev === userId ? null : userId));
  };

  // ─── Loading state ─────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-kohedha-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-kohedha-yellow/30 border-t-kohedha-yellow rounded-full animate-spin" />
          <p className="text-kohedha-yellow text-lg font-medium">
            Loading users…
          </p>
        </div>
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-kohedha-dark">
      {/* ── Navigation Bar ──────────────────────────────────────────────── */}
      <nav className="bg-kohedha-gray border-b border-kohedha-light-gray">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              <h1 className="text-2xl font-extrabold">
                <span className="text-kohedha-yellow">kohedha</span>
                <span className="text-kohedha-red">.</span>
              </h1>
              <span className="text-gray-400 font-medium">Registered Users</span>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/dashboard/mmr-dashboard')}
                className="px-3 py-1.5 text-sm text-kohedha-yellow hover:text-kohedha-yellow/80 transition-colors"
              >
                ← Rally Performance
              </button>
              {adminData?.role === 'super_admin' && (
                <button
                  onClick={() => router.push('/dashboard')}
                  className="px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
                >
                  Admin Dashboard
                </button>
              )}
              <div className="text-right">
                <p className="text-sm font-medium text-gray-300">
                  {adminData?.name || adminData?.email}
                </p>
                <p className="text-xs text-gray-500 capitalize">
                  {adminData?.role === 'mmr_admin' ? 'MMR Admin' : 'Super Admin'}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium text-kohedha-dark bg-kohedha-yellow rounded-lg hover:bg-kohedha-yellow/90 transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-white mb-1">
              Registered Users
            </h2>
            <p className="text-gray-400">
              Active mobile app users registered on the platform.
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 bg-kohedha-gray border border-kohedha-light-gray text-gray-300 rounded-lg hover:border-kohedha-yellow/50 hover:text-white transition-colors disabled:opacity-50"
          >
            <svg
              className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {/* ── Error Banner ────────────────────────────────────────────── */}
        {error && (
          <div className="mb-6 bg-kohedha-red/10 border border-kohedha-red/30 text-kohedha-red px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* ── Stats Row ───────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
            <p className="text-gray-400 text-sm font-medium mb-1">
              Total Active Users
            </p>
            <p className="text-3xl font-bold text-kohedha-yellow">
              {activeUserCount}
            </p>
          </div>
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
            <p className="text-gray-400 text-sm font-medium mb-1">
              Showing (Filtered)
            </p>
            <p className="text-3xl font-bold text-white">{pagination.total}</p>
          </div>
        </div>

        {/* ── Search Bar ──────────────────────────────────────────────── */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by name…"
              className="w-full pl-10 pr-10 py-2.5 bg-kohedha-gray border border-kohedha-light-gray rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow/50 focus:border-kohedha-yellow/50 transition-all text-sm"
            />
            {searchQuery && (
              <button
                onClick={clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* ── Users Table ─────────────────────────────────────────────── */}
        <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl overflow-hidden">
          {users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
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
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              <p className="text-gray-400 text-lg">No users found</p>
              <p className="text-gray-600 text-sm mt-1">
                {searchQuery
                  ? `No users matching "${searchQuery}".`
                  : 'No active users registered yet.'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-kohedha-light-gray">
                    <tr>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider w-8" />
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Email
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Vibes
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Registered
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kohedha-light-gray">
                    {users.map((user) => (
                      <Fragment key={user._id}>
                        <tr
                          className="hover:bg-kohedha-light-gray/40 transition-colors cursor-pointer"
                          onClick={() => toggleExpand(user._id)}
                        >
                          {/* Expand chevron */}
                          <td className="px-5 py-4">
                            <svg
                              className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${
                                expandedUserId === user._id ? 'rotate-90' : ''
                              }`}
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 5l7 7-7 7"
                              />
                            </svg>
                          </td>
                          {/* Name */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-kohedha-yellow/10 border border-kohedha-yellow/30 flex items-center justify-center flex-shrink-0">
                                <span className="text-kohedha-yellow font-bold text-xs">
                                  {user.fullName.charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <span className="text-sm font-medium text-white">
                                {user.fullName}
                              </span>
                            </div>
                          </td>
                          {/* Email */}
                          <td className="px-5 py-4">
                            <span className="text-sm text-gray-400">
                              {user.email}
                            </span>
                          </td>
                          {/* Status */}
                          <td className="px-5 py-4">
                            <span
                              className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                                user.isActive
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : 'bg-red-500/10 text-red-400'
                              }`}
                            >
                              {user.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          {/* Vibes */}
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {user.vibes.slice(0, 3).map((vibe) => (
                                <span
                                  key={vibe}
                                  className="px-2 py-0.5 text-[10px] font-medium bg-kohedha-light-gray text-gray-300 rounded-full"
                                >
                                  {vibe}
                                </span>
                              ))}
                              {user.vibes.length > 3 && (
                                <span className="px-2 py-0.5 text-[10px] font-medium bg-kohedha-light-gray text-gray-500 rounded-full">
                                  +{user.vibes.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          {/* Registered */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-sm text-gray-400">
                              {formatShortDate(user.createdAt)}
                            </span>
                          </td>
                        </tr>

                        {/* Expanded Detail Row */}
                        {expandedUserId === user._id && (
                          <tr key={`${user._id}-detail`}>
                            <td
                              colSpan={6}
                              className="bg-kohedha-dark/50 px-5 py-5"
                            >
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl ml-12">
                                <div>
                                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
                                    Firebase UID
                                  </p>
                                  <p className="text-xs text-gray-300 font-mono break-all">
                                    {user.firebaseUid}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
                                    Mongo ID
                                  </p>
                                  <p className="text-xs text-gray-300 font-mono break-all">
                                    {user._id}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
                                    Created At
                                  </p>
                                  <p className="text-xs text-gray-300">
                                    {formatDate(user.createdAt)}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
                                    Updated At
                                  </p>
                                  <p className="text-xs text-gray-300">
                                    {formatDate(user.updatedAt)}
                                  </p>
                                </div>
                                {user.vibes.length > 0 && (
                                  <div className="col-span-2 md:col-span-4">
                                    <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-1.5">
                                      All Vibes
                                    </p>
                                    <div className="flex flex-wrap gap-1.5">
                                      {user.vibes.map((vibe) => (
                                        <span
                                          key={vibe}
                                          className="px-2.5 py-1 text-xs font-medium bg-kohedha-light-gray text-gray-300 rounded-full"
                                        >
                                          {vibe}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="px-5 py-4 border-t border-kohedha-light-gray flex items-center justify-between">
                  <p className="text-sm text-gray-400">
                    Showing {(pagination.page - 1) * pagination.limit + 1}–
                    {Math.min(
                      pagination.page * pagination.limit,
                      pagination.total,
                    )}{' '}
                    of {pagination.total} users
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page === 1}
                      className="px-4 py-2 bg-kohedha-light-gray text-white rounded-lg text-sm hover:bg-kohedha-light-gray/70 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page >= pagination.totalPages}
                      className="px-4 py-2 bg-kohedha-light-gray text-white rounded-lg text-sm hover:bg-kohedha-light-gray/70 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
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
    </div>
  );
}
