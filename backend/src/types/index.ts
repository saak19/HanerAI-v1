export interface User {
  id: number;
  username: string;
  name: string;
  bio: string | null;
  photo: string | null;
  title: string | null;
  status: 'online' | 'offline' | 'busy';
  verified: boolean;
  created_at: Date;
}

export interface Availability {
  id: number;
  user_id: number;
  day_of_week: number; // 0 = Sunday … 6 = Saturday
  start_time: string;
  end_time: string;
}

export interface Booking {
  id: number;
  user_id: number;
  visitor_name: string;
  visitor_email: string;
  date: string;
  time: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  created_at: Date;
}

export interface CreateBookingBody {
  username: string;
  visitor_name: string;
  visitor_email: string;
  date: string;
  time: string;
}
