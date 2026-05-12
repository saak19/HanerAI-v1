'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type UserProfile, resolvePhotoUrl } from '@/lib/api';

interface Props {
  user: UserProfile;
}

export default function Navbar({ user }: Props) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/auth/logout`,
      { method: 'POST', credentials: 'include' },
    ).catch(() => null);
    router.push('/login');
    router.refresh();
  }

  return (
    <nav className="sticky top-0 z-50 bg-navy-dark/80 backdrop-blur border-b border-navy-border">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link href="/dashboard" className="text-white font-bold text-lg tracking-tight">
          Haner<span className="text-electric">AI</span>
        </Link>

        {/* Right side */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            {resolvePhotoUrl(user.photo) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolvePhotoUrl(user.photo)!}
                alt={user.name}
                className="w-7 h-7 rounded-full object-cover border border-navy-border"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-electric/20 border border-electric/30 flex items-center justify-center text-electric text-xs font-bold">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex items-center gap-1.5 px-3 py-1.5 text-slate-400 hover:text-white hover:bg-navy-surface rounded-lg text-sm transition-colors disabled:opacity-50"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="hidden sm:block">Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
