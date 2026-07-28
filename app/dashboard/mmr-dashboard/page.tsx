'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

// ─── Interfaces ────────────────────────────────────────────────────────────────

interface AdminData {
  _id: string;
  email: string;
  name?: string;
  role: string;
}

interface RallyPerformanceUser {
  _id: string;
  fullName: string;
  email: string;
  registeredAt: string;
  totalSubmissions: number;
  checkpointsCompleted: number;
  totalCheckpoints: number;
  completionRate: number;
  allCheckpointsCompleted: boolean;
  missingCheckpoints: number[];
  latestDriverName: string | null;
  firstSubmissionAt: string | null;
  lastSubmissionAt: string | null;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface LatestSubmission {
  _id: string;
  location: number;
  dealId?: { _id: string; dealName: string; rallyLocation: number };
  driverId: string;
  driverName: string;
  question: string;
  answer: string;
  submittedBy: string;
  createdAt: string;
  updatedAt: string;
}

interface CheckpointProgress {
  completed: boolean;
  submissionCount: number;
  latestSubmission: LatestSubmission | null;
}

interface UserDetailData {
  user: {
    _id: string;
    fullName: string;
    email: string;
    vibes: string[];
    isActive: boolean;
    registeredAt: string;
  };
  summary: {
    totalSubmissions: number;
    checkpointsCompleted: number;
    totalCheckpoints: number;
    completionRate: number;
    allCheckpointsCompleted: boolean;
    missingCheckpoints: number[];
    firstSubmissionAt: string | null;
    lastSubmissionAt: string | null;
  };
  checkpointProgress: Record<string, CheckpointProgress>;
  submissions: Array<{
    _id: string;
    location: number;
    driverId?: string;
    driverName?: string;
    question: string;
    answer: string;
    createdAt: string;
  }>;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

const CHECKPOINT_COLORS: Record<number, string> = {
  1: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  2: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  3: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  4: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  5: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  6: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
};

const CHECKPOINT_DOT_COLORS: Record<number, string> = {
  1: 'bg-blue-400',
  2: 'bg-purple-400',
  3: 'bg-orange-400',
  4: 'bg-emerald-400',
  5: 'bg-pink-400',
  6: 'bg-cyan-400',
};

const formatDate = (iso: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatShortDate = (iso: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

// ─── Main Component ────────────────────────────────────────────────────────────

export default function MmrDashboardPage() {
  const router = useRouter();
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [users, setUsers] = useState<RallyPerformanceUser[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: 50,
    totalPages: 1,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Detail panel state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<UserDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';

  // ─── Fetch rally performance list ──────────────────────────────────────────

  const fetchUsers = useCallback(
    async (page = 1, search = '', silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const token = localStorage.getItem('admin_token');
        const params = new URLSearchParams({ page: String(page), limit: '50' });
        if (search.trim()) params.set('search', search.trim());

        const res = await fetch(
          `${apiUrl}/api/admin/mmr/users/rally-performance?${params}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );

        if (res.status === 401 || res.status === 403) {
          router.push('/login');
          return;
        }

        const data = await res.json();

        if (data.success) {
          setUsers(data.data);
          setPagination(data.pagination);
        } else {
          setError(data.message || 'Failed to load rally performance data.');
        }
      } catch (err) {
        console.error('Error fetching rally performance:', err);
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

  // ─── Fetch user detail ─────────────────────────────────────────────────────

  const fetchUserDetail = useCallback(
    async (userId: string) => {
      setDetailLoading(true);
      setDetailError(null);
      setDetailData(null);

      try {
        const token = localStorage.getItem('admin_token');
        const res = await fetch(
          `${apiUrl}/api/admin/mmr/users/${userId}/rally-performance`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const data = await res.json();

        if (data.success) {
          setDetailData(data.data);
        } else {
          setDetailError(data.message || 'Failed to load user details.');
        }
      } catch (err) {
        console.error('Error fetching user detail:', err);
        setDetailError('Could not load user details.');
      } finally {
        setDetailLoading(false);
      }
    },
    [apiUrl],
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

  // ─── CSV Export ────────────────────────────────────────────────────────────

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const token = localStorage.getItem('admin_token');
      const allUsers: RallyPerformanceUser[] = [];
      let page = 1;
      let totalPages = 1;

      // Fetch all pages
      while (page <= totalPages) {
        const params = new URLSearchParams({
          page: String(page),
          limit: '200',
        });
        if (searchQuery.trim()) params.set('search', searchQuery.trim());

        const res = await fetch(
          `${apiUrl}/api/admin/mmr/users/rally-performance?${params}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const data = await res.json();

        if (data.success) {
          allUsers.push(...data.data);
          totalPages = data.pagination.totalPages;
        } else {
          break;
        }
        page++;
      }

      // Build CSV
      const headers = [
        'User Name',
        'Email',
        'Checkpoints Completed',
        'Total Checkpoints',
        'Total Submissions',
        'Completion Rate',
        'Missing Checkpoints',
        'First Submission',
        'Last Submission',
        'Registered At',
      ];

      const rows = allUsers.map((u) => [
        `"${u.fullName}"`,
        `"${u.email}"`,
        u.checkpointsCompleted,
        u.totalCheckpoints,
        u.totalSubmissions,
        `${Math.round(u.completionRate * 100)}%`,
        `"${u.missingCheckpoints.join(', ') || 'None'}"`,
        `"${u.firstSubmissionAt ? formatDate(u.firstSubmissionAt) : 'N/A'}"`,
        `"${u.lastSubmissionAt ? formatDate(u.lastSubmissionAt) : 'N/A'}"`,
        `"${formatDate(u.registeredAt)}"`,
      ]);

      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join(
        '\n',
      );
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      link.href = url;
      link.download = `mmr-rally-performance-${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('CSV export error:', err);
      setError('Failed to export CSV. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  // ─── Detail panel ──────────────────────────────────────────────────────────

  const openDetail = (userId: string) => {
    setSelectedUserId(userId);
    fetchUserDetail(userId);
  };

  const closeDetail = () => {
    setSelectedUserId(null);
    setDetailData(null);
    setDetailError(null);
  };

  // ─── Logout ────────────────────────────────────────────────────────────────

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_data');
    router.push('/login');
  };

  // ─── Computed stats ────────────────────────────────────────────────────────

  const totalUsersShown = pagination.total;
  const totalSubmissionsSum = users.reduce((acc, u) => acc + u.totalSubmissions, 0);
  const avgCompletionRate =
    users.length > 0
      ? users.reduce((acc, u) => acc + u.completionRate, 0) / users.length
      : 0;
  const fullyCompletedCount = users.filter((u) => u.allCheckpointsCompleted).length;

  // ─── Loading state ─────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-kohedha-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-kohedha-yellow/30 border-t-kohedha-yellow rounded-full animate-spin" />
          <p className="text-kohedha-yellow text-lg font-medium">
            Loading rally performance…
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
              <span className="text-gray-400 font-medium">MMR Dashboard</span>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/dashboard/mmr-dashboard/users')}
                className="px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
              >
                Registered Users
              </button>
              <span className="text-gray-600">|</span>
              <button
                onClick={() => router.push('/dashboard/mmr-dashboard/submissions')}
                className="px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
              >
                Raw Submissions
              </button>
              {adminData?.role === 'super_admin' && (
                <button
                  onClick={() => router.push('/dashboard')}
                  className="px-3 py-1.5 text-sm text-gray-400 hover:text-white transition-colors"
                >
                  ← Admin Dashboard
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
              Rally Performance
            </h2>
            <p className="text-gray-400">
              User checkpoint progress and submission tracking.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Export CSV button */}
            <button
              onClick={handleExportCsv}
              disabled={exporting || users.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-kohedha-gray border border-kohedha-light-gray text-gray-300 rounded-lg hover:border-emerald-500/50 hover:text-emerald-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {exporting ? (
                <div className="w-4 h-4 border-2 border-gray-500 border-t-emerald-400 rounded-full animate-spin" />
              ) : (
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
                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              )}
              {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
            {/* Refresh button */}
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
        </div>

        {/* ── Error Banner ────────────────────────────────────────────── */}
        {error && (
          <div className="mb-6 bg-kohedha-red/10 border border-kohedha-red/30 text-kohedha-red px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* ── Stats Row ───────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
            <p className="text-gray-400 text-sm font-medium mb-1">Total Users</p>
            <p className="text-3xl font-bold text-white">{totalUsersShown}</p>
          </div>
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
            <p className="text-gray-400 text-sm font-medium mb-1">
              Total Submissions
            </p>
            <p className="text-3xl font-bold text-white">{totalSubmissionsSum}</p>
          </div>
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
            <p className="text-gray-400 text-sm font-medium mb-1">
              Avg. Completion
            </p>
            <p className="text-3xl font-bold text-white">
              {Math.round(avgCompletionRate * 100)}%
            </p>
          </div>
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
            <p className="text-gray-400 text-sm font-medium mb-1">
              Fully Completed
            </p>
            <p className="text-3xl font-bold text-emerald-400">
              {fullyCompletedCount}
            </p>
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
              placeholder="Search by user name…"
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

        {/* ── Performance Table ────────────────────────────────────────── */}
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
                  : 'No active users with rally data yet.'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-kohedha-light-gray">
                    <tr>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        User
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Checkpoints
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Submissions
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Completion
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Last Submission
                      </th>
                      <th className="px-5 py-4 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kohedha-light-gray">
                    {users.map((user) => {
                      const pct = Math.round(user.completionRate * 100);
                      return (
                        <tr
                          key={user._id}
                          className="hover:bg-kohedha-light-gray/40 transition-colors cursor-pointer"
                          onClick={() => openDetail(user._id)}
                        >
                          {/* User */}
                          <td className="px-5 py-4">
                            <div>
                              <p className="text-sm font-medium text-white">
                                {user.fullName}
                              </p>
                              <p className="text-xs text-gray-500">{user.email}</p>
                            </div>
                          </td>
                          {/* Checkpoints Progress */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <div className="flex gap-1">
                                {[1, 2, 3, 4, 5, 6].map((cp) => (
                                  <div
                                    key={cp}
                                    className={`w-5 h-5 rounded-sm flex items-center justify-center text-[10px] font-bold ${
                                      !user.missingCheckpoints.includes(cp)
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : 'bg-gray-700/50 text-gray-600'
                                    }`}
                                    title={`Checkpoint ${cp}: ${!user.missingCheckpoints.includes(cp) ? 'Completed' : 'Pending'}`}
                                  >
                                    {cp}
                                  </div>
                                ))}
                              </div>
                              <span className="text-xs text-gray-400 ml-1">
                                {user.checkpointsCompleted}/{user.totalCheckpoints}
                              </span>
                            </div>
                          </td>
                          {/* Submissions */}
                          <td className="px-5 py-4">
                            <span className="text-sm text-white font-medium">
                              {user.totalSubmissions}
                            </span>
                          </td>
                          {/* Completion Rate */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-20 h-2 bg-gray-700 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    pct === 100
                                      ? 'bg-emerald-400'
                                      : pct >= 50
                                        ? 'bg-kohedha-yellow'
                                        : 'bg-orange-400'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span
                                className={`text-xs font-semibold ${
                                  pct === 100
                                    ? 'text-emerald-400'
                                    : pct >= 50
                                      ? 'text-kohedha-yellow'
                                      : 'text-orange-400'
                                }`}
                              >
                                {pct}%
                              </span>
                            </div>
                          </td>
                          {/* Last Submission */}
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-sm text-gray-400">
                              {formatDate(user.lastSubmissionAt)}
                            </span>
                          </td>
                          {/* Actions */}
                          <td className="px-5 py-4 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                openDetail(user._id);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-kohedha-yellow border border-kohedha-yellow/30 rounded-lg hover:bg-kohedha-yellow/10 transition-colors"
                            >
                              View Details
                              <svg
                                className="w-3.5 h-3.5"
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
                            </button>
                          </td>
                        </tr>
                      );
                    })}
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

      {/* ── Detail Slide-over Panel ─────────────────────────────────────── */}
      {selectedUserId && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 z-40 transition-opacity"
            onClick={closeDetail}
          />

          {/* Panel */}
          <div className="fixed inset-y-0 right-0 w-full max-w-2xl bg-kohedha-dark border-l border-kohedha-light-gray z-50 overflow-y-auto shadow-2xl animate-slide-in">
            {/* Panel Header */}
            <div className="sticky top-0 bg-kohedha-dark/95 backdrop-blur-sm border-b border-kohedha-light-gray px-6 py-4 flex items-center justify-between z-10">
              <h3 className="text-lg font-bold text-white">User Detail</h3>
              <button
                onClick={closeDetail}
                className="p-2 text-gray-400 hover:text-white hover:bg-kohedha-light-gray rounded-lg transition-colors"
              >
                <svg
                  className="w-5 h-5"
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
            </div>

            {/* Panel Body */}
            <div className="p-6">
              {detailLoading && (
                <div className="flex flex-col items-center justify-center py-20">
                  <div className="w-8 h-8 border-2 border-kohedha-yellow/30 border-t-kohedha-yellow rounded-full animate-spin" />
                  <p className="text-gray-400 mt-4 text-sm">Loading details…</p>
                </div>
              )}

              {detailError && (
                <div className="bg-kohedha-red/10 border border-kohedha-red/30 text-kohedha-red px-4 py-3 rounded-lg text-sm">
                  {detailError}
                </div>
              )}

              {detailData && (
                <div className="space-y-6">
                  {/* ── User Info Card ──────────────────────────────────── */}
                  <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
                    <div className="flex items-start gap-4">
                      {/* Avatar */}
                      <div className="w-12 h-12 rounded-full bg-kohedha-yellow/10 border border-kohedha-yellow/30 flex items-center justify-center flex-shrink-0">
                        <span className="text-kohedha-yellow font-bold text-lg">
                          {detailData.user.fullName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-lg font-bold text-white truncate">
                            {detailData.user.fullName}
                          </h4>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                              detailData.user.isActive
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : 'bg-red-500/10 text-red-400'
                            }`}
                          >
                            {detailData.user.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <p className="text-sm text-gray-400">
                          {detailData.user.email}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Registered {formatShortDate(detailData.user.registeredAt)}
                        </p>
                        {/* Vibes */}
                        {detailData.user.vibes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {detailData.user.vibes.map((vibe) => (
                              <span
                                key={vibe}
                                className="px-2 py-0.5 text-[10px] font-medium bg-kohedha-light-gray text-gray-300 rounded-full"
                              >
                                {vibe}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ── Summary Stats ──────────────────────────────────── */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-white">
                        {detailData.summary.totalSubmissions}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Total Submissions
                      </p>
                    </div>
                    <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-white">
                        {detailData.summary.checkpointsCompleted}
                        <span className="text-sm text-gray-500 font-normal">
                          /{detailData.summary.totalCheckpoints}
                        </span>
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        Checkpoints Completed
                      </p>
                    </div>
                    <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-4 text-center">
                      <p
                        className={`text-2xl font-bold ${
                          detailData.summary.allCheckpointsCompleted
                            ? 'text-emerald-400'
                            : 'text-kohedha-yellow'
                        }`}
                      >
                        {Math.round(detailData.summary.completionRate * 100)}%
                      </p>
                      <p className="text-xs text-gray-400 mt-1">Completion Rate</p>
                    </div>
                    <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-4 text-center">
                      <p className="text-2xl font-bold text-white">
                        {detailData.summary.missingCheckpoints.length === 0 ? (
                          <span className="text-emerald-400">✓ All</span>
                        ) : (
                          detailData.summary.missingCheckpoints.join(', ')
                        )}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">
                        {detailData.summary.missingCheckpoints.length === 0
                          ? 'All Completed'
                          : 'Missing Checkpoints'}
                      </p>
                    </div>
                  </div>

                  {/* ── Checkpoint Progress Grid ───────────────────────── */}
                  <div>
                    <h5 className="text-sm font-semibold text-gray-300 mb-3 uppercase tracking-wider">
                      Checkpoint Progress
                    </h5>
                    <div className="grid grid-cols-2 gap-3">
                      {[1, 2, 3, 4, 5, 6].map((cp) => {
                        const key = String(cp);
                        const progress = detailData.checkpointProgress[key];
                        if (!progress) {
                          return (
                            <div
                              key={cp}
                              className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-4"
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span
                                  className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${CHECKPOINT_COLORS[cp]}`}
                                >
                                  CP {cp}
                                </span>
                                <span className="text-xs text-gray-600">
                                  No data
                                </span>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <div
                            key={cp}
                            className={`bg-kohedha-gray border rounded-xl p-4 ${
                              progress.completed
                                ? 'border-emerald-500/20'
                                : 'border-kohedha-light-gray'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <span
                                className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${CHECKPOINT_COLORS[cp]}`}
                              >
                                CP {cp}
                              </span>
                              {progress.completed ? (
                                <span className="flex items-center gap-1 text-xs text-emerald-400">
                                  <svg
                                    className="w-3.5 h-3.5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M5 13l4 4L19 7"
                                    />
                                  </svg>
                                  Done
                                </span>
                              ) : (
                                <span className="text-xs text-gray-500">
                                  Pending
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-gray-500 mb-2">
                              {progress.submissionCount} submission
                              {progress.submissionCount !== 1 ? 's' : ''}
                            </p>
                            {progress.latestSubmission && (
                              <div className="bg-kohedha-dark/50 rounded-lg p-2.5 space-y-1">
                                <p className="text-[11px] text-gray-400 line-clamp-2">
                                  <span className="text-gray-500">Q: </span>
                                  {progress.latestSubmission.question}
                                </p>
                                <p className="text-[11px] text-white font-medium">
                                  <span className="text-gray-500">A: </span>
                                  {progress.latestSubmission.answer}
                                </p>
                                <p className="text-[10px] text-gray-600">
                                  {formatDate(
                                    progress.latestSubmission.createdAt,
                                  )}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* ── Submission Timeline ─────────────────────────────── */}
                  {detailData.submissions.length > 0 && (
                    <div>
                      <h5 className="text-sm font-semibold text-gray-300 mb-3 uppercase tracking-wider">
                        Submission History
                      </h5>
                      <div className="space-y-2">
                        {detailData.submissions.map((sub, idx) => (
                          <div
                            key={sub._id || idx}
                            className="bg-kohedha-gray border border-kohedha-light-gray rounded-lg p-4 flex gap-3"
                          >
                            {/* Checkpoint dot */}
                            <div className="flex flex-col items-center pt-1">
                              <div
                                className={`w-3 h-3 rounded-full ${CHECKPOINT_DOT_COLORS[sub.location] || 'bg-gray-500'}`}
                              />
                              {idx < detailData.submissions.length - 1 && (
                                <div className="w-px flex-1 bg-kohedha-light-gray mt-1" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${CHECKPOINT_COLORS[sub.location] || 'bg-gray-500/10 text-gray-400 border-gray-500/20'}`}
                                >
                                  Checkpoint {sub.location}
                                </span>
                                <span className="text-[10px] text-gray-500">
                                  {formatDate(sub.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs text-gray-400 line-clamp-1">
                                {sub.question}
                              </p>
                              <p className="text-sm text-white font-medium mt-0.5">
                                {sub.answer}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── Slide-in animation ──────────────────────────────────────────── */}
      <style jsx>{`
        @keyframes slideIn {
          from {
            transform: translateX(100%);
          }
          to {
            transform: translateX(0);
          }
        }
        .animate-slide-in {
          animation: slideIn 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
