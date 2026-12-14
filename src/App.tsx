import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import BookRoomPage from './components/BookRoomPage';
import RoomScheduleCalendar from './components/RoomScheduleCalendar';
import AdminPage from './components/AdminPage';
import { NavItemKey, Room, Booking, AdminRole } from './types';
import {
  fetchRoomsFromSheet,
  fetchBookingsFromSheet,
  getCachedRooms,
  getCachedBookings
} from './services/googleSheetsApi';
import {
  Building2,
  Users,
  Tv,
  Wifi,
  Coffee,
  Clock,
  MapPin,
  Calendar,
  ArrowRight,
  Filter,
  Video,
  PlusCircle,
  Sparkles,
  X,
  Wrench
} from 'lucide-react';

const getAmenityIcon = (amenity: string) => {
  const lower = amenity.toLowerCase();
  if (lower.includes('display') || lower.includes('tv') || lower.includes('screen') || lower.includes('kit') || lower.includes('board') || lower.includes('จอ')) {
    return <Tv className="w-3 h-3 text-gray-500" />;
  }
  if (lower.includes('wifi') || lower.includes('wireless') || lower.includes('cast') || lower.includes('ไวไฟ')) {
    return <Wifi className="w-3 h-3 text-gray-500" />;
  }
  if (lower.includes('coffee') || lower.includes('espresso') || lower.includes('catering') || lower.includes('ชา') || lower.includes('กาแฟ')) {
    return <Coffee className="w-3 h-3 text-gray-500" />;
  }
  return null;
};

export function App() {
  const [activeTab, setActiveTab] = useState<NavItemKey>(() => {
    try {
      const saved = localStorage.getItem('roomreserve_active_tab') as NavItemKey;
      // Never auto-restore 'admin' tab without explicit password authentication
      if (saved && ['rooms', 'schedule', 'book-room'].includes(saved)) {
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
      if (tab !== 'admin') {
        localStorage.setItem('roomreserve_active_tab', tab);
      }
    } catch {
      // ignore
    }
  };

  // State สำหรับห้องประชุมและรายการจอง (ใช้ข้อมูลจาก Cache ก่อนเพื่อให้เปิดเว็บแล้วแสดงทันทีใน 0 วินาที)
  const [rooms, setRooms] = useState<Room[]>(() => getCachedRooms());
  const [selectedRoomId, setSelectedRoomId] = useState<string>(() => {
    const initial = getCachedRooms();
    return initial.length > 0 ? initial[0].id : '';
  });
  const [bookings, setBookings] = useState<Booking[]>(() => getCachedBookings());
  const [isLoading, setIsLoading] = useState<boolean>(() => getCachedRooms().length === 0);

  // ดึงข้อมูลห้องประชุมและรายการจองจาก Google Sheets Backend (Background Sync พร้อม Auto-Retry)
  useEffect(() => {
    let isMounted = true;

    const loadData = async () => {
      // แสดง spinner เฉพาะกรณีที่ยังไม่มีข้อมูลในแคชเลย
      if (rooms.length === 0) {
        setIsLoading(true);
      }

      try {
        const [roomsData, bookingsData] = await Promise.all([
          fetchRoomsFromSheet(),
          fetchBookingsFromSheet()
        ]);

        if (isMounted) {
          if (Array.isArray(roomsData) && roomsData.length > 0) {
            setRooms(roomsData);
            setSelectedRoomId((prev) => (prev && roomsData.some((r) => r.id === prev) ? prev : roomsData[0].id));
          }
          if (Array.isArray(bookingsData)) {
            setBookings(bookingsData);
          }
        }
      } catch (err) {
        console.warn('Failed to load data from Google Sheets:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Admin authentication state & role (saved in sessionStorage)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('roomreserve_admin_auth') === 'true';
    } catch {
      return false;
    }
  });

  const [adminRole, setAdminRole] = useState<AdminRole>(() => {
    try {
      const saved = sessionStorage.getItem('roomreserve_admin_role');
      if (saved === 'developer' || saved === 'manager') return saved;
    } catch {
      // ignore
    }
    return 'manager';
  });

  const handleAdminLogin = (role: AdminRole = 'manager') => {
    try {
      sessionStorage.setItem('roomreserve_admin_auth', 'true');
      sessionStorage.setItem('roomreserve_admin_role', role);
    } catch {
      // ignore
    }
    setAdminRole(role);
    setIsAdminAuthenticated(true);
  };

  const handleAdminLogout = () => {
    try {
      sessionStorage.removeItem('roomreserve_admin_auth');
      sessionStorage.removeItem('roomreserve_admin_role');
    } catch {
      // ignore
    }
    setAdminRole('manager');
    setIsAdminAuthenticated(false);
    handleTabChange('rooms');
  };

  const handleStartBooking = (roomId: string) => {
    setSelectedRoomId(roomId);
    handleTabChange('book-room');
  };

  const handleBookingCreated = (newBooking: Booking) => {
    setBookings((prev) => [newBooking, ...prev]);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col text-gray-900 font-sans">
      {/* Conference Room Navbar */}
      <Navbar
        currentTab={activeTab}
        onTabChange={handleTabChange}
        brandName="ระบบจองสถานที่"
        isAdminAuthenticated={isAdminAuthenticated}
        adminRole={adminRole}
        onAdminLogin={handleAdminLogin}
        onAdminLogout={handleAdminLogout}
        onAdminClick={() => handleTabChange('admin')}
        roomCount={rooms.length}
      />

      {/* Main Content Area */}
      {activeTab === 'book-room' ? (
        <BookRoomPage
          rooms={rooms}
          bookings={bookings}
          selectedRoomId={selectedRoomId}
          onBackToRooms={() => handleTabChange('rooms')}
          onBookingSuccess={handleBookingCreated}
          onViewSchedule={() => handleTabChange('schedule')}
        />
      ) : activeTab === 'admin' ? (
        <AdminPage
          rooms={rooms}
          onUpdateRooms={setRooms}
          bookings={bookings}
          onUpdateBookings={setBookings}
          onBackToRooms={() => handleTabChange('rooms')}
          onNavigateTab={handleTabChange}
          isAdminAuthenticated={isAdminAuthenticated}
          adminRole={adminRole}
          onLogin={handleAdminLogin}
          onLogout={handleAdminLogout}
        />
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">

          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between pb-4 sm:pb-6 border-b border-gray-200/80 gap-3 sm:gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                {activeTab === 'rooms' && 'รายการสถานที่และห้องประชุม'}
                {activeTab === 'schedule' && 'ตารางการใช้งานห้องประชุม'}
              </h1>
              <p className="text-gray-500 text-xs sm:text-sm mt-1">
                {activeTab === 'schedule' && 'ตารางเวลาการใช้งานตามข้อมูลจริง'}
              </p>
            </div>     
          </div>

          {/* Tab 1: Rooms View */}
          {activeTab === 'rooms' && (
            <div className="mt-8 space-y-6">
              {/* Room Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {isLoading ? (
                  <div className="col-span-full py-20 text-center">
                    <div className="inline-block w-8 h-8 border-3 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-xs text-gray-500 font-medium">กำลังโหลดข้อมูลห้องประชุม...</p>
                  </div>
                ) : rooms.length === 0 ? (
                  <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-gray-200/90 shadow-xs p-8">
                    <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto mb-3 border border-orange-100">
                      <Building2 className="w-7 h-7" />
                    </div>
                    <h3 className="text-base font-bold text-gray-900">ยังไม่มีข้อมูลห้องประชุม</h3>
                    <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                      ระบบเชื่อมต่อกับ Google Sheets เรียบร้อยแล้ว สามารถเพิ่มห้องใหม่ได้โดยตรงในสเปรดชีต Google Sheets หรือผ่านหน้า Admin
                    </p>
                  </div>
                ) : (
                  <>
                    {rooms.map((room) => {
                      const isMaintenance = room.status === 'maintenance';

                      return (
                    <div
                      key={room.id}
                      className={`bg-white rounded-2xl border overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 flex flex-col group ${
                        isMaintenance
                          ? 'border-amber-200 bg-amber-50/10'
                          : 'border-gray-200/80 hover:border-orange-200'
                      }`}
                    >
                      <div className="relative h-48 w-full overflow-hidden bg-slate-100 flex items-center justify-center">
                        {/* Placeholder when no image is provided or loading */}
                        <div className="flex flex-col items-center justify-center text-gray-400 gap-2 p-6 text-center select-none absolute">
                          <div className="w-14 h-14 rounded-2xl bg-white border border-gray-200/80 shadow-2xs flex items-center justify-center text-gray-400 group-hover:text-orange-500 group-hover:border-orange-200 transition-colors">
                            <Building2 className="w-7 h-7" />
                          </div>
                          <span className="text-xs font-semibold text-gray-600">{room.name}</span>
                        </div>

                        {room.image ? (
                          <img
                            src={room.image}
                            alt={room.name}
                            className={`w-full h-full object-cover relative z-1 transition-transform duration-300 ${
                              isMaintenance ? 'grayscale opacity-75' : 'group-hover:scale-105'
                            }`}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : null}
                        {isMaintenance && (
                          <div className="absolute top-3 left-3 bg-amber-500 text-white text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                            <Wrench className="w-3.5 h-3.5" />
                            <span>ปิดปรับปรุง</span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                            {room.location ? (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-gray-400" />
                                {room.location}
                              </span>
                            ) : null}
                          </div>
                          <h3 className="font-bold text-gray-900 text-lg group-hover:text-orange-600 transition-colors">
                            {room.name}
                          </h3>
                          {room.description ? (
                            <p className="text-xs text-gray-500 line-clamp-2 mt-1">
                              {room.description}
                            </p>
                          ) : null}

                          {room.amenities && room.amenities.length > 0 ? (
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
                          ) : null}
                        </div>

                        {isMaintenance ? (
                          <button
                            type="button"
                            disabled
                            className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200"
                          >
                            <span>ปิดปรับปรุง (Maintenance)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleStartBooking(room.id)}
                            className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-orange-600 text-white hover:bg-orange-700 shadow-sm shadow-orange-600/20 active:scale-[0.98] transition-all cursor-pointer"
                          >
                            <span>จองห้อง</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* การ์ดสำหรับเลือกจองสถานที่อื่นๆ (ระบุสถานที่เอง) */}
                <div className="bg-gradient-to-br from-white via-orange-50/20 to-amber-50/30 rounded-2xl border-2 border-dashed border-orange-300/80 overflow-hidden shadow-xs hover:shadow-md hover:border-orange-400 transition-all duration-200 flex flex-col group">
                  <div className="relative h-48 w-full overflow-hidden bg-gradient-to-br from-orange-100/50 to-amber-100/40 flex items-center justify-center p-6 text-center">
                    <div className="flex flex-col items-center justify-center gap-2.5">
                      <div className="w-16 h-16 rounded-2xl bg-white border border-orange-200 shadow-sm flex items-center justify-center text-orange-600 group-hover:scale-110 group-hover:bg-orange-600 group-hover:text-white transition-all duration-300">
                        <PlusCircle className="w-8 h-8" />
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 bg-orange-100/80 px-2.5 py-0.5 rounded-full border border-orange-200">
                        <Sparkles className="w-3 h-3 text-orange-500" />
                        ระบุสถานที่ได้เอง
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1 text-xs text-orange-600 font-semibold mb-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>พื้นที่ / สถานที่อื่นๆ</span>
                      </div>
                      <h3 className="font-extrabold text-gray-900 text-lg group-hover:text-orange-600 transition-colors">
                        สถานที่อื่นๆ (ระบุเอง)
                      </h3>
                      <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                        ต้องการจองพื้นที่ ลานกิจกรรม หรือห้องอื่นๆ ที่ไม่มีในรายการ สามารถระบุชื่อสถานที่ที่ต้องการใช้งานได้เอง
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleStartBooking('other')}
                      className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-gradient-to-r from-orange-600 to-amber-600 text-white hover:from-orange-700 hover:to-amber-700 shadow-sm shadow-orange-600/20 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <span>จองสถานที่อื่นๆ</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
            </div>
          )}

          {/* Tab 2: Schedule View */}
          {activeTab === 'schedule' && (
            <RoomScheduleCalendar
              rooms={rooms}
              bookings={bookings}
              onStartBooking={handleStartBooking}
              initialSelectedRoomId="all"
            />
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
