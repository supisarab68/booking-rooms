import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  Clock,
  Users,
  MapPin,
  Check,
  Tv,
  Wifi,
  Coffee,
  Video,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Plus,
  X,
  FileText,
  ArrowLeft,
  CalendarCheck,
  Share2,
  Search,
  ChevronDown,
  UserPlus,
  Tag
} from 'lucide-react';
import { Room, Booking } from '../types';
import CalendarPicker, { formatDateISO, formatDisplayDate } from './CalendarPicker';

interface BookRoomPageProps {
  rooms: Room[];
  selectedRoomId?: string;
  onBackToRooms: () => void;
  onBookingSuccess: (booking: Booking) => void;
  onViewMyBookings: () => void;
}

// All 30-minute intervals from 08:00 AM to 07:00 PM
export const TIME_SLOTS = [
  '08:00 AM', '08:30 AM', '09:00 AM', '09:30 AM',
  '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
  '12:00 PM', '12:30 PM', '01:00 PM', '01:30 PM',
  '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM',
  '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM',
  '06:00 PM', '06:30 PM', '07:00 PM'
];

export const PRESET_DURATIONS = [
  { label: '+30 นาที', minutes: 30 },
  { label: '+1 ชม.', minutes: 60 },
  { label: '+1.5 ชม.', minutes: 90 },
  { label: '+2 ชม.', minutes: 120 },
  { label: '+3 ชม.', minutes: 180 },
  { label: 'ครึ่งวันเช้า (08:30 - 12:00)', customStart: '08:30 AM', customEnd: '12:00 PM' },
  { label: 'ครึ่งวันบ่าย (01:00 - 05:00)', customStart: '01:00 PM', customEnd: '05:00 PM' },
];

// Helper: Convert time string like '09:30 AM' to minutes from midnight
export const timeToMinutes = (timeStr: string): number => {
  const [time, period] = timeStr.trim().split(' ');
  const [hoursStr, minutesStr] = time.split(':');
  let hours = parseInt(hoursStr, 10);
  const mins = parseInt(minutesStr, 10);

  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;

  return hours * 60 + mins;
};

// Helper: Convert minutes from midnight to '09:30 AM'
export const minutesToTime = (totalMinutes: number): string => {
  const normalized = totalMinutes % (24 * 60);
  const endHours24 = Math.floor(normalized / 60);
  const endMins = totalMinutes % 60;
  const endPeriod = endHours24 >= 12 ? 'PM' : 'AM';
  const endHours12 = endHours24 % 12 === 0 ? 12 : endHours24 % 12;
  const formattedHours = endHours12 < 10 ? `0${endHours12}` : `${endHours12}`;
  const formattedMins = endMins < 10 ? `0${endMins}` : `${endMins}`;
  return `${formattedHours}:${formattedMins} ${endPeriod}`;
};

// Helper: Get duration calculation and human-readable label
export const getDurationInfo = (start: string, end: string) => {
  const startM = timeToMinutes(start);
  const endM = timeToMinutes(end);
  const diff = Math.max(0, endM - startM);
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;

  let text = '';
  if (hours > 0 && mins > 0) {
    text = `${hours} ชม. ${mins} นาที`;
  } else if (hours > 0) {
    text = `${hours} ชั่วโมง`;
  } else {
    text = `${mins} นาที`;
  }
  return { minutes: diff, text };
};

const QUICK_TITLES = [
  'Sprint Planning',
  'Client Presentation',
  'Weekly Team Sync',
  'Executive Review',
  'Design Critique',
  '1-on-1 Alignment'
];

const AVAILABLE_ADD_ONS = [
  {
    id: 'video-conf',
    name: '4K Dual Screen & Zoom Kit',
    desc: 'High-definition cameras with speaker tracking',
    icon: Video,
  },
  {
    id: 'whiteboard',
    name: 'Smart Interactive Whiteboard',
    desc: 'Digital drawing and exportable whiteboard notes',
    icon: Tv,
  },
  {
    id: 'catering',
    name: 'Coffee & Refreshment Cart',
    desc: 'Artisanal espresso, teas, and fresh water carafes',
    icon: Coffee,
  },
  {
    id: 'wireless-cast',
    name: 'AirPlay & Wireless Screen Cast',
    desc: 'One-click screen mirroring from any laptop or mobile',
    icon: Wifi,
  },
  {
    id: 'ai-notes',
    name: 'AI Meeting Recording & Summary',
    desc: 'Automated transcription & action items generated',
    icon: Sparkles,
  },
];

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  avatar: string;
}

export const DIRECTORY_USERS: TeamMember[] = [
  {
    id: 'u1',
    name: 'Alex Morgan',
    email: 'alex.morgan@company.com',
    role: 'Lead Architect',
    department: 'Engineering',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80',
  },
  {
    id: 'u2',
    name: 'Sarah Chen',
    email: 'sarah.chen@company.com',
    role: 'Product Designer',
    department: 'Design',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=120&q=80',
  },
  {
    id: 'u3',
    name: 'Marcus Vance',
    email: 'marcus.vance@company.com',
    role: 'Senior Frontend Dev',
    department: 'Engineering',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80',
  },
  {
    id: 'u4',
    name: 'Elena Rostova',
    email: 'elena.rostova@company.com',
    role: 'VP Operations',
    department: 'Management',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=120&q=80',
  },
  {
    id: 'u5',
    name: 'David Kim',
    email: 'david.kim@company.com',
    role: 'DevOps Specialist',
    department: 'Infrastructure',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80',
  },
  {
    id: 'u6',
    name: 'Priya Patel',
    email: 'priya.patel@company.com',
    role: 'Product Manager',
    department: 'Product',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=120&q=80',
  },
  {
    id: 'u7',
    name: 'Liam Johnson',
    email: 'liam.j@company.com',
    role: 'Security Engineer',
    department: 'Security',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=120&q=80',
  },
  {
    id: 'u8',
    name: 'Somchai Prasert',
    email: 'somchai.p@company.com',
    role: 'Regional Director',
    department: 'Management',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=120&q=80',
  },
];

export const MEETING_TAGS = [
  'Sprint Planning',
  'Client Presentation',
  'Brainstorming',
  'Design Critique',
  '1-on-1 Review',
  'Budget Alignment',
  'All-Hands',
  'Confidential'
];

export const BookRoomPage: React.FC<BookRoomPageProps> = ({
  rooms,
  selectedRoomId,
  onBackToRooms,
  onBookingSuccess,
  onViewMyBookings,
}) => {
  // Select initial room or first available
  const [selectedRoom] = useState<Room>(() => {
    if (selectedRoomId) {
      const match = rooms.find((r) => r.id === selectedRoomId);
      if (match) return match;
    }
    return rooms.find((r) => r.status === 'available') || rooms[0];
  });

  const getEarliestDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d;
  };

  // Booking Form State
  const [meetingTitle, setMeetingTitle] = useState('');
  const [organizer, setOrganizer] = useState('Alex Morgan (Engineering)');
  const [selectedDates, setSelectedDates] = useState<string[]>(() => [formatDateISO(getEarliestDate())]);
  const [quickDateLabel, setQuickDateLabel] = useState(() => formatDisplayDate(getEarliestDate()));
  const [startTime, setStartTime] = useState('09:00 AM');
  const [endTime, setEndTime] = useState('10:30 AM');
  const [activeTimeField, setActiveTimeField] = useState<'start' | 'end' | 'auto'>('auto');
  const [isHybrid, setIsHybrid] = useState(true);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([
    'video-conf',
    'wireless-cast',
  ]);
  const [notes, setNotes] = useState('');

  // Multi-Selector State: Attendees & Participants
  const [selectedAttendees, setSelectedAttendees] = useState<string[]>(['u1', 'u2', 'u3']);
  const [searchAttendeeQuery, setSearchAttendeeQuery] = useState('');
  const [isAttendeeDropdownOpen, setIsAttendeeDropdownOpen] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Sprint Planning', 'Design Critique']);

  const toggleAttendee = (id: string) => {
    setSelectedAttendees((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddNewCustomAttendee = () => {
    const trimmed = searchAttendeeQuery.trim();
    if (trimmed && !selectedAttendees.includes(trimmed)) {
      setSelectedAttendees((prev) => [...prev, trimmed]);
      setSearchAttendeeQuery('');
    }
  };

  const handleAddAllEngineering = () => {
    const engIds = DIRECTORY_USERS.filter((u) => u.department === 'Engineering').map((u) => u.id);
    setSelectedAttendees((prev) => Array.from(new Set([...prev, ...engIds])));
  };

  const handleClearAttendees = () => {
    setSelectedAttendees([]);
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const filteredUsers = DIRECTORY_USERS.filter((user) => {
    const q = searchAttendeeQuery.toLowerCase();
    return (
      user.name.toLowerCase().includes(q) ||
      user.email.toLowerCase().includes(q) ||
      user.department.toLowerCase().includes(q) ||
      user.role.toLowerCase().includes(q)
    );
  });

  // Submission / confirmation states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Calculated duration information
  const durationInfo = getDurationInfo(startTime, endTime);

  // Time Selection Handlers
  const handleStartTimeChange = (newStart: string) => {
    setStartTime(newStart);
    const newStartM = timeToMinutes(newStart);
    const currentEndM = timeToMinutes(endTime);

    if (currentEndM <= newStartM) {
      // Auto-advance End Time to Start Time + 60 mins (or latest slot)
      const lastSlot = TIME_SLOTS[TIME_SLOTS.length - 1];
      const maxEndM = timeToMinutes(lastSlot);
      const nextEndM = Math.min(maxEndM, newStartM + 60);
      setEndTime(minutesToTime(nextEndM));
    }
  };

  const handleEndTimeChange = (newEnd: string) => {
    setEndTime(newEnd);
  };

  const handleApplyPreset = (preset: { minutes?: number; customStart?: string; customEnd?: string }) => {
    if (preset.customStart && preset.customEnd) {
      setStartTime(preset.customStart);
      setEndTime(preset.customEnd);
      setActiveTimeField('auto');
      return;
    }
    if (preset.minutes) {
      const startM = timeToMinutes(startTime);
      const lastSlot = TIME_SLOTS[TIME_SLOTS.length - 1];
      const maxEndM = timeToMinutes(lastSlot);
      const targetEndM = Math.min(maxEndM, startM + preset.minutes);
      setEndTime(minutesToTime(targetEndM));
      setActiveTimeField('auto');
    }
  };

  const handleSlotClick = (slot: string) => {
    const slotM = timeToMinutes(slot);
    const startM = timeToMinutes(startTime);
    const endM = timeToMinutes(endTime);
    const lastSlot = TIME_SLOTS[TIME_SLOTS.length - 1];
    const maxEndM = timeToMinutes(lastSlot);

    if (activeTimeField === 'start') {
      setStartTime(slot);
      if (endM <= slotM) {
        const nextEndM = Math.min(maxEndM, slotM + 60);
        setEndTime(minutesToTime(nextEndM));
      }
      setActiveTimeField('end');
      return;
    }

    if (activeTimeField === 'end') {
      if (slotM > startM) {
        setEndTime(slot);
        setActiveTimeField('auto');
      } else {
        // If clicked time is earlier than current start, switch it to new start
        setStartTime(slot);
        const nextEndM = Math.min(maxEndM, slotM + 60);
        setEndTime(minutesToTime(nextEndM));
        setActiveTimeField('end');
      }
      return;
    }

    // 'auto' mode:
    if (slotM < startM) {
      // Picked earlier time -> set as start
      setStartTime(slot);
    } else if (slotM > startM) {
      // Picked later time -> set as end
      setEndTime(slot);
    } else {
      // Clicked current start slot -> prepare to set end slot
      setActiveTimeField('end');
    }
  };

  const toggleAddOn = (id: string) => {
    setSelectedAddOns((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmReservation = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    setTimeout(() => {
      const newBooking: Booking = {
        id: `RES-${Math.floor(10000 + Math.random() * 90000)}`,
        roomId: selectedRoom.id,
        roomName: selectedRoom.name,
        roomLocation: selectedRoom.location,
        roomImage: selectedRoom.image,
        meetingTitle: meetingTitle.trim() || `${selectedRoom.name} Reservation`,
        organizer: organizer || 'Alex Morgan',
        date: quickDateLabel,
        startTime,
        endTime,
        duration: `${durationInfo.text}${selectedDates.length > 1 ? ` × ${selectedDates.length} วัน` : ''}`,
        attendeesCount: selectedAttendees.length || 1,
        attendeeEmails: selectedAttendees.map((id) => {
          const user = DIRECTORY_USERS.find((u) => u.id === id);
          return user ? user.email : id;
        }),
        isHybrid,
        addOns: selectedAddOns,
        notes: `${selectedTags.length > 0 ? `[Tags: ${selectedTags.join(', ')}] ` : ''}${notes.trim()}`,
        status: 'confirmed',
        createdAt: 'Just now',
      };

      setIsSubmitting(false);
      setConfirmedBooking(newBooking);
      onBookingSuccess(newBooking);
    }, 700);
  };

  // Success Confirmation View
  if (confirmedBooking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-white rounded-3xl border border-gray-200/90 shadow-xl overflow-hidden">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 p-8 text-white text-center">
            <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-4 border border-white/30 shadow-inner">
              <CheckCircle2 className="w-9 h-9 text-white" />
            </div>
            <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-semibold uppercase tracking-wider mb-2">
              Reservation Confirmed
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight">
              Conference Room Booked!
            </h2>
            <p className="text-orange-100 text-sm mt-1">
              Confirmation and calendar invitations have been sent to all attendees.
            </p>
          </div>

          {/* Details Card */}
          <div className="p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-gray-100 gap-4">
              <div>
                <span className="text-xs uppercase font-bold text-gray-400 tracking-wider">
                  Reservation Reference
                </span>
                <div className="text-2xl font-black text-orange-600 tracking-mono mt-0.5">
                  {confirmedBooking.id}
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Guaranteed & Reserved
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 font-medium">Room & Wing</div>
                    <div className="font-bold text-gray-900">{confirmedBooking.roomName}</div>
                    <div className="text-xs text-gray-500">{confirmedBooking.roomLocation}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 font-medium">Date & Time</div>
                    <div className="font-bold text-gray-900">
                      {confirmedBooking.date}
                    </div>
                    <div className="text-xs text-gray-600 font-medium">
                      {confirmedBooking.startTime} – {confirmedBooking.endTime} ({confirmedBooking.duration})
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 font-medium">Meeting Purpose</div>
                    <div className="font-bold text-gray-900">{confirmedBooking.meetingTitle}</div>
                    <div className="text-xs text-gray-500">Host: {confirmedBooking.organizer}</div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs text-gray-400 font-medium">Attendees & Format</div>
                    <div className="font-bold text-gray-900">
                      {confirmedBooking.attendeesCount} Participants
                    </div>
                    <div className="text-xs text-gray-500">
                      {confirmedBooking.isHybrid ? 'Hybrid (Zoom Room link included)' : 'In-Person Only'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={onViewMyBookings}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-orange-600 text-white font-semibold text-sm hover:bg-orange-700 shadow-md shadow-orange-600/20 active:scale-98 transition-all"
              >
                <CalendarCheck className="w-4 h-4" />
                <span>View in My Bookings</span>
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setMeetingTitle('');
                  }}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Book Another Room</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToRooms}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold text-sm transition-colors"
                >
                  <span>Explore Rooms</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-150">

      {/* Top Breadcrumb & Title */}
      <div className="mb-8">
        <button
          type="button"
          onClick={onBackToRooms}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-orange-600 mb-3 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span>Back to Rooms Catalog</span>
        </button>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
              Reserve a Conference Room
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              Select room, schedule date & time slot, and configure audio/video equipment.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Instant Room Reservation</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Form (Left 2 cols) & Summary (Right 1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Left Column: Form Details */}
        <form onSubmit={handleConfirmReservation} className="lg:col-span-2 space-y-8">

          {/* Section 1: Date & Schedule */}
          <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-xs space-y-6">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">1</span>
                Date & Schedule
              </h2>
              <p className="text-xs text-gray-500 ml-8">
                Select reservation date, start time, and duration
              </p>
            </div>

            {/* Interactive Calendar Date Picker */}
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Select Reservation Date
              </label>
              <CalendarPicker
                selectedDates={selectedDates}
                minAdvanceDays={2}
                allowMultiple={true}
                onSelectDates={(newDates, label) => {
                  setSelectedDates(newDates);
                  setQuickDateLabel(label);
                }}
              />
            </div>

            {/* Time Range Selector: เลือกเวลาเริ่มต้น ถึง เวลาสิ้นสุด */}
            <div className="space-y-4 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    ช่วงเวลาการใช้งาน (เลือกเวลาเริ่มต้น ถึง เวลาสิ้นสุด)
                  </label>
                  <p className="text-xs text-gray-500">
                    กำหนดเวลาเริ่มและสิ้นสุด หรือคลิกเลือกช่วงเวลาบนตาราง
                  </p>
                </div>
                <span className="self-start sm:self-auto text-xs text-emerald-600 font-semibold inline-flex items-center gap-1 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  <Check className="w-3.5 h-3.5" /> ว่างตลอดช่วงที่เลือก
                </span>
              </div>

              {/* Start Time & End Time Dual Select Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-orange-50/70 via-amber-50/30 to-gray-50 border border-orange-200/80 shadow-xs space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Box 1: เวลาเริ่มต้น */}
                  <div
                    onClick={() => setActiveTimeField('start')}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${activeTimeField === 'start'
                        ? 'bg-white border-orange-500 ring-2 ring-orange-500/20 shadow-xs'
                        : 'bg-white/90 border-gray-200 hover:border-orange-300'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-orange-600" />
                        เวลาเริ่มต้น (Start Time)
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors ${activeTimeField === 'start'
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-100 text-gray-500'
                          }`}
                      >
                        {activeTimeField === 'start' ? '● กำลังเลือกเวลาเริ่ม' : 'คลิกเลือก'}
                      </span>
                    </div>

                    <select
                      value={startTime}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                      className="w-full bg-gray-50 hover:bg-white focus:bg-white border border-gray-200 focus:border-orange-500 rounded-lg px-3 py-2 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer transition-colors"
                    >
                      {TIME_SLOTS.slice(0, -1).map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Box 2: เวลาสิ้นสุด */}
                  <div
                    onClick={() => setActiveTimeField('end')}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${activeTimeField === 'end'
                        ? 'bg-white border-orange-500 ring-2 ring-orange-500/20 shadow-xs'
                        : 'bg-white/90 border-gray-200 hover:border-orange-300'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-orange-600" />
                        เวลาสิ้นสุด (End Time)
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full transition-colors ${activeTimeField === 'end'
                            ? 'bg-orange-600 text-white'
                            : 'bg-gray-100 text-gray-500'
                          }`}
                      >
                        {activeTimeField === 'end' ? '● กำลังเลือกเวลาสิ้นสุด' : 'คลิกเลือก'}
                      </span>
                    </div>

                    <select
                      value={endTime}
                      onChange={(e) => handleEndTimeChange(e.target.value)}
                      className="w-full bg-gray-50 hover:bg-white focus:bg-white border border-gray-200 focus:border-orange-500 rounded-lg px-3 py-2 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer transition-colors"
                    >
                      {TIME_SLOTS.filter((s) => timeToMinutes(s) > timeToMinutes(startTime)).map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Duration Summary & Quick Presets */}
                <div className="pt-3 border-t border-orange-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 font-medium">สรุปช่วงเวลา:</span>
                    <span className="text-xs font-black text-orange-700 bg-orange-100 px-2.5 py-1 rounded-lg">
                      {startTime} – {endTime}
                    </span>
                    <span className="text-xs font-semibold text-gray-700">
                      ({durationInfo.text})
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-medium text-gray-400">ปุ่มลัด:</span>
                    {PRESET_DURATIONS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleApplyPreset(preset)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 hover:border-orange-400 hover:bg-orange-50 text-[11px] font-semibold text-gray-700 transition-colors shadow-2xs"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Interactive Visual Time Slot Range Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-700">
                    หรือคลิกเลือกช่วงเวลาจากตาราง:
                  </span>
                  <div className="flex items-center gap-3 text-[11px] text-gray-500">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-orange-600 inline-block" />
                      เริ่ม / สิ้นสุด
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-orange-200 border border-orange-400 inline-block" />
                      ช่วงที่จอง
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
                  {TIME_SLOTS.map((slot) => {
                    const slotM = timeToMinutes(slot);
                    const startM = timeToMinutes(startTime);
                    const endM = timeToMinutes(endTime);
                    const isStart = slot === startTime;
                    const isEnd = slot === endTime;
                    const isBetween = slotM > startM && slotM < endM;

                    let btnClass = 'bg-gray-50 hover:bg-orange-50 text-gray-700 border border-gray-200/80';
                    if (isStart || isEnd) {
                      btnClass = 'bg-orange-600 text-white font-extrabold shadow-xs ring-2 ring-orange-600/30 border-orange-600 z-10';
                    } else if (isBetween) {
                      btnClass = 'bg-orange-100 text-orange-900 font-bold border-y border-orange-300';
                    }

                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => handleSlotClick(slot)}
                        className={`py-2 px-1 rounded-lg text-center transition-all ${btnClass}`}
                      >
                        <span className="block text-[11px] leading-tight font-bold">{slot}</span>
                        {isStart && (
                          <span className="block text-[9px] uppercase tracking-wider font-extrabold text-orange-100 mt-0.5">
                            เริ่ม
                          </span>
                        )}
                        {isEnd && (
                          <span className="block text-[9px] uppercase tracking-wider font-extrabold text-orange-100 mt-0.5">
                            สิ้นสุด
                          </span>
                        )}
                        {isBetween && (
                          <span className="block text-[9px] text-orange-700/80 font-medium mt-0.5">
                            ช่วงจอง
                          </span>
                        )}
                        {!isStart && !isEnd && !isBetween && (
                          <span className="block text-[9px] text-gray-400 font-normal mt-0.5">
                            ว่าง
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Multi-Selector (Participants & Meeting Tags) */}
          <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">2</span>
                  Multi-Selector (Participants & Meeting Tags)
                </h2>
                <p className="text-xs text-gray-500 ml-8">
                  เลือกผู้เข้าร่วมประชุมหลายคน พร้อมแท็กหมวดหมู่การประชุม
                </p>
              </div>

              {/* Live Capacity Counter */}
              <div className="ml-8 sm:ml-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-orange-50/80 border border-orange-200/80 text-xs">
                <Users className="w-3.5 h-3.5 text-orange-600" />
                <span className="font-semibold text-gray-700">
                  เลือกแล้ว: <strong className="text-orange-700">{selectedAttendees.length}</strong> / สูงสุด {selectedRoom.capacity} ที่นั่ง
                </span>
                <div className="w-14 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      selectedAttendees.length > selectedRoom.capacity
                        ? 'bg-rose-500'
                        : 'bg-orange-500'
                    }`}
                    style={{
                      width: `${Math.min(100, (selectedAttendees.length / selectedRoom.capacity) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Part 1: Attendees Multi-Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                  เลือกผู้เข้าร่วม (Multiple Attendees)
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={handleAddAllEngineering}
                    className="text-orange-600 hover:text-orange-700 font-semibold hover:underline"
                  >
                    + เพิ่มทีม Dev
                  </button>
                  <span className="text-gray-300">|</span>
                  <button
                    type="button"
                    onClick={handleClearAttendees}
                    className="text-gray-400 hover:text-gray-600 font-medium"
                  >
                    ล้างทั้งหมด
                  </button>
                </div>
              </div>

              {/* Multi-Select Search Box & Dropdown */}
              <div className="relative">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 pointer-events-none" />
                  <input
                    type="text"
                    value={searchAttendeeQuery}
                    onChange={(e) => setSearchAttendeeQuery(e.target.value)}
                    onFocus={() => setIsAttendeeDropdownOpen(true)}
                    placeholder="ค้นหาชื่อ, อีเมล หรือแผนก (หรือพิมพ์อีเมลแล้วกด Enter)..."
                    className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs bg-gray-50 focus:bg-white placeholder:text-gray-400 transition-colors"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddNewCustomAttendee();
                      }
                    }}
                  />
                  {searchAttendeeQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchAttendeeQuery('')}
                      className="absolute right-3 text-gray-400 hover:text-gray-600 p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAttendeeDropdownOpen(!isAttendeeDropdownOpen)}
                      className="absolute right-3 text-gray-400 hover:text-gray-600 p-0.5"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Dropdown Options */}
                {isAttendeeDropdownOpen && (
                  <div className="absolute z-30 left-0 right-0 mt-1.5 bg-white rounded-xl border border-gray-200 shadow-xl max-h-60 overflow-y-auto p-1.5 divide-y divide-gray-50">
                    <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold text-gray-400">
                      <span>รายชื่อสมาชิกในองค์กร</span>
                      <button
                        type="button"
                        onClick={() => setIsAttendeeDropdownOpen(false)}
                        className="text-orange-600 hover:underline"
                      >
                        เสร็จสิ้น
                      </button>
                    </div>
                    {filteredUsers.length === 0 ? (
                      <div className="p-3 text-center text-xs text-gray-500">
                        ไม่พบรายชื่อตรงกับคำค้นหา
                        {searchAttendeeQuery.includes('@') && (
                          <button
                            type="button"
                            onClick={handleAddNewCustomAttendee}
                            className="text-orange-600 font-bold hover:underline block mt-1 mx-auto"
                          >
                            + เพิ่ม "{searchAttendeeQuery}" เป็นผู้เข้าร่วมภายนอก
                          </button>
                        )}
                      </div>
                    ) : (
                      filteredUsers.map((user) => {
                        const isSelected = selectedAttendees.includes(user.id);
                        return (
                          <div
                            key={user.id}
                            onClick={() => toggleAttendee(user.id)}
                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-orange-50/80 text-gray-900 font-semibold'
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <img
                                src={user.avatar}
                                alt={user.name}
                                className="w-7 h-7 rounded-full object-cover ring-1 ring-gray-200"
                              />
                              <div>
                                <div className="text-xs font-bold leading-tight flex items-center gap-1.5">
                                  {user.name}
                                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-gray-100 text-gray-600 font-normal">
                                    {user.department}
                                  </span>
                                </div>
                                <div className="text-[11px] text-gray-400 leading-tight">
                                  {user.email} • {user.role}
                                </div>
                              </div>
                            </div>

                            <div
                              className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
                                isSelected
                                  ? 'bg-orange-600 border-orange-600 text-white'
                                  : 'border-gray-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Selected Chips List */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedAttendees.map((userId) => {
                  const user = DIRECTORY_USERS.find((u) => u.id === userId);
                  const displayName = user ? user.name : userId;
                  const displayAvatar = user?.avatar;

                  return (
                    <span
                      key={userId}
                      className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 border border-gray-200/80 hover:bg-orange-50 hover:border-orange-200 transition-colors shadow-2xs group"
                    >
                      {displayAvatar ? (
                        <img
                          src={displayAvatar}
                          alt={displayName}
                          className="w-4 h-4 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-4 h-4 rounded-full bg-orange-600 text-white text-[10px] flex items-center justify-center font-bold">
                          {displayName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <span>{displayName}</span>
                      <button
                        type="button"
                        onClick={() => toggleAttendee(userId)}
                        className="text-gray-400 group-hover:text-rose-500 hover:scale-110 transition-all ml-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}

                {selectedAttendees.length === 0 && (
                  <span className="text-xs text-gray-400 italic">
                    ยังไม่ได้เลือกผู้เข้าร่วม (คลิกช่องค้นหาด้านบนเพื่อเลือก)
                  </span>
                )}
              </div>
            </div>

            {/* Part 2: Multi-Select Meeting Tags */}
            <div className="pt-3 border-t border-gray-100 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-orange-600" />
                  แท็กหมวดหมู่การประชุม (Meeting Tags Multi-Select)
                </label>
                <span className="text-[11px] text-gray-400">เลือกได้หลายรายการ</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {MEETING_TAGS.map((tag) => {
                  const isSelected = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-orange-600 border-orange-600 text-white shadow-xs'
                          : 'bg-white border-gray-200 text-gray-600 hover:border-orange-300 hover:bg-orange-50/50'
                      }`}
                    >
                      <span>{tag}</span>
                      {isSelected ? (
                        <Check className="w-3 h-3 stroke-[3]" />
                      ) : (
                        <Plus className="w-3 h-3 text-gray-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 3: Equipment & Add-on Services */}
          <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">3</span>
                Equipment & Room Add-ons
              </h2>
              <p className="text-xs text-gray-500 ml-8">
                Setup AV hardware and services prior to your arrival
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {AVAILABLE_ADD_ONS.map((addon) => {
                const Icon = addon.icon;
                const isChecked = selectedAddOns.includes(addon.id);
                return (
                  <div
                    key={addon.id}
                    onClick={() => toggleAddOn(addon.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start gap-3 ${isChecked
                      ? 'border-orange-600 bg-orange-50/50 shadow-2xs'
                      : 'border-gray-200 hover:bg-gray-50'
                      }`}
                  >
                    <div
                      className={`p-2 rounded-lg shrink-0 ${isChecked
                        ? 'bg-orange-600 text-white'
                        : 'bg-gray-100 text-gray-500'
                        }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-900">
                          {addon.name}
                        </span>
                        {isChecked && (
                          <Check className="w-3.5 h-3.5 text-orange-600" />
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">
                        {addon.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Special Requests / Facility Notes */}
          <div className="bg-white rounded-2xl border border-gray-200/90 p-6 shadow-xs space-y-3">
            <div>
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-50 text-orange-600 inline-flex items-center justify-center text-xs font-bold">4</span>
                Special Instructions for Facilities (Optional)
              </h2>
              <p className="text-xs text-gray-500 ml-8">
                Notes for room temperature, whiteboard markers, or seating configuration
              </p>
            </div>

            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Please set up U-shape seating for 10 people and provide guest Wi-Fi passes."
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-sm placeholder:text-gray-400 bg-white"
            />
          </div>

          {/* Mobile Submit Button */}
          <div className="lg:hidden">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 rounded-xl bg-orange-600 text-white font-bold text-sm hover:bg-orange-700 shadow-md shadow-orange-600/20 active:scale-98 transition-all flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <span>Confirming Booking...</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Reservation</span>
                </>
              )}
            </button>
          </div>

        </form>

        {/* Right Column: Sticky Summary Card */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 bg-white rounded-2xl border border-gray-200/90 shadow-md overflow-hidden">

            {/* Room Image Preview */}
            <div className="relative h-44 w-full">
              <img
                src={selectedRoom.image}
                alt={selectedRoom.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-gray-950/85 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 text-white">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-200">
                  Selected Conference Space
                </span>
                <h3 className="font-extrabold text-lg text-white">
                  {selectedRoom.name}
                </h3>
              </div>
            </div>

            {/* Summary Details */}
            <div className="p-5 space-y-4">
              <div className="space-y-2.5 text-xs pb-4 border-b border-gray-100">
                <div className="flex items-center justify-between text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    Location
                  </span>
                  <span className="font-semibold text-gray-900">{selectedRoom.location}</span>
                </div>

                <div className="flex items-center justify-between text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-gray-400" />
                    Capacity
                  </span>
                  <span className="font-semibold text-gray-900">Up to {selectedRoom.capacity} People</span>
                </div>

                <div className="flex items-center justify-between text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-orange-500" />
                    Attendees
                  </span>
                  <span className="font-bold text-gray-900">
                    {selectedAttendees.length} Selected
                  </span>
                </div>

                <div className="flex items-center justify-between text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    Date
                  </span>
                  <span className="font-semibold text-orange-600">{quickDateLabel}</span>
                </div>

                <div className="flex items-center justify-between text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    Time Window
                  </span>
                  <span className="font-semibold text-gray-900">
                    {startTime} – {endTime}
                  </span>
                </div>

                <div className="flex items-center justify-between text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-orange-500" />
                    Duration
                  </span>
                  <span className="font-bold text-orange-600">
                    {durationInfo.text}
                  </span>
                </div>

                <div className="flex items-center justify-between text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-gray-400" />
                    Mode
                  </span>
                  <span className="font-semibold text-gray-900">
                    {isHybrid ? 'Hybrid (Zoom/Meet)' : 'In-Person'}
                  </span>
                </div>
              </div>

              {/* Selected Add-ons */}
              <div>
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  Included Amenities ({selectedAddOns.length})
                </span>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {selectedAddOns.map((id) => {
                    const match = AVAILABLE_ADD_ONS.find((a) => a.id === id);
                    if (!match) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold bg-orange-50 text-orange-700 px-2 py-0.5 rounded border border-orange-100"
                      >
                        <Check className="w-2.5 h-2.5 text-orange-600" />
                        {match.name.split('&')[0]}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Selected Meeting Tags */}
              {selectedTags.length > 0 && (
                <div className="pt-1">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    Meeting Tags ({selectedTags.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {selectedTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded border border-gray-200"
                      >
                        <Tag className="w-2.5 h-2.5 text-orange-600" />
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Instant Book CTA */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleConfirmReservation}
                  disabled={isSubmitting}
                  className="w-full py-3.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm shadow-md shadow-orange-600/20 active:scale-98 transition-all flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Confirming Reservation...</span>
                    </div>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm & Book Room</span>
                    </>
                  )}
                </button>

                <p className="text-[11px] text-gray-400 text-center mt-2.5">
                  Instant booking • Free cancellation up to 15 mins before start
                </p>
              </div>

              {/* Workplace facilities badge */}
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center gap-2.5 text-xs text-gray-500">
                <Share2 className="w-4 h-4 text-orange-500 shrink-0" />
                <span>Room access pin & directions will be emailed upon confirmation.</span>
              </div>

            </div>

          </div>
        </div>

      </div>

    </div>
  );
};

export default BookRoomPage;
