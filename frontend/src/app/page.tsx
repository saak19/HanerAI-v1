import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api';

export default async function Home() {
  const cookieStore = await cookies();
  const token = cookieStore.get('hanerai_token')?.value;

  if (token) {
    const user = await getMe(`hanerai_token=${token}`);
    if (user) redirect('/dashboard');
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8 bg-gradient-to-b from-navy-dark to-navy">
      <div className="text-center max-w-sm w-full">

        {/* Logo */}
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-electric text-white text-2xl font-bold mb-6 shadow-glow">
          H
        </div>

        <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">HanerAI</h1>
        <p className="text-lg text-slate-400 mb-10">Smart scheduling &amp; video calls</p>

        {/* Auth buttons */}
        <div className="flex flex-col gap-3">
          <Link
            href="/login"
            className="w-full py-3.5 bg-electric hover:bg-electric-dark text-white font-bold rounded-2xl transition-colors text-sm shadow-glow"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="w-full py-3.5 bg-navy-surface hover:bg-navy-border border border-navy-border text-white font-semibold rounded-2xl transition-colors text-sm"
          >
            Create account
          </Link>
        </div>

        <p className="text-slate-600 text-xs mt-8">
          By signing up you agree to our terms of service.
        </p>
      </div>
    </main>
  );
}
