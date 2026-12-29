import { redirect } from 'next/navigation';

// Venues and vendors are one list now (Tenant = Vendor).
export default function TenantsPage() {
  redirect('/dashboard/vendors');
}
