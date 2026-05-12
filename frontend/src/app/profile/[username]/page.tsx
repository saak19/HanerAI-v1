import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProfile } from '@/lib/api';
import ProfileCard from '@/components/ProfileCard';

// Next.js 15: params is a Promise
interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) return { title: 'Profile Not Found — HanerAI' };
  return {
    title: `${profile.name} — Book a meeting`,
    description: profile.bio ?? `Book a meeting with ${profile.name}`,
    openGraph: {
      title: `${profile.name} — Book a meeting`,
      description: profile.bio ?? `Schedule time with ${profile.name}`,
      images: profile.photo ? [{ url: profile.photo }] : [],
    },
  };
}

export default async function ProfilePage({ params }: Props) {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) notFound();

  return <ProfileCard profile={profile} />;
}
