import { redirect } from 'next/navigation';

export default function NewTenantPage() {
  redirect('/dashboard/vendors/new');
}
