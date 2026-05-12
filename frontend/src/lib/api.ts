const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/** Turns a stored relative path (/uploads/...) into a full URL; leaves external URLs untouched. */
export function resolvePhotoUrl(photo: string | null | undefined): string | null {
  if (!photo) return null;
  if (photo.startsWith('/uploads/')) return `${API_URL}${photo}`;
  return photo;
}

/** POST /api/me/photo — multipart upload with progress callback. Returns the stored relative path. */
export function uploadPhoto(
  blob: Blob,
  onProgress: (pct: number) => void,
): Promise<{ url: string }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('photo', blob, 'photo.jpg');
    const xhr = new XMLHttpRequest();
    xhr.withCredentials = true;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText) as { url: string });
      } else {
        const body = (() => { try { return JSON.parse(xhr.responseText); } catch { return {}; } })();
        reject(new Error((body as { error?: string }).error ?? 'Upload failed'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.open('POST', `${API_URL}/api/me/photo`);
    xhr.send(form);
  });
}

export interface UserProfile {
  id: number;
  username: string;
  name: string;
  bio: string | null;
  photo: string | null;
  title: string | null;
  status: 'online' | 'offline' | 'busy';
  verified: boolean;
  email?: string;
  created_at: string;
}

export interface AvailabilitySlot {
  id: number;
  user_id: number;
  day_of_week: number; // 0=Sun … 6=Sat
  start_time: string;
  end_time: string;
}

export interface Booking {
  id: number;
  user_id?: number;
  visitor_name: string;
  visitor_email: string;
  date: string;
  time: string;
  status: string;
  created_at: string;
}

export interface CreateBookingData {
  username: string;
  visitor_name: string;
  visitor_email: string;
  date: string;
  time: string;
}

export async function getProfile(username: string): Promise<UserProfile | null> {
  const url = `${API_URL}/api/profile/${username}`;
  try {
    const res = await fetch(url, { cache: 'no-store' });

    if (res.status === 404) return null;

    if (!res.ok) {
      console.error(`[HanerAI] getProfile(${username}): backend returned ${res.status} ${res.statusText} — is the backend running on ${API_URL}?`);
      return null;
    }

    return res.json();
  } catch (err) {
    console.error(`[HanerAI] getProfile(${username}): network error — backend unreachable at ${API_URL}\n`, err);
    return null;
  }
}

export async function getMyAvailability(): Promise<AvailabilitySlot[]> {
  try {
    const res = await fetch(`${API_URL}/api/me/availability`, {
      cache: 'no-store',
      credentials: 'include',
    });
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export async function updateMyAvailability(
  slots: Array<{ day_of_week: number; start_time: string; end_time: string }>,
): Promise<AvailabilitySlot[]> {
  const res = await fetch(`${API_URL}/api/me/availability`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ slots }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? 'Failed to save availability');
  }
  return res.json();
}

export async function getAvailability(userId: number): Promise<AvailabilitySlot[]> {
  const url = `${API_URL}/api/availability/${userId}`;
  try {
    const res = await fetch(url, { cache: 'no-store' });

    if (!res.ok) {
      console.error(`[HanerAI] getAvailability(${userId}): backend returned ${res.status} ${res.statusText}`);
      return [];
    }

    return res.json();
  } catch (err) {
    console.error(`[HanerAI] getAvailability(${userId}): network error —`, err);
    return [];
  }
}

export async function createBooking(data: CreateBookingData): Promise<Booking> {
  const res = await fetch(`${API_URL}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? 'Failed to create booking');
  }

  return res.json();
}

// ── Auth & current-user helpers ───────────────────────────────────────────────
// cookieHeader is passed from server components: `hanerai_token=<value>`

export async function getMe(cookieHeader?: string): Promise<UserProfile | null> {
  try {
    const res = await fetch(`${API_URL}/api/auth/me`, {
      cache: 'no-store',
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function getMyBookings(cookieHeader?: string): Promise<Booking[]> {
  try {
    const res = await fetch(`${API_URL}/api/me/bookings`, {
      cache: 'no-store',
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
    });
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export interface CallRecord {
  id: number;
  room_id: string;
  caller_name: string;
  caller_email: string | null;
  status: 'pending' | 'active' | 'ended' | 'declined';
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  created_at: string;
}

export async function getMyCalls(cookieHeader?: string): Promise<CallRecord[]> {
  try {
    const res = await fetch(`${API_URL}/api/me/calls`, {
      cache: 'no-store',
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
    });
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export interface UpdateProfileData {
  name?: string;
  bio?: string;
  title?: string;
  photo?: string;
}

export async function getBookedSlots(userId: number, date: string): Promise<string[]> {
  try {
    const res = await fetch(
      `${API_URL}/api/bookings/slots?userId=${userId}&date=${encodeURIComponent(date)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export async function updateBookingStatus(id: number, status: string): Promise<Booking> {
  const res = await fetch(`${API_URL}/api/bookings/${id}/status`, {
    method:      'PATCH',
    headers:     { 'Content-Type': 'application/json' },
    credentials: 'include',
    body:        JSON.stringify({ status }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? 'Failed to update booking');
  }
  return res.json();
}

export async function updateMyStatus(status: 'online' | 'offline' | 'busy'): Promise<void> {
  const res = await fetch(`${API_URL}/api/me/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? 'Failed to update status');
  }
}

export interface DailyVisit {
  date: string;
  visits: number;
}

export interface AnalyticsSummary {
  total_visits: number;
  total_clicks: number;
  conversion_rate: number;
  upcoming_bookings: number;
  daily_visits: DailyVisit[];
}

export async function getAnalyticsSummary(cookieHeader?: string): Promise<AnalyticsSummary | null> {
  try {
    const res = await fetch(`${API_URL}/api/analytics/summary`, {
      cache: 'no-store',
      headers: cookieHeader ? { Cookie: cookieHeader } : {},
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export function trackVisit(username: string): void {
  const referrer = typeof document !== 'undefined' ? document.referrer.slice(0, 500) : '';
  fetch(`${API_URL}/api/analytics/visit/${encodeURIComponent(username)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ referrer }),
  }).catch(() => null);
}

export function trackClick(username: string, buttonType = 'book'): void {
  fetch(`${API_URL}/api/analytics/click/${encodeURIComponent(username)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ button_type: buttonType }),
  }).catch(() => null);
}

export async function updateMyProfile(data: UpdateProfileData): Promise<UserProfile> {
  const res = await fetch(`${API_URL}/api/me/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? 'Failed to update profile');
  }

  return res.json();
}
