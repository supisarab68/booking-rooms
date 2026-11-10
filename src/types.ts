export type NavItemKey = 'rooms' | 'schedule' | 'book-room' | 'admin';

export type AdminRole = 'developer' | 'manager';

export interface Room {
  id: string;
  name: string;
  location: string;
  capacity?: number;
  status: 'available' | 'occupied' | 'maintenance';
  amenities: string[];
  image: string;
  nextAvailable?: string;
  description?: string;
}

export interface Booking {
  id: string;
  roomId: string;
  roomName: string;
  roomLocation: string;
  roomImage?: string;
  meetingTitle?: string;
  meetingPurpose?: string;
  prefix?: string;
  organizer: string;
  bookerPosition?: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: string;
  attendeesCount?: number;
  attendeeEmails?: string[];
  isHybrid?: boolean;
  addOns: string[];
  notes?: string;
  status: 'confirmed' | 'cancelled' | 'pending';
  createdAt: string;
}

