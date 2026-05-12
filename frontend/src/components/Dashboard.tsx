'use client';

import { useEffect, useState } from 'react';
import { getSocket } from '@/lib/socket';
import type { UserProfile } from '@/lib/api';

interface Props {
  profile: UserProfile;
}

export default function Dashboard({ profile }: Props) {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('join-dashboard', profile.username);

    function onConnect()    { setConnected(true); }
    function onDisconnect() { setConnected(false); }

    if (socket.connected) setConnected(true);
    socket.on('connect',    onConnect);
    socket.on('disconnect', onDisconnect);

    return () => {
      socket.off('connect',    onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [profile.username]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="relative flex h-2.5 w-2.5">
          {connected && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green opacity-75" />
          )}
          <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${connected ? 'bg-green' : 'bg-slate-600'}`} />
        </span>
        <span className="text-slate-400 text-sm">
          {connected
            ? `Listening for calls on @${profile.username}`
            : 'Connecting…'}
        </span>
      </div>

      <div className="bg-navy-surface border border-navy-border rounded-2xl p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-navy border border-navy-border flex items-center justify-center mx-auto mb-3">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4A90D9" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round"
              d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
          </svg>
        </div>
        <p className="text-slate-400 text-sm">No incoming calls right now</p>
        <p className="text-slate-600 text-xs mt-1">Incoming calls will pop up instantly anywhere in the app</p>
      </div>
    </div>
  );
}
