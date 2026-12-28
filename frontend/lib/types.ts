export interface User {
  id: number;
  email: string;
  name?: string;
  role: string;
}

export interface Profile {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface Equipment {
  id: number;
  name: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface Room {
  id: number;
  name: string;
  capacity: number;
  building?: string;
  floor?: number | null;
  is_active?: number;
  requires_approval?: number;
}

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface CalendarEvent {
  id: number;
  room_id: number;
  room_name: string;
  date: string;
  heure_debut: string;
  heure_fin: string;
  status: BookingStatus;
  mine: boolean;
  purpose?: string;
}

export interface Booking {
  id: number;
  user_id: number;
  room_id: number;
  date: string;
  heure_debut: string;
  heure_fin: string;
  purpose?: string;
  status: BookingStatus;
  checked_in_at?: string | null;
  user_email?: string;
  user_role?: string;
  building?: string;
  room_name: string;
  capacity?: number;
  created_at?: string;
}
