import { notFound } from 'next/navigation';
import { getProfile } from '@/lib/api';
import Dashboard from '@/components/Dashboard';

interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { username } = await params;
  return { title: `Dashboard — @${username} | HanerAI` };
}

export default async function DashboardPage({ params }: Props) {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) notFound();

  return (
    <main className="min-h-screen bg-gradient-to-b from-navy-dark via-navy to-navy px-4 py-12">
      <div className="w-full max-w-lg mx-auto space-y-6">
        <div>
          <h1 className="text-white text-2xl font-bold">Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">@{profile.username}</p>
        </div>

        <Dashboard profile={profile} />

        <p className="text-center text-xs text-slate-700">
          Powered by <span className="text-slate-500 font-semibold">HanerAI</span>
        </p>
      </div>
    </main>
  );
}
