'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface AdminUser {
  _id: string;
  email: string;
  name?: string;
  role: string;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

interface CreateAdminForm {
  email: string;
  name: string;
  password: string;
}

export default function ManageAdminsPage() {
  const router = useRouter();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState<CreateAdminForm>({ email: '', name: '', password: '' });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');
  const [newAdminCredentials, setNewAdminCredentials] = useState<{ email: string; password: string } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    const data = localStorage.getItem('admin_data');

    if (!token || !data) {
      router.push('/login');
      return;
    }

    try {
      const adminData = JSON.parse(data);
      if (adminData.role !== 'super_admin') {
        router.push('/dashboard');
        return;
      }
    } catch {
      router.push('/login');
      return;
    }

    fetchAdmins();
  }, [router]);

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${apiUrl}/api/admin/admins`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) {
        setAdmins(data.data);
      }
    } catch (error) {
      console.error('Error fetching admins:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.email || !form.password) {
      setFormError('Email and password are required.');
      return;
    }
    if (form.password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }

    setCreating(true);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${apiUrl}/api/admin/admins`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (data.success) {
        setNewAdminCredentials({ email: form.email, password: form.password });
        setForm({ email: '', name: '', password: '' });
        setShowCreateForm(false);
        fetchAdmins();
      } else {
        setFormError(data.message || 'Failed to create admin.');
      }
    } catch (error) {
      console.error('Error creating admin:', error);
      setFormError('Something went wrong. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (admin: AdminUser) => {
    setTogglingId(admin._id);
    try {
      const token = localStorage.getItem('admin_token');
      const response = await fetch(`${apiUrl}/api/admin/admins/${admin._id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.success) {
        setAdmins((prev) =>
          prev.map((a) => (a._id === admin._id ? { ...a, isActive: !a.isActive } : a))
        );
      } else {
        alert(data.message || 'Failed to update status.');
      }
    } catch (error) {
      console.error('Error toggling admin status:', error);
      alert('Something went wrong.');
    } finally {
      setTogglingId(null);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return 'Never';
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="min-h-screen bg-kohedha-dark">
      {/* Navigation Bar */}
      <nav className="bg-kohedha-gray border-b border-kohedha-light-gray">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              <button onClick={() => router.push('/dashboard')} className="text-2xl font-extrabold">
                <span className="text-kohedha-yellow">kohedha</span>
                <span className="text-kohedha-red">.</span>
              </button>
              <span className="text-gray-400">/ Manage Admins</span>
            </div>
            <button
              onClick={() => router.push('/dashboard')}
              className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
            >
              ← Back to Dashboard
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-start justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-white mb-2">Admin Users</h2>
            <p className="text-gray-400">Create and manage platform admin accounts.</p>
          </div>
          <button
            onClick={() => {
              setShowCreateForm(true);
              setFormError('');
              setNewAdminCredentials(null);
            }}
            className="flex items-center gap-2 px-5 py-2.5 bg-kohedha-yellow text-kohedha-dark font-bold rounded-lg hover:bg-kohedha-yellow/90 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Admin
          </button>
        </div>

        {/* New credentials banner — shown once after creation */}
        {newAdminCredentials && (
          <div className="mb-6 bg-green-900/30 border border-green-500/40 rounded-xl p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-green-400 font-semibold mb-1">Admin created successfully!</p>
                <p className="text-gray-300 text-sm mb-3">
                  Share these credentials with the new admin. They will not be shown again.
                </p>
                <div className="bg-kohedha-dark rounded-lg p-4 font-mono text-sm space-y-1">
                  <p>
                    <span className="text-gray-500">Email: </span>
                    <span className="text-white">{newAdminCredentials.email}</span>
                  </p>
                  <p>
                    <span className="text-gray-500">Password: </span>
                    <span className="text-kohedha-yellow">{newAdminCredentials.password}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setNewAdminCredentials(null)}
                className="text-gray-500 hover:text-white transition-colors shrink-0 mt-1"
                aria-label="Dismiss"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Admins Table */}
        <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-kohedha-yellow">Loading admins...</div>
            </div>
          ) : admins.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <svg className="w-16 h-16 text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <p className="text-gray-400 text-lg">No admin users yet</p>
              <p className="text-gray-600 text-sm mt-1">Create the first admin using the button above.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-kohedha-light-gray">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Name / Email
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Role
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Last Login
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-kohedha-light-gray">
                  {admins.map((admin) => (
                    <tr key={admin._id} className="hover:bg-kohedha-light-gray/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-white">{admin.name || '—'}</div>
                        <div className="text-sm text-gray-400">{admin.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${
                            admin.role === 'super_admin'
                              ? 'bg-kohedha-yellow/10 text-kohedha-yellow'
                              : 'bg-blue-500/10 text-blue-400'
                          }`}
                        >
                          {admin.role === 'super_admin' ? 'Super Admin' : 'MMR Admin'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${
                            admin.isActive
                              ? 'bg-green-500/10 text-green-500'
                              : 'bg-red-500/10 text-red-400'
                          }`}
                        >
                          {admin.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-400">{formatDate(admin.lastLoginAt)}</td>
                      <td className="px-6 py-4 text-sm text-gray-400">{formatDate(admin.createdAt)}</td>
                      <td className="px-6 py-4 text-right">
                        {admin.role !== 'super_admin' ? (
                          <button
                            onClick={() => handleToggleStatus(admin)}
                            disabled={togglingId === admin._id}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                              admin.isActive
                                ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                                : 'bg-green-500/10 text-green-500 hover:bg-green-500/20'
                            }`}
                          >
                            {togglingId === admin._id
                              ? 'Updating...'
                              : admin.isActive
                              ? 'Deactivate'
                              : 'Activate'}
                          </button>
                        ) : (
                          <span className="text-xs text-gray-600 italic">Protected</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Create Admin Modal */}
      {showCreateForm && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-kohedha-gray border border-kohedha-light-gray rounded-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-white">Create Admin User</h3>
              <button
                onClick={() => setShowCreateForm(false)}
                className="text-gray-500 hover:text-white transition-colors"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Role badge */}
            <div className="mb-5 bg-kohedha-light-gray rounded-lg p-3 flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <p className="text-white text-sm font-medium">MMR Admin — Read-only</p>
                <p className="text-gray-500 text-xs">Access to mmr-dashboard only</p>
              </div>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Email *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="admin@example.com"
                  required
                  className="w-full px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full name (optional)"
                  className="w-full px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Password *</label>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 8 characters"
                  required
                  className="w-full px-4 py-3 bg-kohedha-light-gray border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-kohedha-yellow focus:border-transparent font-mono"
                />
                <p className="text-xs text-gray-500 mt-1.5">
                  You will see this password once after creation to share with the admin.
                </p>
              </div>

              {formError && (
                <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">
                  {formError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  disabled={creating}
                  className="flex-1 px-4 py-3 bg-kohedha-light-gray text-white rounded-lg hover:bg-kohedha-light-gray/70 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 px-4 py-3 bg-kohedha-yellow text-kohedha-dark font-bold rounded-lg hover:bg-kohedha-yellow/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {creating ? 'Creating...' : 'Create Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
