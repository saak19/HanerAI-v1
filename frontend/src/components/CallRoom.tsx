'use client';

import { useEffect, useRef, useState } from 'react';
import { getSocket } from '@/lib/socket';

type CallState =
  | 'waiting'      // caller: waiting for host to accept
  | 'media'        // getting camera/mic
  | 'connecting'   // WebRTC negotiating
  | 'connected'    // call live
  | 'declined'
  | 'ended'
  | 'error'
  | 'no-server';   // socket could not connect

interface Props {
  roomId: string;
  username: string;
  callerName: string;
  role: 'caller' | 'callee';
}

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'turn:openrelay.metered.ca:80',  username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  ],
};

const STATUS: Record<CallState, string> = {
  waiting:    'Waiting for host to answer…',
  media:      'Setting up camera & mic…',
  connecting: 'Connecting…',
  connected:  'Connected',
  declined:   'Call was declined.',
  ended:      'Call ended.',
  error:      'Connection failed.',
  'no-server':'Cannot reach the backend.',
};

export default function CallRoom({ roomId, username, callerName, role }: Props) {
  const [callState, setCallState] = useState<CallState>(
    role === 'caller' ? 'waiting' : 'media',
  );
  const [micOn,   setMicOn]   = useState(true);
  const [camOn,   setCamOn]   = useState(true);
  const [sharing, setSharing] = useState(false);

  const localVideoRef  = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const pcRef           = useRef<RTCPeerConnection | null>(null);
  const localStreamRef  = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const iceBufRef       = useRef<RTCIceCandidateInit[]>([]);

  // ── Controls ────────────────────────────────────────────────────────────────
  function toggleMic() {
    const audio = localStreamRef.current?.getAudioTracks()[0];
    if (!audio) return;
    audio.enabled = !audio.enabled;
    setMicOn(audio.enabled);
  }

  function toggleCam() {
    const video = localStreamRef.current?.getVideoTracks()[0];
    if (!video) return;
    video.enabled = !video.enabled;
    setCamOn(video.enabled);
  }

  async function toggleScreen() {
    const pc = pcRef.current;
    if (!pc) return;
    if (!sharing) {
      try {
        const ss = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenStreamRef.current = ss;
        const track  = ss.getVideoTracks()[0];
        const sender = pc.getSenders().find(s => s.track?.kind === 'video');
        if (sender) await sender.replaceTrack(track);
        if (localVideoRef.current) localVideoRef.current.srcObject = new MediaStream([track]);
        track.onended = () => stopScreen(pc);
        setSharing(true);
      } catch { /* cancelled */ }
    } else {
      stopScreen(pc);
    }
  }

  function stopScreen(pc: RTCPeerConnection) {
    const camTrack = localStreamRef.current?.getVideoTracks()[0];
    const sender   = pc.getSenders().find(s => s.track?.kind === 'video');
    if (sender && camTrack) sender.replaceTrack(camTrack);
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    screenStreamRef.current?.getTracks().forEach(t => t.stop());
    screenStreamRef.current = null;
    setSharing(false);
  }

  function patchCallStatus(status: string) {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
    fetch(`${apiUrl}/api/calls/${roomId}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ status }),
    }).catch(() => null);
  }

  function hangUp() {
    patchCallStatus('ended');
    getSocket().emit('end-call', roomId);
    doCleanup('ended');
  }

  // ── Internals ────────────────────────────────────────────────────────────────
  function doCleanup(reason: CallState) {
    screenStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    pcRef.current?.close();
    pcRef.current       = null;
    localStreamRef.current = null;
    setCallState(reason);
  }

  async function drainIceBuf(pc: RTCPeerConnection) {
    for (const c of iceBufRef.current) {
      try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch { /* stale */ }
    }
    iceBufRef.current = [];
  }

  async function setupMedia(): Promise<RTCPeerConnection | null> {
    setCallState('media');
    console.log('[CallRoom] requesting getUserMedia');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      console.log('[CallRoom] getUserMedia OK');

      const pc = new RTCPeerConnection(ICE_CONFIG);
      pcRef.current = pc;
      stream.getTracks().forEach(t => pc.addTrack(t, stream));

      pc.ontrack = (e) => {
        console.log('[CallRoom] remote track received');
        if (remoteVideoRef.current && e.streams[0]) {
          remoteVideoRef.current.srcObject = e.streams[0];
        }
        setCallState('connected');
      };

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          console.log('[CallRoom] local ICE candidate');
          getSocket().emit('ice-candidate', { roomId, candidate: e.candidate.toJSON() });
        }
      };

      pc.onconnectionstatechange = () => {
        console.log('[CallRoom] connection state:', pc.connectionState);
        if (pc.connectionState === 'failed') doCleanup('error');
      };

      return pc;
    } catch (err) {
      console.error('[CallRoom] getUserMedia failed:', err);
      doCleanup('error');
      return null;
    }
  }

  async function sendOffer(pc: RTCPeerConnection) {
    console.log('[CallRoom] creating offer');
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      getSocket().emit('webrtc-offer', { roomId, offer });
      console.log('[CallRoom] offer sent');
    } catch (err) {
      console.error('[CallRoom] offer failed:', err);
      doCleanup('error');
    }
  }

  // ── Main effect ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const socket = getSocket();
    console.log('[CallRoom] mount — roomId:', roomId, 'role:', role);

    // ── Socket connection monitoring ─────────────────────────────────────────
    let connectTimeout: ReturnType<typeof setTimeout> | null = null;
    if (!socket.connected) {
      connectTimeout = setTimeout(() => {
        if (!socket.connected) {
          console.error('[CallRoom] socket did not connect after 5s — backend down?');
          setCallState('no-server');
        }
      }, 5000);
    }
    socket.on('connect', () => {
      console.log('[CallRoom] socket connected');
      if (connectTimeout) clearTimeout(connectTimeout);
    });
    socket.on('connect_error', (err) => {
      console.error('[CallRoom] socket connect_error:', err.message);
    });

    // ── ICE buffering ────────────────────────────────────────────────────────
    socket.on('ice-candidate', async (candidate: RTCIceCandidateInit) => {
      const pc = pcRef.current;
      if (!pc) { iceBufRef.current.push(candidate); return; }
      if (pc.remoteDescription) {
        try { await pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch { /* stale */ }
      } else {
        iceBufRef.current.push(candidate);
      }
    });

    socket.on('call-ended', () => {
      console.log('[CallRoom] call-ended received');
      patchCallStatus('ended');
      doCleanup('ended');
    });

    // ────────────────────────────────────────────────────────────────────────
    if (role === 'caller') {
      socket.emit('join-room', roomId);
      socket.emit('call-request', { roomId, username, callerName });
      console.log('[CallRoom] emitted join-room + call-request');

      socket.once('call-declined', () => {
        console.log('[CallRoom] call-declined received');
        doCleanup('declined');
      });

      // ── RACE-CONDITION FIX ───────────────────────────────────────────────
      // peer-joined must be registered BEFORE call-accepted fires so it is
      // never missed — even if the callee's getUserMedia finishes faster.
      // We use a shared "did-peer-join" flag and a local PC ref so the two
      // handlers coordinate without async ordering issues.
      let peerJoinedBeforeMediaReady = false;
      let callerPC: RTCPeerConnection | null = null;

      socket.once('peer-joined', async () => {
        console.log('[CallRoom] peer-joined received (caller)');
        if (callerPC) {
          // Media was already ready — send offer immediately
          await sendOffer(callerPC);
        } else {
          // Media still in progress — flag it; call-accepted handler will send
          peerJoinedBeforeMediaReady = true;
        }
      });

      socket.once('webrtc-answer', async (answer: RTCSessionDescriptionInit) => {
        console.log('[CallRoom] webrtc-answer received');
        const pc = pcRef.current;
        if (!pc) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
          await drainIceBuf(pc);
        } catch (err) {
          console.error('[CallRoom] setRemoteDescription failed:', err);
          doCleanup('error');
        }
      });

      socket.once('call-accepted', async () => {
        console.log('[CallRoom] call-accepted received — starting media');
        patchCallStatus('active');
        const pc = await setupMedia();
        if (!pc) return;
        callerPC = pc;           // expose PC to peer-joined handler
        setCallState('connecting');

        if (peerJoinedBeforeMediaReady) {
          // Callee already joined while we were getting media — send offer now
          await sendOffer(pc);
        }
        // else: peer-joined will call sendOffer when it fires
      });

    } else {
      // ── Callee path ──────────────────────────────────────────────────────
      // Register the offer listener BEFORE emitting join-room so the offer
      // cannot arrive before we are listening for it.
      socket.once('webrtc-offer', async (offer: RTCSessionDescriptionInit) => {
        console.log('[CallRoom] webrtc-offer received (callee)');
        const pc = pcRef.current;
        if (!pc) return;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(offer));
          await drainIceBuf(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('webrtc-answer', { roomId, answer });
          console.log('[CallRoom] answer sent');
        } catch (err) {
          console.error('[CallRoom] callee signaling error:', err);
          doCleanup('error');
        }
      });

      (async () => {
        const pc = await setupMedia();
        if (!pc) return;
        setCallState('connecting');
        // Emitting join-room with the caller already in the room causes the
        // server to emit peer-joined to the caller, which triggers the offer.
        socket.emit('join-room', roomId);
        console.log('[CallRoom] emitted join-room (callee)');
      })();
    }

    return () => {
      if (connectTimeout) clearTimeout(connectTimeout);
      socket.off('connect');
      socket.off('connect_error');
      socket.off('call-ended');
      socket.off('ice-candidate');
      socket.off('call-accepted');
      socket.off('call-declined');
      socket.off('peer-joined');
      socket.off('webrtc-offer');
      socket.off('webrtc-answer');
      // Keep the socket connected — other components use the singleton
      screenStreamRef.current?.getTracks().forEach(t => t.stop());
      localStreamRef.current?.getTracks().forEach(t => t.stop());
      pcRef.current?.close();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Render ──────────────────────────────────────────────────────────────────
  const isOver    = ['declined', 'ended', 'error', 'no-server'].includes(callState);
  const isLive    = callState === 'connected';
  const isWaiting = !isOver && !isLive;

  return (
    <div className="min-h-screen bg-navy-dark flex flex-col">
      {/* Video area */}
      <div className="flex-1 relative bg-black overflow-hidden">
        <video
          ref={remoteVideoRef}
          autoPlay playsInline
          className={`w-full h-full object-cover transition-opacity duration-500 ${isLive ? 'opacity-100' : 'opacity-0'}`}
        />

        {!isOver && (
          <video
            ref={localVideoRef}
            autoPlay playsInline muted
            className="absolute bottom-4 right-4 w-32 sm:w-40 aspect-video rounded-2xl border-2 border-white/20 object-cover shadow-lg z-10"
          />
        )}

        {/* Waiting / connecting overlay */}
        {isWaiting && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy-dark gap-4 px-6 text-center">
            <div className="w-20 h-20 rounded-full bg-green/10 border-2 border-green flex items-center justify-center animate-pulse-green">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#25D366" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
              </svg>
            </div>
            <p className="text-white font-semibold text-lg">{STATUS[callState]}</p>
            {callState === 'waiting' && (
              <p className="text-slate-400 text-sm max-w-xs">
                The host needs to accept on their dashboard at{' '}
                <span className="text-electric font-mono">/@{username}/dashboard</span>
              </p>
            )}
            {callState === 'media' && (
              <p className="text-slate-500 text-sm">Please allow camera and microphone access.</p>
            )}
          </div>
        )}

        {/* End-state overlay */}
        {isOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy-dark gap-5 px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <p className="text-white font-bold text-xl">{STATUS[callState]}</p>
            {callState === 'no-server' && (
              <p className="text-slate-400 text-sm max-w-xs">
                Make sure the backend is running:<br />
                <span className="font-mono text-slate-300">cd hanerai/backend &amp;&amp; npm run dev</span>
              </p>
            )}
            <a
              href={`/@${username}`}
              className="px-6 py-2.5 bg-electric hover:bg-electric-dark text-white font-semibold rounded-xl text-sm transition-colors"
            >
              Back to profile
            </a>
          </div>
        )}
      </div>

      {/* Controls */}
      {!isOver && (
        <div className="bg-navy-dark/95 backdrop-blur border-t border-navy-border px-4 py-4">
          <div className="flex items-center justify-center gap-3 sm:gap-4 max-w-md mx-auto">
            <ControlBtn on={micOn} onClick={toggleMic} label={micOn ? 'Mute' : 'Unmute'}
              activeIcon={<path strokeLinecap="round" strokeLinejoin="round"
                d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4M9 11V5a3 3 0 016 0v6" />}
              inactiveIcon={<><path strokeLinecap="round" strokeLinejoin="round" d="M9 11V5a3 3 0 016 0v6" />
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M3 3l18 18M5.5 5.5A7 7 0 005 8v3a7 7 0 009.13 6.69M19 11a7 7 0 01-1.09 3.76M12 18v4m0 0H8m4 0h4" /></>}
            />

            <ControlBtn on={camOn} onClick={toggleCam} label={camOn ? 'Hide cam' : 'Show cam'}
              activeIcon={<path strokeLinecap="round" strokeLinejoin="round"
                d="M15 10l4.553-2.277A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M4 8h7a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4a2 2 0 012-2z" />}
              inactiveIcon={<><path strokeLinecap="round" strokeLinejoin="round"
                d="M15 10l4.553-2.277A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M4 8h7a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4a2 2 0 012-2z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" /></>}
            />

            <button onClick={toggleScreen} title={sharing ? 'Stop sharing' : 'Share screen'}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-2xl text-xs font-medium transition-colors ${
                sharing ? 'bg-electric/20 text-electric border border-electric/40'
                        : 'bg-navy-light text-slate-300 hover:bg-navy-border hover:text-white'}`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M9 17H5a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-4M12 17v4m0 0H9m3 0h3" />
              </svg>
              <span className="hidden sm:block">{sharing ? 'Stop' : 'Share'}</span>
            </button>

            <button onClick={hangUp} title="End call"
              className="flex flex-col items-center gap-1 px-5 py-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M2 6.5C2 14.5 9.5 22 17.5 22l.5-4-3.5-1.5-1.5 2C11 17 7 13 5.5 10.5l2-1.5L6 5.5 2 4v2.5z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M22 2L2 22" />
              </svg>
              <span className="hidden sm:block">End</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ControlBtn({ on, onClick, label, activeIcon, inactiveIcon }: {
  on: boolean; onClick: () => void; label: string;
  activeIcon: React.ReactNode; inactiveIcon: React.ReactNode;
}) {
  return (
    <button onClick={onClick} title={label}
      className={`flex flex-col items-center gap-1 px-3 py-2 rounded-2xl text-xs font-medium transition-colors ${
        on ? 'bg-navy-light text-white hover:bg-navy-border'
           : 'bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30'}`}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        {on ? activeIcon : inactiveIcon}
      </svg>
      <span className="hidden sm:block">{label}</span>
    </button>
  );
}
