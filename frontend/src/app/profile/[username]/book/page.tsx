import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getProfile, getAvailability } from '@/lib/api';
import BookingFlow from '@/components/BookingFlow';

// Next.js 15: params is a Promise
interface Props {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) return { title: 'Book a Meeting — HanerAI' };
  return { title: `Book with ${profile.name} — HanerAI` };
}

// Server Component — profile + availability fetched via SSR before JS runs
export default async function BookPage({ params }: Props) {
  const { username } = await params;
  const profile = await getProfile(username);
  if (!profile) notFound();

  const availability = await getAvailability(profile.id);

  return <BookingFlow profile={profile} availability={availability} />;
}
