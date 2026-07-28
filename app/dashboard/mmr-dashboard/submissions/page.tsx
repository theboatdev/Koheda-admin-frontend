'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface AdminData {
  _id: string;
  email: string;
  name?: string;
  role: string;
}

interface RallySubmission {
  _id: string;
  location: 1 | 2 | 3;
  driverId: string;
  driverName: string;
  question: string;
  answer: string;
  submittedBy: string;
  createdAt: string;
  dealId?: {
    dealName: string;
    rallyLocation: number;
  };
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface CheckpointStats {
  [key: number]: number;
}

const CHECKPOINT_LABELS: Record<number, string> = {
  1: 'Checkpoint 1',
  2: 'Checkpoint 2',
  3: 'Checkpoint 3',
};

export default function MmrSubmissionsPage() {
  const router = useRouter();
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [submissions, setSubmissions] = useState<RallySubmission[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: 50,
    totalPages: 1,
  });
  const [checkpointStats, setCheckpointStats] = useState<CheckpointStats>({});
  const [locationFilter, setLocationFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';

  const fetchSubmissions = useCallback(
    async (page = 1, location = locationFilter, silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const token = localStorage.getItem('admin_token');
        const params = new URLSearchParams({ page: String(page), limit: '50' });
        if (location) params.set('location', location);

        const res = await fetch(`${apiUrl}/api/admin/mmr/submissions?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();

        if (data.success) {
          setSubmissions(data.data);
          setPagination(data.pagination);
          setCheckpointStats(data.checkpointStats || {});
        } else {
          setError(data.message || 'Failed to load submissions.');
        }
      } catch (err) {
        console.error('Error fetching submissions:', err);
        setError(
          'Could not reach the server. Please check your connection and try again.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // Note: `location` is always passed explicitly by every caller below, so
    // `locationFilter` intentionally isn't a dependency here. Including it would
    // recreate this callback on every filter change, which re-triggers the
    // mount effect (since it depends on this function) and causes it to
    // re-fetch the unfiltered list right after a filtered fetch, clobbering
    // the result until the reference stabilizes on the next click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apiUrl],
  );

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    const raw = localStorage.getItem('admin_data');

    if (!token || !raw) {
      router.push('/login');
      return;
    }

    try {
      const parsed = JSON.parse(raw) as AdminData;
      // Only super_admin and mmr_admin may access this page
      if (parsed.role !== 'mmr_admin' && parsed.role !== 'super_admin') {
        router.push('/dashboard');
        return;
      }
      setAdminData(parsed);
    } catch {
      router.push('/login');
      return;
    }

    fetchSubmissions(1, '', false);
  }, [router, fetchSubmissions]);

  const handleFilterChange = (loc: string) => {
    setLocationFilter(loc);
    fetchSubmissions(1, loc, false);
  };

  const handlePageChange = (newPage: number) => {
    fetchSubmissions(newPage, locationFilter, false);
  };

  const handleRefresh = () => {
    fetchSubmissions(pagination.page, locationFilter, true);
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_data');
    router.push('/login');
  };

  const totalSubmissions = Object.values(checkpointStats).reduce((a, b) => a + b, 0);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const checkpointColor = (loc: number) => {
    if (loc === 1) return 'bg-blue-500/10 text-blue-400';
    if (loc === 2) return 'bg-purple-500/10 text-purple-400';
    return 'bg-orange-500/10 text-orange-400';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-kohedha-dark">
        <div className="text-kohedha-yellow text-xl">Loading MMR data...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-kohedha-dark">
      {/* Navigation Bar */}
      <nav className="bg-kohedha-gray border-b border-kohedha-light-gray">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              <h1 className="text-2xl font-extrabold">
                <span className="text-kohedha-yellow">kohedha</span>
                <span className="text-kohedha-red">.</span>
              </h1>
              <span className="text-gray-400 font-medium">MMR Submissions</span>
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
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-white mb-1">MMR Rally Submissions</h2>
            <p className="text-gray-400">Read-only view of all driver checkpoint answers.</p>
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
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-6 bg-kohedha-red/10 border border-kohedha-red/30 text-kohedha-red px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
            <p className="text-gray-400 text-sm font-medium mb-1">Total Submissions</p>
            <p className="text-3xl font-bold text-white">{totalSubmissions}</p>
          </div>
          {[1, 2, 3].map((loc) => (
            <div key={loc} className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl p-5">
              <p className="text-gray-400 text-sm font-medium mb-1">Checkpoint {loc}</p>
              <p className="text-3xl font-bold text-white">{checkpointStats[loc] ?? 0}</p>
            </div>
          ))}
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6">
          {[{ label: 'All Checkpoints', value: '' }, ...([1, 2, 3] as const).map((n) => ({ label: `Checkpoint ${n}`, value: String(n) }))].map(
            (opt) => (
              <button
                key={opt.value}
                onClick={() => handleFilterChange(opt.value)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  locationFilter === opt.value
                    ? 'bg-kohedha-yellow text-kohedha-dark'
                    : 'bg-kohedha-gray border border-kohedha-light-gray text-gray-400 hover:text-white hover:border-gray-600'
                }`}
              >
                {opt.label}
              </button>
            ),
          )}
        </div>

        {/* Submissions Table */}
        <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl overflow-hidden">
          {submissions.length === 0 ? (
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
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
              <p className="text-gray-400 text-lg">No submissions yet</p>
              <p className="text-gray-600 text-sm mt-1">
                {locationFilter
                  ? `No answers submitted for Checkpoint ${locationFilter}.`
                  : 'No rally answers have been submitted yet.'}
              </p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-kohedha-light-gray">
                    <tr>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Checkpoint
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Driver ID
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Driver Name
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Question
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Answer
                      </th>
                      <th className="px-5 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Submitted At
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-kohedha-light-gray">
                    {submissions.map((sub) => (
                      <tr key={sub._id} className="hover:bg-kohedha-light-gray/40 transition-colors">
                        <td className="px-5 py-4">
                          <span
                            className={`px-2.5 py-1 text-xs font-semibold rounded-full ${checkpointColor(sub.location)}`}
                          >
                            {CHECKPOINT_LABELS[sub.location]}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm font-mono text-gray-300">{sub.driverId}</span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm font-medium text-white">{sub.driverName}</span>
                        </td>
                        <td className="px-5 py-4 max-w-xs">
                          <p className="text-sm text-gray-400 line-clamp-2">{sub.question}</p>
                        </td>
                        <td className="px-5 py-4 max-w-xs">
                          <p className="text-sm text-white">{sub.answer}</p>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="text-sm text-gray-400">{formatDate(sub.createdAt)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="px-5 py-4 border-t border-kohedha-light-gray flex items-center justify-between">
                  <p className="text-sm text-gray-400">
                    Showing{' '}
                    {(pagination.page - 1) * pagination.limit + 1}–
                    {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                    {pagination.total} submissions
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
