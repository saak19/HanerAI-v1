import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProfile, resolvePhotoUrl } from '@/lib/api';

// Next.js 15: params is a Promise
interface Props {
  params: Promise<{ username: string }>;
}

// Minimal SSR page — no navigation, designed for <iframe> embedding
export default async function EmbedPage({ params }: Props) {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) notFound();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-navy">
      <div className="w-full max-w-[280px]">
        <div className="bg-navy-surface border border-navy-border rounded-2xl p-5 text-center">

          <div className="flex justify-center mb-3">
            <div className="relative w-14 h-14 rounded-full overflow-hidden ring-2 ring-electric/30 bg-navy-light">
              {resolvePhotoUrl(profile.photo) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={resolvePhotoUrl(profile.photo)!} alt={profile.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xl font-bold text-electric">
                  {profile.name[0]}
                </div>
              )}
            </div>
          </div>

          <h2 className="text-base font-bold text-white leading-tight">{profile.name}</h2>

          {profile.title && (
            <p className="text-electric text-xs font-medium mt-0.5 mb-2 uppercase tracking-wider">
              {profile.title}
            </p>
          )}

          {profile.bio && (
            <p className="text-slate-500 text-xs leading-relaxed mb-3 line-clamp-2">{profile.bio}</p>
          )}

          <Link
            href={`/@${profile.username}/book`}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full py-2.5 bg-electric hover:bg-electric-dark text-white text-sm font-semibold rounded-xl transition-colors"
          >
            Book a Meeting
          </Link>

          <p className="mt-2.5 text-xs text-slate-700">via HanerAI</p>
        </div>
      </div>
    </div>
  );
}
