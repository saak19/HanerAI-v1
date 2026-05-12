import { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getMe, getMyBookings, getMyCalls, getAnalyticsSummary } from '@/lib/api';
import Navbar from '@/components/Navbar';
import DashboardClient from '@/components/DashboardClient';

export const metadata: Metadata = { title: 'Dashboard — HanerAI' };

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get('hanerai_token')?.value;

  if (!token) redirect('/login');

  const cookieHeader = `hanerai_token=${token}`;
  const [user, bookings, calls, analytics] = await Promise.all([
    getMe(cookieHeader),
    getMyBookings(cookieHeader),
    getMyCalls(cookieHeader),
    getAnalyticsSummary(cookieHeader),
  ]);

  if (!user) redirect('/login');

  return (
    <>
      <Navbar user={user} />
      <main className="min-h-screen bg-gradient-to-b from-navy-dark via-navy to-navy px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-6">
            <h1 className="text-white text-2xl font-bold">Dashboard</h1>
            <p className="text-slate-400 text-sm mt-1">Manage your profile and view bookings</p>
          </div>

          <DashboardClient user={user} bookings={bookings} calls={calls} analytics={analytics} />

          <p className="text-center text-xs text-slate-700 pt-8">
            Powered by <span className="text-slate-500 font-semibold">HanerAI</span>
          </p>
        </div>
      </main>
    </>
  );
}
