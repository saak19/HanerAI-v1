import { Metadata } from 'next';
import CallRoom from '@/components/CallRoom';

interface Props {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ username?: string; caller?: string; role?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { roomId } = await params;
  return { title: `Call — ${roomId} | HanerAI` };
}

export default async function CallPage({ params, searchParams }: Props) {
  const { roomId } = await params;
  const { username = '', caller = 'Guest', role } = await searchParams;

  return (
    <CallRoom
      roomId={roomId}
      username={username}
      callerName={caller}
      role={role === 'callee' ? 'callee' : 'caller'}
    />
  );
}
