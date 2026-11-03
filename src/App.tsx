import { useState } from 'react';
import Navbar from './components/Navbar';
import BookRoomPage from './components/BookRoomPage';
import { NavItemKey, Room, Booking } from './types';
import {
  Users,
  Tv,
  Wifi,
  Coffee,
  Clock,
  MapPin,
  Calendar,
  ArrowRight,
  Filter,
  Trash2,
  CalendarCheck,
  Video,
  PlusCircle
} from 'lucide-react';

const getAmenityIcon = (amenity: string) => {
  const lower = amenity.toLowerCase();
  if (lower.includes('display') || lower.includes('tv') || lower.includes('screen') || lower.includes('kit') || lower.includes('board')) {
    return <Tv className="w-3 h-3 text-gray-500" />;
  }
  if (lower.includes('wifi') || lower.includes('wireless') || lower.includes('cast')) {
    return <Wifi className="w-3 h-3 text-gray-500" />;
  }
  if (lower.includes('coffee') || lower.includes('espresso') || lower.includes('catering')) {
    return <Coffee className="w-3 h-3 text-gray-500" />;
  }
  return null;
};

const SAMPLE_ROOMS: Room[] = [
  {
    id: 'room-1',
    name: 'Atlas Boardroom',
    location: 'Floor 4, West Wing',
    capacity: 16,
    status: 'available',
    amenities: ['4K Dual Display', 'Polycom Video', 'Whiteboard', 'Catering Station'],
    image: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
    description: 'Executive conference room with panoramic skyline views, dual 85" 4K displays, and premium Polycom telepresence kit.',
  },
  {
    id: 'room-2',
    name: 'Innovation Studio',
    location: 'Floor 3, Central Hub',
    capacity: 8,
    status: 'available',
    amenities: ['Zoom Room Kit', 'Smart Board', 'Modular Seating'],
    image: 'https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=800&q=80',
    description: 'Creative workshop space equipped with digital interactive whiteboard and reconfigurable tables.',
  },
  {
    id: 'room-3',
    name: 'Apollo Focus Room',
    location: 'Floor 2, Quiet Zone',
    capacity: 4,
    status: 'available',
    nextAvailable: 'Now',
    amenities: ['Webcam & Mic', 'Standing Desk', 'Acoustic Panels'],
    image: 'https://images.unsplash.com/photo-1503423571797-2d2bb372094a?auto=format&fit=crop&w=800&q=80',
    description: 'Compact acoustic pod optimized for 1-on-1s, confidential reviews, and high-focus client video calls.',
  },
  {
    id: 'room-4',
    name: 'Horizon Creative Pod',
    location: 'Floor 5, Terrace Wing',
    capacity: 6,
    status: 'available',
    amenities: ['Wireless Screen Cast', 'Espresso Access', 'Whiteboard'],
    image: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=800&q=80',
    description: 'Naturally lit space with terrace views, wireless screen mirroring, and direct espresso lounge access.',
  },
];

const INITIAL_BOOKINGS: Booking[] = [
  {
    id: 'RES-10492',
    roomId: 'room-2',
    roomName: 'Innovation Studio',
    roomLocation: 'Floor 3, Central Hub',
    roomImage: 'https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=800&q=80',
    meetingTitle: 'Design System & Token Architecture',
    organizer: 'Alex Morgan',
    date: 'Today (Nov 3)',
    startTime: '03:00 PM',
    endTime: '04:00 PM',
    duration: '60 mins',
    attendeesCount: 6,
    attendeeEmails: ['sarah.chen@company.com', 'marcus.vance@company.com'],
    isHybrid: true,
    addOns: ['video-conf', 'wireless-cast'],
    notes: 'Need whiteboard markers and adapter cables.',
    status: 'confirmed',
    createdAt: '2 hours ago',
  },
  {
    id: 'RES-09821',
    roomId: 'room-1',
    roomName: 'Atlas Boardroom',
    roomLocation: 'Floor 4, West Wing',
    roomImage: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
    meetingTitle: 'Quarterly Executive Review',
    organizer: 'Alex Morgan',
    date: 'Tomorrow (Nov 4)',
    startTime: '10:00 AM',
    endTime: '11:30 AM',
    duration: '90 mins',
    attendeesCount: 14,
    attendeeEmails: ['elena.rostova@company.com', 'ceo.office@company.com'],
    isHybrid: true,
    addOns: ['video-conf', 'catering'],
    status: 'confirmed',
    createdAt: 'Yesterday',
  },
];

export function App() {
  const [activeTab, setActiveTab] = useState<NavItemKey>(() => {
    try {
      const saved = localStorage.getItem('roomreserve_active_tab') as NavItemKey;
      if (saved && ['rooms', 'schedule', 'my-bookings', 'book-room'].includes(saved)) {
        return saved;
      }
    } catch {
      // fallback
    }
    return 'rooms';
  });

  const handleTabChange = (tab: NavItemKey) => {
    setActiveTab(tab);
    try {
      localStorage.setItem('roomreserve_active_tab', tab);
    } catch {
      // ignore
    }
  };

  const [selectedRoomId, setSelectedRoomId] = useState<string>('room-1');
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);

  const activeBookingsCount = bookings.filter((b) => b.status === 'confirmed').length;

  const handleStartBooking = (roomId: string) => {
    setSelectedRoomId(roomId);
    handleTabChange('book-room');
  };

  const handleBookingCreated = (newBooking: Booking) => {
    setBookings((prev) => [newBooking, ...prev]);
  };

  const handleCancelBooking = (bookingId: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col text-gray-900 font-sans">
      {/* Conference Room Navbar */}
      <Navbar
        currentTab={activeTab}
        onTabChange={handleTabChange}
        brandName="RoomReserve"
        myBookingsCount={activeBookingsCount}
      />

      {/* Main Content Area */}
      {activeTab === 'book-room' ? (
        <BookRoomPage
          rooms={SAMPLE_ROOMS}
          selectedRoomId={selectedRoomId}
          onBackToRooms={() => handleTabChange('rooms')}
          onBookingSuccess={handleBookingCreated}
          onViewMyBookings={() => handleTabChange('my-bookings')}
        />
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">

          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between pb-6 border-b border-gray-200/80 gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-orange-50 text-orange-700 text-xs font-semibold uppercase tracking-wider mb-2 border border-orange-100">
                Conference Room Booking Portal
              </div>
              <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                {activeTab === 'rooms' && 'Available Conference Rooms'}
                {activeTab === 'schedule' && 'Conference Schedule & Timetable'}
                {activeTab === 'my-bookings' && 'My Active Reservations'}
              </h1>
              <p className="text-gray-500 text-sm mt-1">
                {activeTab === 'rooms' && 'Browse premium conference rooms, check capacity, and book in seconds.'}
                {activeTab === 'schedule' && 'Live timetable across all campus floors and wings for today.'}
                {activeTab === 'my-bookings' && 'Manage your scheduled meetings, invitations, and AV requirements.'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedRoomId('room-1');
                  handleTabChange('book-room');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm shadow-md shadow-orange-600/20 active:scale-95 transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Reserve a Room</span>
              </button>
            </div>
          </div>

          {/* Tab 1: Rooms View */}
          {activeTab === 'rooms' && (
            <div className="mt-8 space-y-6">
              {/* Filter bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-white p-4 rounded-xl border border-gray-200/80 shadow-xs gap-3">
                <div className="flex items-center gap-3 text-sm text-gray-600 font-medium">
                  <Filter className="w-4 h-4 text-gray-400" />
                  <span>Showing <strong>{SAMPLE_ROOMS.length}</strong> available conference spaces</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500 font-medium">Quick filter:</span>
                  <span className="px-2.5 py-1 text-xs rounded-full bg-orange-50 text-orange-700 font-semibold cursor-pointer border border-orange-100">
                    All Capacities
                  </span>
                  <span className="px-2.5 py-1 text-xs rounded-full bg-gray-100 text-gray-600 font-medium hover:bg-gray-200 cursor-pointer">
                    Available Now
                  </span>
                </div>
              </div>

              {/* Room Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {SAMPLE_ROOMS.map((room) => (
                  <div
                    key={room.id}
                    className="bg-white rounded-2xl border border-gray-200/80 overflow-hidden shadow-xs hover:shadow-md hover:border-orange-200 transition-all duration-200 flex flex-col group"
                  >
                    <div className="relative h-48 w-full overflow-hidden bg-gray-100">
                      <img
                        src={room.image}
                        alt={room.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute top-3 right-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500 text-white shadow-xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          Available Now
                        </span>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-gray-400" />
                            {room.location}
                          </span>
                          <span className="flex items-center gap-1 font-semibold text-gray-700">
                            <Users className="w-3.5 h-3.5 text-orange-500" />
                            Up to {room.capacity}
                          </span>
                        </div>
                        <h3 className="font-bold text-gray-900 text-lg group-hover:text-orange-600 transition-colors">
                          {room.name}
                        </h3>
                        {room.description && (
                          <p className="text-xs text-gray-500 line-clamp-2 mt-1">
                            {room.description}
                          </p>
                        )}

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {room.amenities.map((item, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 text-[11px] font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md"
                            >
                              {getAmenityIcon(item)}
                              {item}
                            </span>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleStartBooking(room.id)}
                        className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-orange-600 text-white hover:bg-orange-700 shadow-sm shadow-orange-600/20 active:scale-[0.98] transition-all"
                      >
                        <span>จองห้อง</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 2: Schedule View */}
          {activeTab === 'schedule' && (
            <div className="mt-8 bg-white rounded-2xl border border-gray-200/80 p-6 shadow-xs">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-orange-600" />
                  <h2 className="font-bold text-gray-900 text-lg">Today's Schedule Overview</h2>
                </div>
                <span className="text-xs font-semibold bg-orange-50 text-orange-700 px-3 py-1 rounded-full border border-orange-100">
                  Floor 1-5 Timeline
                </span>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/60 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="text-center font-bold text-gray-700 border-r border-gray-200 pr-4">
                      <div className="text-xs text-gray-400 font-medium">TIME</div>
                      <div className="text-base text-orange-600">09:00 - 10:30</div>
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">Sprint Planning & Retro</h4>
                      <p className="text-xs text-gray-500">Atlas Boardroom • 12 Attendees</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    Completed
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-orange-50/50 border border-orange-100 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="text-center font-bold text-gray-700 border-r border-orange-200/60 pr-4">
                      <div className="text-xs text-gray-400 font-medium">TIME</div>
                      <div className="text-base text-orange-700">11:00 - 12:30</div>
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">Client Product Demo</h4>
                      <p className="text-xs text-gray-500">Apollo Focus Room • 4 Attendees</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> In Progress
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/60 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="text-center font-bold text-gray-700 border-r border-gray-200 pr-4">
                      <div className="text-xs text-gray-400 font-medium">TIME</div>
                      <div className="text-base text-orange-600">14:00 - 15:00</div>
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900">Architecture Review</h4>
                      <p className="text-xs text-gray-500">Innovation Studio • 8 Attendees</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-200 text-gray-700">
                    Upcoming
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: My Bookings View */}
          {activeTab === 'my-bookings' && (
            <div className="mt-8 space-y-4">
              <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-xs">
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <CalendarCheck className="w-5 h-5 text-orange-600" />
                    <h3 className="font-bold text-gray-900 text-lg">Active Bookings ({bookings.length})</h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRoomId('room-1');
                      handleTabChange('book-room');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 px-3 py-1.5 rounded-lg transition-colors border border-orange-100"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Book New Room</span>
                  </button>
                </div>

                {bookings.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3 text-gray-400">
                      <Calendar className="w-6 h-6" />
                    </div>
                    <h4 className="font-bold text-gray-900">No active reservations</h4>
                    <p className="text-xs text-gray-500 mt-1 mb-4">
                      You don't have any conference rooms booked right now.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleTabChange('book-room')}
                      className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-sm"
                    >
                      Book a Room Now
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {bookings.map((booking) => (
                      <div
                        key={booking.id}
                        className="p-5 rounded-2xl border border-gray-200/90 bg-white hover:border-gray-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs"
                      >
                        <div className="flex items-start gap-4">
                          <img
                            src={booking.roomImage}
                            alt={booking.roomName}
                            className="w-20 h-20 rounded-xl object-cover shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-bold text-gray-900 text-base">
                                {booking.meetingTitle}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                                Confirmed
                              </span>
                              {booking.isHybrid && (
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-medium flex items-center gap-1 border border-orange-100">
                                  <Video className="w-3 h-3" /> Hybrid
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-gray-600 font-medium flex items-center gap-2">
                              <span><strong>{booking.roomName}</strong> ({booking.roomLocation})</span>
                              <span>•</span>
                              <span className="text-orange-600 font-bold">{booking.date} at {booking.startTime} - {booking.endTime}</span>
                            </p>

                            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-500">
                              <span className="flex items-center gap-1">
                                <Users className="w-3 h-3 text-gray-400" />
                                {booking.attendeesCount} attendees
                              </span>
                              <span>•</span>
                              <span className="text-gray-400 font-mono text-[11px]">
                                Ref: {booking.id}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(booking.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-3.5 py-2 rounded-xl transition-colors border border-rose-200"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Cancel Booking</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

        </main>
      )}

      {/* Footer */}
      <footer className="border-t border-gray-200/80 bg-white py-6 mt-12 text-center text-xs text-gray-500">
        <p>© 2026 RoomReserve Inc. All conference rooms managed under Workplace Facility Services.</p>
      </footer>
    </div>
  );
}

export default App;
