'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';

interface PaymentSettings {
  isPaymentEnabled: boolean;
  preferredGateway?: string;
  gatewayCredentials?: {
    payhere?: { merchantId?: string; merchantSecret?: string; mode?: string };
  };
}

export default function VendorPaymentSettingsPage() {
  const router = useRouter();
  const params = useParams();
  const vendorId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [vendorInfo, setVendorInfo] = useState<{ email: string; companyName?: string } | null>(null);
  const [preferredGateway, setPreferredGateway] = useState('platform_default');
  const [isPaymentEnabled, setIsPaymentEnabled] = useState(true);
  const [payhereMerchantId, setPayhereMerchantId] = useState('');
  const [payhereMerchantSecret, setPayhereMerchantSecret] = useState('');
  const [payhereMode, setPayhereMode] = useState('sandbox');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5002';

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const res = await fetch(`${apiUrl}/api/admin/vendors/${vendorId}/payment-settings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setVendorInfo(data.vendor);
        const s: PaymentSettings = data.paymentSettings || {};
        setIsPaymentEnabled(s.isPaymentEnabled ?? true);
        setPreferredGateway(s.preferredGateway || 'platform_default');
        const ph = s.gatewayCredentials?.payhere;
        if (ph) {
          setPayhereMerchantId(ph.merchantId || '');
          setPayhereMerchantSecret(ph.merchantSecret || '');
          setPayhereMode(ph.mode || 'sandbox');
        }
      } else {
        showToast(data.message || 'Failed to load settings', 'error');
      }
    } catch {
      showToast('Network error loading settings', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (!token) { router.push('/login'); return; }
    fetchSettings();
  }, [vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preferredGateway === 'payhere' && (!payhereMerchantId || !payhereMerchantSecret)) {
      showToast('Please provide both Merchant ID and Secret.', 'error');
      return;
    }
    setSaving(true);
    try {
      const token = localStorage.getItem('admin_token');
      const payload: Record<string, unknown> = {
        isPaymentEnabled,
        preferredGateway: preferredGateway === 'none' ? undefined : preferredGateway,
      };
      if (preferredGateway === 'payhere') {
        payload.payhere = { merchantId: payhereMerchantId, merchantSecret: payhereMerchantSecret, mode: payhereMode };
      }
      const res = await fetch(`${apiUrl}/api/admin/vendors/${vendorId}/payment-settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        showToast('Payment settings saved successfully!', 'success');
        if (preferredGateway === 'payhere' && payhereMerchantSecret && payhereMerchantSecret !== '********') {
          setPayhereMerchantSecret('********');
        }
      } else {
        showToast(data.message || 'Failed to save settings', 'error');
      }
    } catch {
      showToast('Network error saving settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-kohedha-dark">
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-lg text-sm font-medium shadow-lg ${toast.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
          {toast.message}
        </div>
      )}

      <nav className="bg-kohedha-gray border-b border-kohedha-light-gray">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <button onClick={() => router.push('/dashboard')} className="text-2xl font-extrabold">
                <span className="text-kohedha-yellow">kohedha</span>
                <span className="text-kohedha-red">.</span>
              </button>
              <span className="text-gray-500">/</span>
              <button onClick={() => router.push('/dashboard/vendors')} className="text-gray-400 hover:text-white transition-colors text-sm">
                Vendors
              </button>
              <span className="text-gray-500">/</span>
              <span className="text-white text-sm">Payment Settings</span>
            </div>
            <button onClick={() => router.push('/dashboard/vendors')} className="px-4 py-2 text-sm text-gray-300 hover:text-white transition-colors">
              ← Back to Vendors
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <h2 className="text-3xl font-bold text-white mb-1">Payment Gateway Settings</h2>
          {vendorInfo && (
            <p className="text-gray-400 text-sm">
              Configuring for:{' '}
              <span className="text-kohedha-yellow font-medium">{vendorInfo.companyName || vendorInfo.email}</span>
              {vendorInfo.companyName && <span className="text-gray-500 ml-1">({vendorInfo.email})</span>}
            </p>
          )}
        </div>

        {loading ? (
          <div className="bg-kohedha-gray rounded-xl border border-kohedha-light-gray p-16 text-center">
            <div className="w-10 h-10 border-2 border-kohedha-yellow border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-400 text-sm">Loading settings...</p>
          </div>
        ) : (
          <form onSubmit={handleSave}>
            <div className="bg-kohedha-gray rounded-xl border border-kohedha-light-gray divide-y divide-kohedha-light-gray">

              {/* Enable/Disable toggle */}
              <div className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-white font-semibold">Payment Collection</p>
                  <p className="text-gray-400 text-sm mt-0.5">Allow this vendor to collect deposits from customers</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPaymentEnabled(!isPaymentEnabled)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${isPaymentEnabled ? 'bg-kohedha-yellow' : 'bg-kohedha-light-gray'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-kohedha-dark transition-transform ${isPaymentEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              {/* Gateway selector */}
              <div className="p-6 space-y-3">
                <label className="block text-white font-semibold text-sm">Active Gateway</label>
                <select
                  value={preferredGateway}
                  onChange={(e) => setPreferredGateway(e.target.value)}
                  className="w-full max-w-sm bg-kohedha-dark border border-kohedha-light-gray text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-kohedha-yellow"
                >
                  <option value="platform_default">Platform Default (PayHere)</option>
                  <option value="payhere">PayHere – Custom Credentials</option>
                  <option value="none">None (Disabled)</option>
                </select>
                <p className="text-gray-500 text-xs">
                  {preferredGateway === 'platform_default'
                    ? "Uses the platform's PayHere merchant account. No credentials needed."
                    : preferredGateway === 'none'
                    ? 'Payments are disabled for this vendor.'
                    : "Uses this vendor's own PayHere merchant account."}
                </p>
              </div>

              {/* PayHere credentials */}
              {preferredGateway === 'payhere' && (
                <div className="p-6 space-y-4">
                  <h3 className="text-white font-semibold">PayHere Custom Credentials</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="block text-gray-300 text-xs font-medium">Merchant ID</label>
                      <input
                        type="text"
                        value={payhereMerchantId}
                        onChange={(e) => setPayhereMerchantId(e.target.value)}
                        placeholder="e.g. 1234567"
                        className="w-full bg-kohedha-dark border border-kohedha-light-gray text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-kohedha-yellow placeholder-gray-600"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-gray-300 text-xs font-medium">Mode</label>
                      <select
                        value={payhereMode}
                        onChange={(e) => setPayhereMode(e.target.value)}
                        className="w-full bg-kohedha-dark border border-kohedha-light-gray text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-kohedha-yellow"
                      >
                        <option value="sandbox">Sandbox (Testing)</option>
                        <option value="live">Live (Production)</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-gray-300 text-xs font-medium">Merchant Secret</label>
                    <input
                      type="password"
                      value={payhereMerchantSecret}
                      onChange={(e) => setPayhereMerchantSecret(e.target.value)}
                      placeholder="Enter PayHere Merchant Secret"
                      className="w-full bg-kohedha-dark border border-kohedha-light-gray text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-kohedha-yellow placeholder-gray-600"
                      required
                    />
                    <p className="text-gray-500 text-xs">Encrypted before storage. Re-enter only to update.</p>
                  </div>
                </div>
              )}

              {/* Save button */}
              <div className="p-6 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-kohedha-yellow text-kohedha-dark font-semibold text-sm rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2"
                >
                  {saving && <span className="w-4 h-4 border-2 border-kohedha-dark border-t-transparent rounded-full animate-spin" />}
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
