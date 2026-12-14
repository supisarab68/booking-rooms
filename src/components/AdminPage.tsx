import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  LayoutGrid,
  CalendarDays,
  BookmarkCheck,
  Building2,
  Calendar,
  Clock,
  Users,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Clock3,
  XCircle,
  Search,
  Filter,
  Plus,
  Trash2,
  Check,
  X,
  RefreshCw,
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  Wrench,
  Copy,
  CheckCheck,
  Lock,
  LogOut,
  KeyRound,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Link2,
  Code2,
  Sparkles,
  ArrowUpDown,
  RotateCcw,
  Pencil,
  Image as ImageIcon
} from 'lucide-react';
import { Room, Booking, NavItemKey, AdminRole } from '../types';
import {
  getGoogleScriptUrl,
  setGoogleScriptUrl,
  testGoogleSheetsConnection,
  fetchRoomsFromSheet,
  fetchBookingsFromSheet,
  updateBookingStatusInSheet,
  deleteBookingFromSheet,
  saveRoomToSheet,
  updateRoomInSheet,
  deleteRoomFromSheet,
  setCachedRooms,
  GOOGLE_APPS_SCRIPT_CODE,
  isBookingInPast,
  parseTimeToMinutes,
  parseBookingDateToTimestamp,
  isBookingOnDateISO,
  extractBookingDateParts,
  formatCreatedAtThai
} from '../services/googleSheetsApi';

export interface AdminPageProps {
  rooms: Room[];
  onUpdateRooms: (rooms: Room[]) => void;
  bookings: Booking[];
  onUpdateBookings: (bookings: Booking[]) => void;
  onBackToRooms: () => void;
  onNavigateTab: (tab: NavItemKey) => void;
  isAdminAuthenticated?: boolean;
  adminRole?: AdminRole;
  onLogin?: (role: AdminRole) => void;
  onLogout?: () => void;
}

type AdminSubTab = 'overview' | 'approvals' | 'bookings' | 'rooms' | 'backend';

export const AdminPage: React.FC<AdminPageProps> = ({
  rooms,
  onUpdateRooms,
  bookings,
  onUpdateBookings,
  onBackToRooms,
  onNavigateTab,
  isAdminAuthenticated = false,
  adminRole = 'manager',
  onLogin,
  onLogout,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<AdminSubTab>('overview');

  // Role state (developer หรือ manager)
  const [currentRole, setCurrentRole] = useState<AdminRole>(() => {
    if (adminRole) return adminRole;
    try {
      const saved = sessionStorage.getItem('roomreserve_admin_role');
      if (saved === 'developer' || saved === 'manager') return saved;
    } catch {
      // ignore
    }
    return 'manager';
  });

  useEffect(() => {
    if (adminRole) {
      setCurrentRole(adminRole);
    }
  }, [adminRole]);

  // หากเป็น Manager แต่หลุดเข้าไปแท็บ Backend ให้ดีดกลับมาที่ Overview ทันที
  useEffect(() => {
    if (currentRole === 'manager' && activeSubTab === 'backend') {
      setActiveSubTab('overview');
    }
  }, [currentRole, activeSubTab]);

  // Fallback in-page authentication state
  const [pagePassword, setPagePassword] = useState('');
  const [showPagePassword, setShowPagePassword] = useState(false);
  const [pageAuthError, setPageAuthError] = useState(false);

  const handlePageAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pagePassword.trim();
    const devPasswords = ['dev1234', 'dev', 'developer', 'superadmin'];
    const managerPasswords = ['admin1234', 'admin', '1234', 'manager'];

    let determinedRole: AdminRole | null = null;
    if (devPasswords.includes(trimmed)) {
      determinedRole = 'developer';
    } else if (managerPasswords.includes(trimmed)) {
      determinedRole = 'manager';
    }

    if (determinedRole) {
      const selectedRole = determinedRole;
      setPageAuthError(false);
      setCurrentRole(selectedRole);
      try {
        sessionStorage.setItem('roomreserve_admin_auth', 'true');
        sessionStorage.setItem('roomreserve_admin_role', selectedRole);
      } catch {
        // ignore
      }
      if (onLogin) onLogin(selectedRole);
    } else {
      setPageAuthError(true);
    }
  };

  // Bookings filter & search & date sort
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'upcoming' | 'past' | 'confirmed' | 'cancelled'>('all');
  const [dateSortOrder, setDateSortOrder] = useState<'date_desc' | 'date_asc'>('date_desc');

  // Dropdown Filter วัน / เดือน / ปี
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterMonth, setFilterMonth] = useState<string>('all');
  const [filterDay, setFilterDay] = useState<string>('all');

  // ตัวกรองสถานที่ (Location Filter สำหรับรายการจอง)
  const [locationFilter, setLocationFilter] = useState<string>('all');

  const THAI_MONTHS = [
    { value: '1', label: 'มกราคม' },
    { value: '2', label: 'กุมภาพันธ์' },
    { value: '3', label: 'มีนาคม' },
    { value: '4', label: 'เมษายน' },
    { value: '5', label: 'พฤษภาคม' },
    { value: '6', label: 'มิถุนายน' },
    { value: '7', label: 'กรกฎาคม' },
    { value: '8', label: 'สิงหาคม' },
    { value: '9', label: 'กันยายน' },
    { value: '10', label: 'ตุลาคม' },
    { value: '11', label: 'พฤศจิกายน' },
    { value: '12', label: 'ธันวาคม' },
  ];

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    years.add(new Date().getFullYear());
    bookings.forEach((b) => {
      const parts = extractBookingDateParts(b.date);
      if (parts?.year) years.add(parts.year);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [bookings]);

  const daysInMonth = useMemo(() => {
    if (filterMonth !== 'all' && filterYear !== 'all') {
      const y = parseInt(filterYear, 10);
      const m = parseInt(filterMonth, 10);
      return new Date(y, m, 0).getDate();
    }
    if (filterMonth !== 'all') {
      const m = parseInt(filterMonth, 10);
      return new Date(2024, m, 0).getDate();
    }
    return 31;
  }, [filterMonth, filterYear]);

  // รายการสถานที่ทั้งหมดที่ไม่ซ้ำกัน (สำหรับตัวกรองรายการจอง)
  const availableLocations = useMemo(() => {
    const locSet = new Set<string>();
    rooms.forEach((r) => {
      const loc = (r.location || '').trim();
      if (loc && loc !== '-' && loc.toLowerCase() !== 'undefined' && loc.toLowerCase() !== 'null') {
        locSet.add(loc);
      }
    });
    bookings.forEach((b) => {
      const roomObj = rooms.find(
        (r) => r.id === b.roomId || (b.roomName && r.name.trim().toLowerCase() === b.roomName.trim().toLowerCase())
      );
      const loc = (b.roomLocation || roomObj?.location || '').trim();
      if (loc && loc !== '-' && loc.toLowerCase() !== 'undefined' && loc.toLowerCase() !== 'null') {
        locSet.add(loc);
      }
    });
    return Array.from(locSet).sort((a, b) => a.localeCompare(b, 'th'));
  }, [rooms, bookings]);

  // สรุปจำนวนรายการจองในแต่ละสถานที่สำหรับแสดงในตัวเลือก
  const locationCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    bookings.forEach((b) => {
      const roomObj = rooms.find(
        (r) => r.id === b.roomId || (b.roomName && r.name.trim().toLowerCase() === b.roomName.trim().toLowerCase())
      );
      const loc = (b.roomLocation || roomObj?.location || '').trim();
      if (loc) {
        counts[loc] = (counts[loc] || 0) + 1;
      }
    });
    return counts;
  }, [rooms, bookings]);

  const isTodayFiltered = useMemo(() => {
    const now = new Date();
    return (
      filterYear === String(now.getFullYear()) &&
      filterMonth === String(now.getMonth() + 1) &&
      filterDay === String(now.getDate())
    );
  }, [filterYear, filterMonth, filterDay]);

  const isTomorrowFiltered = useMemo(() => {
    const tm = new Date();
    tm.setDate(tm.getDate() + 1);
    return (
      filterYear === String(tm.getFullYear()) &&
      filterMonth === String(tm.getMonth() + 1) &&
      filterDay === String(tm.getDate())
    );
  }, [filterYear, filterMonth, filterDay]);

  const isDateFilterActive = filterYear !== 'all' || filterMonth !== 'all' || filterDay !== 'all';

  const handleSetFilterToday = () => {
    const now = new Date();
    setFilterYear(String(now.getFullYear()));
    setFilterMonth(String(now.getMonth() + 1));
    setFilterDay(String(now.getDate()));
  };

  const handleSetFilterTomorrow = () => {
    const tm = new Date();
    tm.setDate(tm.getDate() + 1);
    setFilterYear(String(tm.getFullYear()));
    setFilterMonth(String(tm.getMonth() + 1));
    setFilterDay(String(tm.getDate()));
  };

  const handleClearDateFilter = () => {
    setFilterYear('all');
    setFilterMonth('all');
    setFilterDay('all');
  };

  const getBookingSortValue = (b: Booking): number => {
    const dateMs = parseBookingDateToTimestamp(b.date);
    const timeMins = parseTimeToMinutes(b.startTime);
    return dateMs + timeMins * 60 * 1000;
  };

  // ดึงรูปห้องของการจอง โดยค้นหาจากทั้ง roomId และ roomName พร้อม fallback
  const getBookingRoomImage = (b: Booking): string => {
    if (b.roomImage && b.roomImage.trim()) return b.roomImage.trim();
    const matched = rooms.find((r) => r.id === b.roomId || (r.name && b.roomName && r.name.trim().toLowerCase() === b.roomName.trim().toLowerCase()));
    if (matched?.image && matched.image.trim()) return matched.image.trim();
    return '';
  };

  // จัดการชื่อหัวข้อการประชุม ไม่ให้แสดงข้อความว่างเปล่า คำว่า "หัวข้อการประชุม" หรือ "Reservation"
  const getBookingDisplayTitle = (b: Booking): string => {
    const raw = (b.meetingTitle || '').replace(/\s*Reservation\b/gi, '').trim();
    const genericTitles = [
      'หัวข้อการประชุม',
      'ชื่อหัวข้อการประชุม',
      'การจองห้องประชุม',
      'การจองห้อง',
      'reservation',
      'meeting title',
      'general meeting'
    ];
    if (!raw || genericTitles.includes(raw.toLowerCase())) {
      return b.roomName || 'ห้องประชุม';
    }
    return raw;
  };

  // Google Sheets Backend State
  const [scriptUrl, setScriptUrl] = useState<string>(() => getGoogleScriptUrl());
  const [urlSaved, setUrlSaved] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'testing' | 'online' | 'offline'>('idle');
  const [connectionLatency, setConnectionLatency] = useState<number | null>(null);
  const [apiEndpoint, setApiEndpoint] = useState<string>('ping');
  const [apiResponse, setApiResponse] = useState<string>('');
  const [apiStatusCode, setApiStatusCode] = useState<number | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptPreview, setShowScriptPreview] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // New room modal
  const [showAddRoomModal, setShowAddRoomModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomLocation, setNewRoomLocation] = useState('');
  const [newRoomAmenities, setNewRoomAmenities] = useState('4K Display, Polycom Video, Whiteboard');
  const [newRoomImage, setNewRoomImage] = useState('');

  // Edit room modal states
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [editRoomName, setEditRoomName] = useState('');
  const [editRoomLocation, setEditRoomLocation] = useState('');
  const [editRoomImage, setEditRoomImage] = useState('');
  const [isSavingRoomEdit, setIsSavingRoomEdit] = useState(false);
  const [roomSaveNotice, setRoomSaveNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  // Auto-check Google Sheets connection when Admin page loads
  useEffect(() => {
    handleTestConnection();
  }, []);

  // Google Sheets connection test
  const handleTestConnection = async (urlToTest?: string) => {
    const targetUrl = (urlToTest ?? scriptUrl).trim();
    setConnectionStatus('testing');
    setApiEndpoint('ping');

    if (!targetUrl) {
      setConnectionStatus('offline');
      setApiStatusCode(null);
      setConnectionLatency(null);
      setApiResponse(
        '⚠️ ยังไม่ได้ระบุ Google Apps Script Web App URL\n\n' +
        'ระบบกำลังทำงานในโหมดจำลอง (Local Fallback)\n' +
        'วิธีเชื่อมต่อกับ Google Sheets จริง:\n' +
        '1. สร้าง Google Sheet และไปที่เมนู Extensions > Apps Script\n' +
        '2. วางโค้ด Code.gs (กดปุ่มคัดลอกด้านล่างได้ทันที)\n' +
        '3. กด Deploy > New deployment > Web app > Anyone\n' +
        '4. นำ Web App URL มาใส่ในช่องด้านบน แล้วกด "บันทึกและเชื่อมต่อ"'
      );
      return;
    }

    setApiResponse('กำลังทดสอบเชื่อมต่อไปยัง ' + targetUrl + ' ...');
    const res = await testGoogleSheetsConnection(targetUrl);
    setApiStatusCode(res.statusCode ?? (res.ok ? 200 : null));
    setConnectionLatency(res.latencyMs ?? null);

    if (res.ok) {
      setConnectionStatus('online');
      setApiResponse(JSON.stringify(res.data || { status: 'online', message: res.message }, null, 2));
    } else {
      setConnectionStatus('offline');
      setApiResponse(
        `❌ ไม่สามารถเชื่อมต่อกับ Google Sheets Web App ได้\n\n` +
        `สาเหตุ: ${res.message}\n\n` +
        `วิธีแก้ไข:\n` +
        `1. ตรวจสอบว่าในหน้า Deploy ได้ตั้งค่า "Who has access (ใครมีสิทธิ์เข้าถึง)" เป็น "Anyone (ทุกคน)" หรือไม่\n` +
        `2. ตรวจสอบว่า Web App URL ลงท้ายด้วย /exec\n` +
        `3. กดเข้าไปอ่านคู่มืออย่างละเอียดใน google-apps-script/GOOGLE_SHEET_SETUP.md`
      );
    }
  };

  // บันทึก URL และซิงค์ข้อมูล
  const handleSaveUrl = async () => {
    setGoogleScriptUrl(scriptUrl);
    setUrlSaved(true);
    setTimeout(() => setUrlSaved(false), 3000);

    await handleTestConnection(scriptUrl);

    // ซิงค์ข้อมูลใหม่จาก Google Sheets
    if (scriptUrl.trim()) {
      setIsSyncing(true);
      try {
        const [syncedRooms, syncedBookings] = await Promise.all([
          fetchRoomsFromSheet(),
          fetchBookingsFromSheet()
        ]);
        if (Array.isArray(syncedRooms)) {
          onUpdateRooms(syncedRooms);
        }
        if (Array.isArray(syncedBookings)) {
          onUpdateBookings(syncedBookings);
        }
      } catch (err) {
        console.warn('Sync failed:', err);
      } finally {
        setIsSyncing(false);
      }
    }
  };

  // ทดสอบ Endpoint ต่างๆ ของ Google Sheets Web App
  const handleTestEndpoint = async (action: 'ping' | 'getRooms' | 'getBookings' | 'testEmail') => {
    setApiEndpoint(action);
    const targetUrl = scriptUrl.trim();
    if (!targetUrl) {
      setApiResponse('⚠️ กรุณาระบุ Google Sheets Web App URL ก่อนทดสอบ');
      return;
    }

    setApiResponse(`กำลังส่งคำขอ action=${action} ไปยัง Google Sheets...`);
    try {
      const sep = targetUrl.includes('?') ? '&' : '?';
      const testUrl = `${targetUrl}${sep}action=${action}&_t=${Date.now()}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(testUrl, { signal: controller.signal });
      clearTimeout(timer);

      setApiStatusCode(res.status);
      const json = await res.json();
      setApiResponse(JSON.stringify(json, null, 2));
    } catch (err: any) {
      setApiStatusCode(null);
      setApiResponse(`❌ ข้อผิดพลาด: ${err?.message || 'ส่งคำขอไม่สำเร็จ'}`);
    }
  };

  // คัดลอกโค้ด Apps Script
  const handleCopyScriptCode = () => {
    try {
      navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // fallback
    }
  };

  // Status counters
  const totalBookings = bookings.length;
  const pendingBookings = bookings.filter((b) => b.status === 'pending');
  const confirmedBookings = bookings.filter((b) => b.status === 'confirmed');
  const cancelledBookings = bookings.filter((b) => b.status === 'cancelled');
  const pastBookings = bookings.filter((b) => b.status === 'confirmed' && isBookingInPast(b.date));
  const upcomingBookings = bookings.filter((b) => b.status === 'confirmed' && !isBookingInPast(b.date));

  // Booking action handlers (อนุมัติ / ปฏิเสธ / ยกเลิก ซิงค์ลง Google Sheets ทันที)
  const handleApproveBooking = async (bookingId: string) => {
    onUpdateBookings(
      bookings.map((b) => (b.id === bookingId ? { ...b, status: 'confirmed' } : b))
    );
    await updateBookingStatusInSheet(bookingId, 'confirmed');
  };

  const handleRejectBooking = async (bookingId: string) => {
    if (window.confirm('คุณต้องการปฏิเสธรายการจองนี้หรือไม่?')) {
      onUpdateBookings(
        bookings.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b))
      );
      await updateBookingStatusInSheet(bookingId, 'cancelled');
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (window.confirm('คุณต้องการยกเลิกรายการจองนี้หรือไม่?')) {
      onUpdateBookings(
        bookings.map((b) => (b.id === bookingId ? { ...b, status: 'cancelled' } : b))
      );
      await updateBookingStatusInSheet(bookingId, 'cancelled');
    }
  };

  const handleRestoreBooking = async (bookingId: string) => {
    onUpdateBookings(
      bookings.map((b) => (b.id === bookingId ? { ...b, status: 'confirmed' } : b))
    );
    await updateBookingStatusInSheet(bookingId, 'confirmed');
  };

  const handleDeleteBooking = async (bookingId: string) => {
    if (window.confirm('คุณต้องการลบรายการจองนี้ออกจากระบบอย่างถาวรหรือไม่?')) {
      onUpdateBookings(bookings.filter((b) => b.id !== bookingId));
      await deleteBookingFromSheet(bookingId);
    }
  };

  // Toggle room maintenance status
  const handleToggleRoomMaintenance = async (roomId: string) => {
    let targetUpdatedRoom: Room | null = null;
    const nextRooms = rooms.map((r) => {
      if (r.id === roomId) {
        const nextStatus: Room['status'] = r.status === 'maintenance' ? 'available' : 'maintenance';
        targetUpdatedRoom = { ...r, status: nextStatus };
        return targetUpdatedRoom;
      }
      return r;
    });
    onUpdateRooms(nextRooms);
    setCachedRooms(nextRooms);

    if (targetUpdatedRoom) {
      await updateRoomInSheet(targetUpdatedRoom);
    }
  };

  // Add new room (บันทึกลง Google Sheets ทันที)
  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;

    const newRoom: Room = {
      id: `room-${Date.now()}`,
      name: newRoomName.trim(),
      location: newRoomLocation.trim() || 'Floor 1, Main Wing',
      status: 'available',
      amenities: newRoomAmenities.split(',').map((s) => s.trim()).filter(Boolean),
      image: newRoomImage.trim() || '',
      description: 'ห้องประชุมที่ถูกเพิ่มใหม่โดยผู้ดูแลระบบ พร้อมใช้งาน',
    };

    const nextRooms = [...rooms, newRoom];
    onUpdateRooms(nextRooms);
    setCachedRooms(nextRooms);
    setNewRoomName('');
    setNewRoomLocation('');
    setNewRoomImage('');
    setShowAddRoomModal(false);

    await saveRoomToSheet(newRoom);
  };

  // เปิด Modal แก้ไขรายละเอียดห้องประชุม (ชื่อ, สถานที่, URL รูปภาพ)
  const handleOpenEditRoom = (room: Room) => {
    setEditingRoom(room);
    setEditRoomName(room.name || '');
    setEditRoomLocation(room.location || '');
    setEditRoomImage(room.image || '');
  };

  // บันทึกการแก้ไขชื่อ, สถานที่ และรูปภาพของห้องประชุม
  const handleSaveEditRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom || !editRoomName.trim()) return;

    setIsSavingRoomEdit(true);
    const updatedRoom: Room = {
      ...editingRoom,
      name: editRoomName.trim(),
      location: editRoomLocation.trim(),
      image: editRoomImage.trim(),
    };

    const nextRooms = rooms.map((r) => (r.id === updatedRoom.id ? updatedRoom : r));
    onUpdateRooms(nextRooms);
    setCachedRooms(nextRooms);

    const result = await updateRoomInSheet(updatedRoom);
    setIsSavingRoomEdit(false);
    setEditingRoom(null);

    if (result.success) {
      setRoomSaveNotice({
        type: 'success',
        text: `บันทึกการแก้ไข "${updatedRoom.name}" เรียบร้อยแล้ว`,
      });
    } else {
      setRoomSaveNotice({
        type: 'warning',
        text: `บันทึก "${updatedRoom.name}" บนหน้าเว็บแล้ว แต่ Google Sheets ยังไม่อัปเดต (${result.error}) — หากต้องการให้บันทึกถาวรในชีต กรุณาอัปเดตโค้ด Apps Script เวอร์ชันล่าสุดในแท็บตั้งค่าระบบ`,
      });
    }
  };

  // ลบสถานที่ / ห้องประชุมออกจากระบบ
  const handleDeleteRoom = async (room: Room) => {
    if (!window.confirm(`คุณต้องการลบสถานที่ "${room.name}" ออกจากระบบอย่างถาวรหรือไม่?`)) {
      return;
    }

    const nextRooms = rooms.filter((r) => r.id !== room.id);
    onUpdateRooms(nextRooms);
    setCachedRooms(nextRooms);

    const result = await deleteRoomFromSheet(room.id);
    if (result.success) {
      setRoomSaveNotice({
        type: 'success',
        text: `ลบสถานที่ "${room.name}" ออกจากระบบเรียบร้อยแล้ว`,
      });
    } else {
      setRoomSaveNotice({
        type: 'warning',
        text: `ลบ "${room.name}" บนหน้าเว็บแล้ว แต่ Google Sheets ยังไม่ถูกลบ (${result.error}) — หากต้องการให้ลบถาวรในชีต กรุณาอัปเดตโค้ด Apps Script เวอร์ชันล่าสุดในแท็บตั้งค่าระบบ`,
      });
    }
  };

  // Filtered & Sorted Bookings
  const filteredBookings = bookings
    .filter((booking) => {
      const cleanMeetingTitle = getBookingDisplayTitle(booking);
      const matchesSearch =
        cleanMeetingTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        booking.organizer.toLowerCase().includes(searchQuery.toLowerCase()) ||
        booking.roomName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        booking.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (booking.roomLocation || '').toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      const isPast = isBookingInPast(booking.date);
      let matchesStatus = true;
      if (statusFilter === 'all') {
        matchesStatus = true;
      } else if (statusFilter === 'pending') {
        matchesStatus = booking.status === 'pending';
      } else if (statusFilter === 'confirmed') {
        matchesStatus = booking.status === 'confirmed';
      } else if (statusFilter === 'upcoming') {
        matchesStatus = booking.status === 'confirmed' && !isPast;
      } else if (statusFilter === 'past') {
        matchesStatus = booking.status === 'confirmed' && isPast;
      } else if (statusFilter === 'cancelled') {
        matchesStatus = booking.status === 'cancelled';
      }

      if (!matchesStatus) return false;

      // กรองตามสถานที่ (Location Filter)
      if (locationFilter !== 'all') {
        const roomObj = rooms.find(
          (r) => r.id === booking.roomId || (booking.roomName && r.name.trim().toLowerCase() === booking.roomName.trim().toLowerCase())
        );
        const bookingLoc = (booking.roomLocation || roomObj?.location || '').trim().toLowerCase();
        if (bookingLoc !== locationFilter.trim().toLowerCase()) {
          return false;
        }
      }

      // กรองตาม dropdown วัน / เดือน / ปี (ถ้ามีการเลือก)
      if (filterYear !== 'all' || filterMonth !== 'all' || filterDay !== 'all') {
        const parts = extractBookingDateParts(booking.date);
        if (!parts) return false;

        if (filterYear !== 'all' && parts.year !== parseInt(filterYear, 10)) {
          return false;
        }
        if (filterMonth !== 'all' && parts.month !== parseInt(filterMonth, 10)) {
          return false;
        }
        if (filterDay !== 'all' && parts.day !== parseInt(filterDay, 10)) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      const valA = getBookingSortValue(a);
      const valB = getBookingSortValue(b);
      return dateSortOrder === 'date_desc' ? valB - valA : valA - valB;
    });

  // สกัดคีย์วันที่มาตรฐาน (YYYY-MM-DD) สำหรับจัดกลุ่มการ์ด
  const getBookingDateKey = (b: Booking): string => {
    const parts = extractBookingDateParts(b.date);
    if (parts) {
      const y = parts.year;
      const m = String(parts.month).padStart(2, '0');
      const d = String(parts.day).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return b.date || 'unknown';
  };

  // จัดรูปแบบวัน เดือน ปี ภาษาไทยและสากลสำหรับ Banner
  const formatBannerDate = (dateKey: string) => {
    const parts = dateKey.split('-').map(Number);
    let dateObj: Date | null = null;
    if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
      dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
    } else {
      dateObj = new Date(dateKey);
    }

    if (!dateObj || isNaN(dateObj.getTime())) {
      return {
        thaiDate: dateKey,
        engDate: '',
        isToday: false,
        isTomorrow: false,
        isYesterday: false,
        isPast: false,
        diffDays: 0,
      };
    }

    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const targetMidnight = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()).getTime();
    const diffDays = Math.round((targetMidnight - todayMidnight) / (24 * 60 * 60 * 1000));

    const thaiDayNames = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
    const thaiMonthNames = [
      'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
      'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
    ];

    const dayName = thaiDayNames[dateObj.getDay()];
    const dayNum = dateObj.getDate();
    const monthName = thaiMonthNames[dateObj.getMonth()];
    const thaiYear = dateObj.getFullYear() + 543;

    const thaiDate = `${dayName}ที่ ${dayNum} ${monthName} พ.ศ. ${thaiYear}`;
    const engDate = dateObj.toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    return {
      thaiDate,
      engDate,
      isToday: diffDays === 0,
      isTomorrow: diffDays === 1,
      isYesterday: diffDays === -1,
      isPast: diffDays < 0,
      diffDays,
    };
  };

  // จัดกลุ่มรายการจองตาม วัน เดือน ปี สำหรับการแสดงผลพร้อม Banner
  const groupedBookings = useMemo(() => {
    const groups: { dateKey: string; bookings: Booking[] }[] = [];
    const map = new Map<string, Booking[]>();

    filteredBookings.forEach((b) => {
      const key = getBookingDateKey(b);
      if (!map.has(key)) {
        map.set(key, []);
        groups.push({ dateKey: key, bookings: map.get(key)! });
      }
      map.get(key)!.push(b);
    });

    return groups;
  }, [filteredBookings]);

  // If user navigated to AdminPage but is not authenticated, show secure login prompt
  if (!isAdminAuthenticated) {
    return (
      <div className="flex-1 max-w-md w-full mx-auto px-4 py-16 flex flex-col justify-center animate-in fade-in duration-200">
        <div className="bg-white rounded-3xl p-8 border border-gray-200 shadow-xl space-y-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-orange-600 to-amber-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-orange-500/25">
            <Lock className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-xl font-extrabold text-gray-900 tracking-tight">
              ระบบต้องการการยืนยันตัวตน
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              กรุณากรอกรหัสผ่านผู้ดูแลระบบเพื่อเข้าถึง Admin Console
            </p>
          </div>

          <form onSubmit={handlePageAuthSubmit} className="space-y-4 text-left">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                รหัสผ่านผู้ดูแลระบบ (Admin Password)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPagePassword ? 'text' : 'password'}
                  autoFocus
                  required
                  value={pagePassword}
                  onChange={(e) => {
                    setPagePassword(e.target.value);
                    if (pageAuthError) setPageAuthError(false);
                  }}
                  placeholder="กรอกรหัสผ่าน..."
                  className={`w-full pl-10 pr-10 py-2.5 text-xs rounded-xl border transition-all focus:outline-none focus:ring-2 ${pageAuthError
                    ? 'border-rose-400 focus:ring-rose-500 bg-rose-50/30'
                    : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500 bg-gray-50 focus:bg-white'
                    }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPagePassword(!showPagePassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 cursor-pointer"
                  tabIndex={-1}
                >
                  {showPagePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {pageAuthError && (
                <div className="flex items-center gap-1.5 mt-2 text-rose-600 text-xs font-medium">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง</span>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onBackToRooms}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 font-semibold text-xs transition-colors cursor-pointer"
              >
                กลับหน้าหลัก
              </button>
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm shadow-orange-600/25 active:scale-95 transition-all cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>ยืนยันรหัสผ่าน</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-200">

      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-gray-200 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {currentRole === 'developer' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold border border-blue-200 shadow-2xs">
                <Code2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Developer Console (สิทธิ์นักพัฒนาเต็มรูปแบบ)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 shadow-2xs">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Facility Admin (ผู้จัดการการจองสถานที่)</span>
              </span>
            )}
            <span className="text-xs text-gray-400 font-mono">v1.2.0</span>
          </div>

          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2.5">
            <span>
              {currentRole === 'developer'
                ? 'แผงควบคุมระบบนักพัฒนา (Developer Console)'
                : 'แผงจัดการการจองและห้องประชุม (Booking Management)'}
            </span>
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {currentRole === 'developer'
              ? 'จัดการระบบภาพรวม รายการจอง ห้องประชุม และเชื่อมต่อ Google Sheets API / Apps Script'
              : 'ศูนย์กลางการตรวจสอบรายการจอง สถิติ และเปิด-ปิดปรับปรุงห้องประชุมสำหรับเจ้าหน้าที่'}
          </p>
        </div>

      </div>

      {/* Admin Sub Navigation Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('overview')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeSubTab === 'overview'
            ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/30'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>ภาพรวม & สถิติ (Overview)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('approvals')}
          className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeSubTab === 'approvals'
            ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/30'
            : pendingBookings.length > 0
            ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`}
        >
          <Clock3 className="w-4 h-4" />
          <span>รอการอนุมัติ (Approvals)</span>
          {pendingBookings.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white animate-pulse">
              {pendingBookings.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('bookings')}
          className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeSubTab === 'bookings'
            ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/30'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`}
        >
          <BookmarkCheck className="w-4 h-4" />
          <span>จัดการรายการจอง (Bookings)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('rooms')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeSubTab === 'rooms'
            ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/30'
            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`}
        >
          <Building2 className="w-4 h-4" />
          <span>จัดการห้องประชุม (Rooms)</span>
          <span className="text-[10px] opacity-80">({rooms.length})</span>
        </button>

        {currentRole === 'developer' && (
          <button
            type="button"
            onClick={() => setActiveSubTab('backend')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeSubTab === 'backend'
              ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>ระบบ Google Sheets (Backend)</span>
            <span
              className={`w-2 h-2 rounded-full ${connectionStatus === 'online'
                ? 'bg-emerald-500'
                : connectionStatus === 'testing'
                  ? 'bg-blue-400 animate-ping'
                  : 'bg-amber-400'
                }`}
            />
          </button>
        )}
      </div>

      {/* ======================================================== */}
      {/* SUB-TAB 1: ภาพรวม & สถิติ (OVERVIEW)                     */}
      {/* ======================================================== */}
      {activeSubTab === 'overview' && (
        <div className="mt-8 space-y-8 animate-in fade-in duration-200">

          {/* Key Stat Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
            {/* Rooms Stat */}
            <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  ห้องประชุมทั้งหมด
                </span>
                <div className="text-3xl font-extrabold text-gray-900 mt-1">
                  {rooms.length} <span className="text-sm font-normal text-gray-500">ห้อง</span>
                </div>
                <div className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>พร้อมใช้งาน {rooms.filter((r) => r.status === 'available').length} ห้อง</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-100">
                <Building2 className="w-6 h-6" />
              </div>
            </div>

            {/* Pending Approvals Stat (Highlight for Approver) */}
            <div
              className={`p-5 rounded-2xl border shadow-xs flex items-center justify-between ${
                pendingBookings.length > 0
                  ? 'bg-amber-50/50 border-amber-300 ring-2 ring-amber-400/30'
                  : 'bg-white border-gray-200'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                    รอการอนุมัติ (Pending)
                  </span>
                  {pendingBookings.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  )}
                </div>
                <div className="text-3xl font-extrabold text-amber-600 mt-1">
                  {pendingBookings.length} <span className="text-sm font-normal text-gray-500">รายการ</span>
                </div>
                <div className="text-[11px] text-amber-700 font-medium mt-1 flex items-center gap-1">
                  <Clock3 className="w-3 h-3" />
                  <span>{pendingBookings.length > 0 ? 'ต้องอนุมัติก่อนใช้งาน' : 'ไม่มีรายการค้างอนุมัติ'}</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center border border-amber-200">
                <Clock3 className="w-6 h-6" />
              </div>
            </div>

            {/* Total Bookings Stat */}
            <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  การจองทั้งหมด
                </span>
                <div className="text-3xl font-extrabold text-gray-900 mt-1">
                  {totalBookings} <span className="text-sm font-normal text-gray-500">รายการ</span>
                </div>
                <div className="text-[11px] text-gray-500 font-medium mt-1">
                  อนุมัติแล้ว {confirmedBookings.length} • ยกเลิก {cancelledBookings.length}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                <BookmarkCheck className="w-6 h-6" />
              </div>
            </div>

            {/* Upcoming Bookings Stat */}
            <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                  กำลังจะมาถึง (Upcoming)
                </span>
                <div className="text-3xl font-extrabold text-emerald-600 mt-1">
                  {upcomingBookings.length} <span className="text-sm font-normal text-gray-500">รายการ</span>
                </div>
                <div className="text-[11px] text-emerald-600 font-medium mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>พร้อมใช้งานตามเวลาที่จอง</span>
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            {/* Stat Card 4: Google Sheets (เฉพาะ Developer) หรือ สถานะการซ่อมบำรุง (สำหรับ Admin ทั่วไป) */}
            {currentRole === 'developer' ? (
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    Google Sheets Backend
                  </span>
                  <div className="text-2xl font-extrabold text-gray-900 mt-1 flex items-center gap-2">
                    {connectionStatus === 'online' ? (
                      <span className="text-emerald-600 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        Connected
                      </span>
                    ) : connectionStatus === 'testing' ? (
                      <span className="text-blue-600 text-lg">กำลังตรวจ...</span>
                    ) : (
                      <span className="text-amber-600 flex items-center gap-1.5 text-lg">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        {scriptUrl ? 'Offline' : 'Fallback'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-400 font-mono mt-1">
                    {connectionStatus === 'online'
                      ? (connectionLatency ? `Latency: ${connectionLatency}ms` : 'Ready')
                      : (scriptUrl ? 'ไม่สามารถติดต่อได้' : 'ข้อมูลจำลองในเครื่อง')}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
              </div>
            ) : (
              <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    สถานะการซ่อมบำรุง
                  </span>
                  <div className="text-3xl font-extrabold text-amber-600 mt-1">
                    {rooms.filter((r) => r.status === 'maintenance').length} <span className="text-sm font-normal text-gray-500">ห้อง</span>
                  </div>
                  <div className="text-[11px] text-gray-500 font-medium mt-1">
                    {rooms.filter((r) => r.status === 'maintenance').length > 0
                      ? 'มีห้องที่ปิดปรับปรุงอยู่'
                      : 'ทุกห้องพร้อมให้บริการปกติ'}
                  </div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                  <Wrench className="w-6 h-6" />
                </div>
              </div>
            )}
          </div>

          {/* Recent Bookings Table Preview */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-gray-900 text-base">รายการจองล่าสุด (Recent Bookings)</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSubTab('bookings')}
                className="text-xs font-bold text-orange-600 hover:text-orange-700 hover:underline cursor-pointer"
              >
                ดูทั้งหมด ({bookings.length}) →
              </button>
            </div>

            <div className="divide-y divide-gray-100">
              {bookings.slice(0, 4).map((booking) => {
                const isPast = isBookingInPast(booking.date);
                return (
                  <div key={booking.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {/* Room Image with Graceful Icon Fallback */}
                      <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0 overflow-hidden relative">
                        {getBookingRoomImage(booking) ? (
                          <img
                            src={getBookingRoomImage(booking)}
                            alt={booking.roomName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : null}
                        <Building2 className="w-6 h-6 text-orange-400 absolute" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm">
                            {getBookingDisplayTitle(booking)}
                          </span>
                          {booking.status === 'cancelled' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                              <XCircle className="w-3 h-3 text-rose-600" />
                              ยกเลิกแล้ว
                            </span>
                          ) : booking.status === 'pending' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                              <Clock3 className="w-3 h-3 text-amber-700" />
                              รอการอนุมัติ
                            </span>
                          ) : isPast ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                              <CheckCheck className="w-3 h-3 text-slate-500" />
                              เสร็จสิ้นแล้ว
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              อนุมัติแล้ว
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {booking.roomName} • {booking.date} ({booking.startTime} - {booking.endTime}) • <span className="text-amber-800 font-medium">กดจองเมื่อ: {formatCreatedAtThai(booking.createdAt, booking.date, booking.startTime)}</span>
                        </p>
                      </div>
                    </div>

                    
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB: ตรวจสอบและอนุมัติการจอง (APPROVALS)             */}
      {/* ======================================================== */}
      {activeSubTab === 'approvals' && (
        <div className="mt-8 space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-200 gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
                  <Clock3 className="w-5 h-5" />
                </span>
                <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">
                  คำขอจองห้องประชุมที่รอการอนุมัติ ({pendingBookings.length})
                </h3>
              </div>
              <p className="text-xs text-gray-500 mt-1 ml-9">
                ตรวจสอบรายละเอียดของผู้ขอจองห้องประชุม แล้วกด <strong>"อนุมัติ"</strong> เพื่อยืนยัน หรือ <strong>"ปฏิเสธ"</strong> เพื่อยกเลิกคำขอ
              </p>
            </div>

            {pendingBookings.length > 0 && (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                <span>มี {pendingBookings.length} คำขอที่ต้องดำเนินการ</span>
              </div>
            )}
          </div>

          {/* Pending Bookings List */}
          {pendingBookings.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center shadow-xs">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border border-emerald-100 shadow-2xs">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="font-extrabold text-gray-900 text-lg">ไม่มีรายการค้างรออนุมัติ</h4>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                คำขอจองห้องประชุมทั้งหมดได้รับการตรวจสอบและอนุมัติเรียบร้อยแล้ว เมื่อมีผู้ใช้งานส่งคำขอจองใหม่เข้ามา รายการจะมาปรากฏที่หน้านี้โดยอัตโนมัติ
              </p>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('bookings')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-bold transition-all border border-orange-200 cursor-pointer"
                >
                  <BookmarkCheck className="w-4 h-4" />
                  <span>ดูรายการจองทั้งหมด ({bookings.length})</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingBookings.map((booking) => {
                const roomObj = rooms.find((r) => r.id === booking.roomId);
                const roomImage = getBookingRoomImage(booking);

                return (
                  <div
                    key={booking.id}
                    className="bg-white rounded-2xl border-2 border-amber-300 p-5 shadow-sm hover:shadow-md transition-all flex flex-col xl:flex-row xl:items-center justify-between gap-5 relative overflow-hidden"
                  >
                    {/* Top Accent Strip */}
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400" />

                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      {/* Room Image */}
                      <div className="w-20 h-20 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600 shrink-0 overflow-hidden relative shadow-2xs">
                        {roomImage ? (
                          <img
                            src={roomImage}
                            alt={booking.roomName}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : null}
                        <Building2 className="w-8 h-8 text-orange-400 absolute" />
                      </div>

                      <div className="space-y-2 flex-1 min-w-0">
                        {/* Title & Badge */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-gray-900 text-base">
                            {getBookingDisplayTitle(booking)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                            <Clock3 className="w-3.5 h-3.5 text-amber-700 animate-spin" />
                            รอการอนุมัติ (Pending Approval)
                          </span>
                          {booking.meetingPurpose && (
                            <span className="text-[11px] font-semibold text-orange-800 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                              {booking.meetingPurpose}
                            </span>
                          )}
                        </div>

                        {/* Booker & Room Info */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-gray-600 bg-gray-50/70 p-3.5 rounded-xl border border-gray-100">
                          <div>
                            <span className="text-gray-400 font-medium">ผู้ขอจอง:</span>{' '}
                            <strong className="text-gray-900">{booking.organizer}</strong>
                          </div>
                          <div>
                            <span className="text-gray-400 font-medium">ห้องประชุม:</span>{' '}
                            <strong className="text-gray-900">{booking.roomName}</strong>{' '}
                            <span className="text-gray-500">({booking.roomLocation || roomObj?.location || '-'})</span>
                          </div>
                          <div>
                            <span className="text-gray-400 font-medium">วันที่ใช้งาน:</span>{' '}
                            <strong className="text-orange-700 font-bold">{booking.date}</strong>
                          </div>
                          <div>
                            <span className="text-gray-400 font-medium">ช่วงเวลา:</span>{' '}
                            <strong className="text-gray-900 font-bold">{booking.startTime} – {booking.endTime}</strong>{' '}
                            <span className="text-gray-500">({booking.duration})</span>
                          </div>

                          {/* เวลาที่กดทำรายการจองเข้ามา */}
                          <div className="sm:col-span-2 pt-2 border-t border-gray-200/70 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-xs text-amber-900 font-semibold bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>กดจองสถานที่เมื่อ:</span>
                              <strong className="text-gray-900 font-bold">
                                {formatCreatedAtThai(booking.createdAt, booking.date, booking.startTime)}
                              </strong>
                            </div>
                            <span className="text-[11px] text-gray-400 font-mono">
                              รหัสอ้างอิง: #{booking.id}
                            </span>
                          </div>
                        </div>

                        {/* Add-ons & Notes */}
                        {((booking.addOns && booking.addOns.length > 0) || booking.notes) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                            {booking.addOns && booking.addOns.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-gray-400 text-[11px] font-medium">อุปกรณ์:</span>
                                {booking.addOns.map((item, idx) => (
                                  <span
                                    key={idx}
                                    className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 text-[11px] font-medium border border-orange-200/80"
                                  >
                                    {item}
                                  </span>
                                ))}
                              </div>
                            )}
                            {booking.notes && (
                              <span className="text-gray-500 text-[11px] italic">
                                หมายเหตุ: "{booking.notes}"
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Approve / Reject Actions */}
                    <div className="flex flex-col sm:flex-row xl:flex-col gap-2 shrink-0 self-stretch sm:self-end xl:self-center justify-center">
                      <button
                        type="button"
                        onClick={() => handleApproveBooking(booking.id)}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>อนุมัติการจอง (Approve)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRejectBooking(booking.id)}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 active:scale-95 transition-all cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        <span>ปฏิเสธคำขอ (Reject)</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 2: จัดการรายการจอง (BOOKINGS)                   */}
      {/* ======================================================== */}
      {activeSubTab === 'bookings' && (
        <div className="mt-8 space-y-6 animate-in fade-in duration-200">

          {/* Sub-tab Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-1 gap-3">
            <div>
              <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">
                จัดการรายการจองห้องประชุม ({bookings.length})
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                ตรวจสอบสถานะ ค้นหา กรองตามวันที่ และดูประวัติการใช้งานย้อนหลัง
              </p>
            </div>
          </div>

          {/* Controls Bar: Search, Status Filters, Date Filter & Date Sorting */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-2xs space-y-3.5">
            {/* Row 1: Search Input & Status Filter Pills */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Search Input */}
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาตามชื่องาน, ผู้จอง, ชื่อห้อง หรือรหัสอ้างอิง..."
                  className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-gray-50 focus:bg-white"
                />
              </div>

              {/* Status Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${statusFilter === 'all'
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                >
                  ทั้งหมด ({totalBookings})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('pending')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${statusFilter === 'pending'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                    }`}
                >
                  <Clock3 className="w-3.5 h-3.5" />
                  <span>รอการอนุมัติ ({pendingBookings.length})</span>
                  {pendingBookings.length > 0 && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('upcoming')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${statusFilter === 'upcoming'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                >
                  กำลังจะมาถึง ({upcomingBookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('past')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${statusFilter === 'past'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                >
                  เสร็จสิ้นแล้ว ({pastBookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('cancelled')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${statusFilter === 'cancelled'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                    }`}
                >
                  ยกเลิกแล้ว ({cancelledBookings.length})
                </button>
              </div>
            </div>

            {/* Row 2: Date & Location Filter Dropdowns + Date Sorting Bar */}
            <div className="pt-3 border-t border-gray-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs">

              {/* Left: Filter by Date (วัน / เดือน / ปี) and Location (สถานที่) */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                {/* กรองวันที่ */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <div className="flex items-center gap-1 text-gray-700 font-bold shrink-0">
                    <Calendar className="w-3.5 h-3.5 text-orange-600" />
                    <span>วันที่:</span>
                  </div>

                  {/* Dropdown 1: วัน (Day) */}
                  <div className="relative">
                    <select
                      value={filterDay}
                      onChange={(e) => setFilterDay(e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-orange-500 ${filterDay !== 'all'
                        ? 'bg-orange-50 border-orange-300 text-orange-900 font-bold'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-white'
                        }`}
                    >
                      <option value="all">ทุกวัน</option>
                      {Array.from({ length: daysInMonth }, (_, i) => String(i + 1)).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]">
                      ▼
                    </span>
                  </div>

                  {/* Dropdown 2: เดือน (Month) */}
                  <div className="relative">
                    <select
                      value={filterMonth}
                      onChange={(e) => setFilterMonth(e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-orange-500 ${filterMonth !== 'all'
                        ? 'bg-orange-50 border-orange-300 text-orange-900 font-bold'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-white'
                        }`}
                    >
                      <option value="all">ทุกเดือน</option>
                      {THAI_MONTHS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]">
                      ▼
                    </span>
                  </div>

                  {/* Dropdown 3: ปี (Year) */}
                  <div className="relative">
                    <select
                      value={filterYear}
                      onChange={(e) => setFilterYear(e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-orange-500 ${filterYear !== 'all'
                        ? 'bg-orange-50 border-orange-300 text-orange-900 font-bold'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-white'
                        }`}
                    >
                      <option value="all">ทุกปี</option>
                      {availableYears.map((y) => (
                        <option key={y} value={String(y)}>
                          {y + 543}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]">
                      ▼
                    </span>
                  </div>
                </div>

                {/* Divider */}
                <div className="hidden sm:block h-4 w-px bg-gray-200" />

                {/* กรองสถานที่ (Location Filter) */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="flex items-center gap-1 text-gray-700 font-bold shrink-0">
                    <MapPin className="w-3.5 h-3.5 text-orange-600" />
                    <span>สถานที่:</span>
                  </div>

                  <div className="relative">
                    <select
                      value={locationFilter}
                      onChange={(e) => setLocationFilter(e.target.value)}
                      className={`text-xs font-semibold px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer appearance-none pr-6 focus:outline-none focus:ring-2 focus:ring-orange-500 max-w-[170px] sm:max-w-[210px] truncate ${locationFilter !== 'all'
                        ? 'bg-orange-50 border-orange-300 text-orange-900 font-bold'
                        : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-white'
                        }`}
                    >
                      <option value="all">ทุกสถานที่ ({bookings.length})</option>
                      {availableLocations.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc} {locationCounts[loc] ? `(${locationCounts[loc]})` : '(0)'}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-[10px]">
                      ▼
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Sort by Date (เรียงวันที่) & Result Count */}
              <div className="flex flex-wrap items-center gap-3 justify-between xl:justify-end">
                <div className="flex items-center gap-2">
                  <span className="text-gray-600 font-semibold flex items-center gap-1">
                    <ArrowUpDown className="w-3.5 h-3.5 text-blue-600" />
                    <span>เรียงวันที่:</span>
                  </span>

                  <select
                    value={dateSortOrder}
                    onChange={(e) => setDateSortOrder(e.target.value as 'date_desc' | 'date_asc')}
                    className="bg-gray-50 border border-gray-200 text-gray-800 font-bold text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer hover:bg-white transition-colors"
                  >
                    <option value="date_desc">วันที่ล่าสุดก่อน (ใหม่สุด → เก่าสุด)</option>
                    <option value="date_asc">วันที่เก่าสุดก่อน (เก่าสุด → ล่าสุด)</option>
                  </select>
                </div>

                {/* Counter & Clear Button */}
                <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
                  <span className="text-xs text-gray-500 font-medium">
                    พบ <strong className="text-gray-900 font-bold">{filteredBookings.length}</strong> รายการ
                  </span>

                  {(searchQuery || statusFilter !== 'all' || isDateFilterActive || locationFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                        setLocationFilter('all');
                        handleClearDateFilter();
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer ml-1"
                      title="รีเซ็ตตัวกรองทั้งหมด"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>ล้างตัวกรอง</span>
                    </button>
                  )}
                </div>

              </div>

            </div>
          </div>

          {/* Bookings List Cards */}
          <div className="space-y-4">
            {filteredBookings.length === 0 ? (
              <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
                <BookmarkCheck className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <h4 className="font-bold text-gray-700 text-base">ไม่พบรายการจองที่ตรงกับเงื่อนไข</h4>
                <p className="text-xs text-gray-400 mt-1">ลองเปลี่ยนคำค้นหา หรือเลือกตัวกรองสถานะ/วันที่/สถานที่อื่น</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {(searchQuery || statusFilter !== 'all' || isDateFilterActive || locationFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('all');
                        setLocationFilter('all');
                        handleClearDateFilter();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-50 text-orange-600 hover:bg-orange-100 font-bold text-xs transition-colors cursor-pointer border border-orange-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>ล้างตัวกรองทั้งหมด</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Grouped Booking Cards by Date with Clean Date Dividers */}
                {groupedBookings.map((group) => {
                  const dateInfo = formatBannerDate(group.dateKey);
                  const isPastGroup = dateInfo.isPast;

                  return (
                    <div key={group.dateKey} className="space-y-3">
                      {/* Clean Date Section Header */}
                      <div className="flex items-center justify-between gap-3 pt-2 pb-2.5 border-b border-gray-200">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {/* Calendar Icon Pill */}
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${dateInfo.isToday
                              ? 'bg-orange-600 text-white shadow-xs'
                              : dateInfo.isTomorrow
                                ? 'bg-blue-600 text-white shadow-xs'
                                : isPastGroup
                                  ? 'bg-slate-200 text-slate-600'
                                  : 'bg-gray-100 text-gray-700'
                              }`}
                          >
                            <CalendarDays className="w-4 h-4" />
                          </div>

                          {/* Thai Date Title */}
                          <h4 className="font-extrabold text-sm sm:text-base text-gray-900 tracking-tight">
                            {dateInfo.thaiDate}
                          </h4>

                          {/* Relative Status Pill */}
                          {dateInfo.isToday && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-orange-700 bg-orange-100 px-2.5 py-0.5 rounded-full border border-orange-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-orange-600 animate-pulse" />
                              วันนี้
                            </span>
                          )}
                          {dateInfo.isTomorrow && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-200">
                              พรุ่งนี้
                            </span>
                          )}
                          {dateInfo.isYesterday && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                              เมื่อวาน
                            </span>
                          )}
                        </div>

                        {/* Booking Count for this Date */}
                        <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-lg shrink-0">
                          {group.bookings.length} รายการ
                        </span>
                      </div>

                      {/* Cards inside this Date Group */}
                      <div className="space-y-3">
                        {group.bookings.map((booking) => {
                          const isPast = isBookingInPast(booking.date);
                          return (
                            <div
                              key={booking.id}
                              className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                                booking.status === 'pending'
                                  ? 'border-amber-300 bg-amber-50/20 ring-1 ring-amber-300/40 hover:border-amber-400 hover:shadow-sm'
                                  : isPast
                                  ? 'border-gray-200/70 bg-gray-50/40 hover:border-gray-300'
                                  : 'border-gray-200 hover:border-orange-300 hover:shadow-sm'
                              }`}
                            >
                              <div className="flex items-start gap-4">
                                {/* Room Image with Graceful Icon Fallback */}
                                <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-orange-50 border border-gray-100 flex items-center justify-center text-orange-600 shrink-0 overflow-hidden relative ${isPast ? 'opacity-80 grayscale-[20%]' : ''}`}>
                                  {getBookingRoomImage(booking) ? (
                                    <img
                                      src={getBookingRoomImage(booking)}
                                      alt={booking.roomName}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  ) : null}
                                  <Building2 className="w-8 h-8 text-orange-400 absolute" />
                                </div>

                                <div className="space-y-1.5">
                                  {/* Title & Status */}
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`font-bold text-base ${isPast ? 'text-gray-700' : 'text-gray-900'}`}>
                                      {getBookingDisplayTitle(booking)}
                                    </span>

                                    {booking.status === 'cancelled' ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-100 px-2.5 py-0.5 rounded-full">
                                        <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                        ยกเลิกแล้ว
                                      </span>
                                    ) : booking.status === 'pending' ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                                        <Clock3 className="w-3.5 h-3.5 text-amber-700 animate-spin" />
                                        รอการอนุมัติ (Pending)
                                      </span>
                                    ) : isPast ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                                        <CheckCheck className="w-3.5 h-3.5 text-slate-500" />
                                        เสร็จสิ้นแล้ว
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                        อนุมัติแล้ว (Confirmed)
                                      </span>
                                    )}
                                    {booking.meetingPurpose && (
                                      <span className="inline-flex items-center text-[10px] font-semibold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                                        {booking.meetingPurpose}
                                      </span>
                                    )}
                                  </div>

                                  {/* Room & Booker */}
                                  <div className="text-xs text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <span className="font-semibold text-gray-900">{booking.roomName}</span>
                                    <span className="text-gray-300">•</span>
                                    <span className="text-gray-500">{booking.roomLocation}</span>
                                    <span className="text-gray-300">•</span>
                                    <span>ผู้จอง: <strong className="text-gray-800 font-medium">{booking.organizer}</strong></span>
                                  </div>

                                  {/* Time & Ref & CreatedAt */}
                                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                                    <span className="inline-flex items-center gap-1.5 font-bold text-gray-800 bg-gray-100 px-2.5 py-1 rounded-lg">
                                      <Clock className="w-3.5 h-3.5 text-orange-600" />
                                      <span>{booking.startTime} – {booking.endTime}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[11px] text-gray-600 bg-orange-50/70 border border-orange-200/80 px-2.5 py-1 rounded-lg">
                                      <Clock3 className="w-3 h-3 text-orange-600 shrink-0" />
                                      <span>กดจองเมื่อ: <strong className="text-gray-900 font-semibold">{formatCreatedAtThai(booking.createdAt, booking.date, booking.startTime)}</strong></span>
                                    </span>
                                    <span className="text-[11px] text-gray-400 font-mono">
                                      #{booking.id}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Admin Actions */}
                              <div className="flex items-center gap-2 shrink-0 self-end lg:self-center pt-2 lg:pt-0">
                                {booking.status === 'pending' ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setActiveSubTab('approvals')}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold border border-amber-300 shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                                      title="ไปที่แท็บรอการอนุมัติเพื่อพิจารณาอนุมัติคำขอ"
                                    >
                                      <Clock3 className="w-3.5 h-3.5 text-amber-700" />
                                      <span>ไปที่แท็บรออนุมัติ</span>
                                      <ArrowRight className="w-3.5 h-3.5 text-amber-700" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleCancelBooking(booking.id)}
                                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold border border-rose-200 transition-all cursor-pointer"
                                      title="ยกเลิกคำขอนี้"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                      <span>ยกเลิก</span>
                                    </button>
                                  </div>
                                ) : booking.status === 'cancelled' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreBooking(booking.id)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold border border-emerald-200 transition-all cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>คืนสถานะ</span>
                                  </button>
                                ) : isPast ? null : (
                                  <button
                                    type="button"
                                    onClick={() => handleCancelBooking(booking.id)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold border border-rose-200 transition-all cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    <span>ยกเลิกการจอง</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleDeleteBooking(booking.id)}
                                  className="p-2 rounded-xl text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer border border-transparent hover:border-rose-200"
                                  title="ลบรายการนี้ถาวร"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 3: จัดการห้องประชุม (ROOMS)                      */}
      {/* ======================================================== */}
      {activeSubTab === 'rooms' && (
        <div className="mt-8 space-y-6 animate-in fade-in duration-200">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-200 gap-4">
            <div>
              <h3 className="text-xl font-bold text-gray-900">รายการห้องประชุมทั้งหมด ({rooms.length})</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                แก้ไขชื่อ สถานที่ รูปภาพ หรือปรับปรุงสถานะห้องประชุม
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddRoomModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มห้องประชุมใหม่ (+ Add Room)</span>
            </button>
          </div>

          {roomSaveNotice && (
            <div
              className={`rounded-2xl border p-4 flex items-start justify-between gap-3 text-xs animate-in fade-in duration-200 ${
                roomSaveNotice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {roomSaveNotice.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span className="font-medium leading-relaxed">{roomSaveNotice.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setRoomSaveNotice(null)}
                className="p-1 rounded-lg hover:bg-black/5 text-current shrink-0 cursor-pointer"
                title="ปิดการแจ้งเตือน"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {rooms.length === 0 ? (
            <div className="py-16 text-center bg-white rounded-3xl border border-gray-200/90 shadow-xs p-8">
              <div className="w-14 h-14 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto mb-3 border border-orange-100">
                <Building2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-gray-900">ยังไม่มีข้อมูลห้องประชุม</h3>
              <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
                สามารถกดปุ่ม "เพิ่มห้องประชุมใหม่ (+ Add Room)" ด้านบน
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {rooms.map((room) => {
                const isMaintenance = room.status === 'maintenance';

                return (
                  <div
                    key={room.id}
                    className={`bg-white rounded-3xl border overflow-hidden shadow-xs transition-all flex flex-col ${isMaintenance
                      ? 'border-amber-200 bg-amber-50/20'
                      : 'border-gray-200 hover:border-orange-200'
                      }`}
                  >
                    <div className="relative h-48 w-full bg-slate-100 overflow-hidden flex items-center justify-center">
                      {/* Clean placeholder when room has no image */}
                      <div className="flex flex-col items-center justify-center text-gray-400 gap-1.5 p-4 text-center select-none absolute">
                        <Building2 className="w-10 h-10 text-gray-300" />
                        <span className="text-[11px] font-medium text-gray-500">{room.name}</span>
                      </div>

                      {room.image ? (
                        <img
                          src={room.image}
                          alt={room.name}
                          className={`w-full h-full object-cover relative z-1 transition-transform duration-300 ${isMaintenance ? 'grayscale opacity-75' : ''
                            }`}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : null}

                      {/* Status Badge */}
                      <div className="absolute top-3 left-3 z-2">
                        {isMaintenance ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500 text-white shadow-md">
                            <Wrench className="w-3.5 h-3.5" />
                            <span>ปิดปรับปรุง (Maintenance)</span>
                          </span>
                        ) : room.status === 'occupied' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-600 text-white shadow-md">
                            <Users className="w-3.5 h-3.5" />
                            <span>กำลังใช้งาน (Occupied)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-md">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>พร้อมใช้งาน (Available)</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div>
                        <h4 className="font-extrabold text-gray-900 text-lg">{room.name}</h4>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mt-0.5">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-gray-400" />
                            <span>{room.location || 'ไม่ระบุตำแหน่ง'}</span>
                          </span>
                        </div>
                      </div>

                      {/* Room Action Row */}
                      <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEditRoom(room)}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition-all cursor-pointer"
                          title="แก้ไขรายละเอียดทั้งหมดของห้องนี้"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>แก้ไขรายละเอียด</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleRoomMaintenance(room.id)}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${isMaintenance
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-200'
                            }`}
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>{isMaintenance ? 'เปิดให้ใช้งาน' : 'ปิดปรับปรุง'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(room)}
                          className="p-2 rounded-xl text-gray-400 hover:text-rose-600 hover:bg-rose-50 border border-gray-200 hover:border-rose-200 transition-colors cursor-pointer"
                          title="ลบสถานที่นี้"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* ======================================================== */}
      {/* SUB-TAB 4: ระบบ GOOGLE SHEETS BACKEND (API & DATABASE)   */}
      {/* เฉพาะ Developer เท่านั้นที่มองเห็นและเข้าถึงได้          */}
      {/* ======================================================== */}
      {activeSubTab === 'backend' && currentRole === 'developer' && (
        <div className="mt-8 space-y-6 animate-in fade-in duration-200">

          {/* Google Sheets Connection Banner */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center border border-emerald-200">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-gray-900 text-lg flex items-center gap-2">
                    <span>Google Sheets Backend</span>
                    {connectionStatus === 'online' && (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Connected (พร้อมใช้งาน)
                      </span>
                    )}
                    {connectionStatus === 'testing' && (
                      <span className="text-[11px] font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <RefreshCw className="w-3 h-3 text-blue-600 animate-spin" />
                        กำลังตรวจสอบ...
                      </span>
                    )}
                    {connectionStatus === 'offline' && (
                      <span className="text-[11px] font-bold text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-amber-600" />
                        {scriptUrl ? 'ไม่สามารถเชื่อมต่อได้' : 'โหมดจำลอง (Local Fallback)'}
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-gray-500 font-mono mt-0.5">
                    {scriptUrl ? scriptUrl : 'ยังไม่ได้เชื่อมต่อ Google Apps Script Web App'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleTestConnection()}
                  disabled={connectionStatus === 'testing'}
                  className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white transition-all cursor-pointer shadow-xs disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${connectionStatus === 'testing' ? 'animate-spin' : ''}`} />
                  <span>ทดสอบเชื่อมต่อ (Ping)</span>
                </button>

                <a
                  href="https://sheets.google.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 py-2 px-3.5 rounded-xl text-xs font-bold text-gray-700 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>เปิด Google Sheets</span>
                  <ExternalLink className="w-3 h-3 ml-0.5" />
                </a>
              </div>
            </div>

            {/* Google Apps Script Web App URL Input Form */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-orange-600" />
                  <span>Google Apps Script Web App URL (ลงท้ายด้วย /exec):</span>
                </label>
                {urlSaved && (
                  <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    บันทึกสำเร็จและเริ่มซิงค์ข้อมูล!
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={scriptUrl}
                  onChange={(e) => setScriptUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="flex-1 px-3.5 py-2.5 text-xs font-mono rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white"
                />
                <button
                  type="button"
                  onClick={handleSaveUrl}
                  disabled={isSyncing}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {isSyncing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>กำลังซิงค์...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>บันทึกและเชื่อมต่อ</span>
                    </>
                  )}
                </button>
                {scriptUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setScriptUrl('');
                      setGoogleScriptUrl('');
                      handleTestConnection('');
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-gray-600 hover:bg-gray-100 text-xs font-semibold cursor-pointer"
                    title="ล้างค่า URL และกลับไปใช้ข้อมูลจำลอง"
                  >
                    ล้างค่า
                  </button>
                )}
              </div>
              <p className="text-[11px] text-gray-500">
                💡 นำ URL ที่ได้จากการกด <strong>Deploy &gt; Web app (Anyone)</strong> ใน Google Apps Script มาใส่ที่นี่ เพื่อให้ระบบอ่านและบันทึกข้อมูลลงสเปรดชีตของคุณ
              </p>
            </div>

            {/* Quick 4-Step Setup Guide Box */}
            <div className="bg-slate-900 text-slate-100 p-5 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
                  <Sparkles className="w-4 h-4 text-orange-400" />
                  <span>ขั้นตอนการเชื่อมต่อ Google Sheets ใน 4 สเต็ปง่ายๆ:</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyScriptCode}
                  className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                >
                  {copiedScript ? (
                    <>
                      <CheckCheck className="w-3.5 h-3.5 text-white" />
                      <span>คัดลอกโค้ดเรียบร้อย!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอกโค้ด Apps Script (Code.gs)</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800/80 space-y-1">
                  <div className="font-bold text-orange-400">1. สร้าง Google Sheet</div>
                  <p className="text-slate-400 text-[11px]">
                    เปิด <a href="https://sheets.google.com" target="_blank" rel="noreferrer" className="text-orange-300 underline">sheets.google.com</a> แล้วสร้างแผ่นงานเปล่าใหม่ 1 ไฟล์
                  </p>
                </div>

                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800/80 space-y-1">
                  <div className="font-bold text-orange-400">2. เปิด Apps Script</div>
                  <p className="text-slate-400 text-[11px]">
                    คลิกเมนู <strong>ส่วนขยาย (Extensions)</strong> &gt; <strong>Apps Script</strong>
                  </p>
                </div>

                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800/80 space-y-1">
                  <div className="font-bold text-orange-400">3. วางโค้ดและกดบันทึก</div>
                  <p className="text-slate-400 text-[11px]">
                    กดปุ่มคัดลอกโค้ดด้านบน แล้วนำไปวางในไฟล์ <code>Code.gs</code> แล้วกด Save (💾)
                  </p>
                </div>

                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800/80 space-y-1">
                  <div className="font-bold text-orange-400">4. Deploy เป็น Web App</div>
                  <p className="text-slate-400 text-[11px]">
                    กด <strong>Deploy &gt; New deployment &gt; Web app</strong> เลือก Who has access: <strong>Anyone</strong> แล้วนำ URL มาวาง
                  </p>
                </div>
              </div>

              {/* Toggle View Script Code */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowScriptPreview(!showScriptPreview)}
                  className="text-xs text-orange-400 hover:text-orange-300 inline-flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{showScriptPreview ? 'ซ่อนดูโค้ด Apps Script' : 'กดที่นี่เพื่อดูโค้ด Google Apps Script (Code.gs)'}</span>
                </button>

                {showScriptPreview && (
                  <pre className="mt-3 p-4 bg-slate-950 text-slate-300 font-mono text-[11px] rounded-xl overflow-x-auto max-h-60 border border-slate-800">
                    {GOOGLE_APPS_SCRIPT_CODE}
                  </pre>
                )}
              </div>
            </div>
          </div>

          {/* Live Endpoint Tester & Response Viewer */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
            <div>
              <h4 className="font-bold text-gray-900 text-base">เครื่องมือทดสอบ API ของ Google Sheets</h4>
              <p className="text-xs text-gray-500">คลิกที่ปุ่มด้านล่างเพื่อส่งคำขอและดูผลลัพธ์ JSON จาก Google Sheets แบบเรียลไทม์</p>
            </div>

            {/* Endpoint Selector Buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleTestEndpoint('ping')}
                className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${apiEndpoint === 'ping'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
              >
                GET ?action=ping (ตรวจสอบสถานะ)
              </button>

              <button
                type="button"
                onClick={() => handleTestEndpoint('getRooms')}
                className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${apiEndpoint === 'getRooms'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
              >
                GET ?action=getRooms (ดึงห้องจากแผ่นงาน Rooms)
              </button>

              <button
                type="button"
                onClick={() => handleTestEndpoint('getBookings')}
                className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${apiEndpoint === 'getBookings'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
              >
                GET ?action=getBookings (ดึงรายการจองจาก Bookings)
              </button>

              <button
                type="button"
                onClick={() => handleTestEndpoint('testEmail')}
                className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${apiEndpoint === 'testEmail'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
              >
                ✉️ GET ?action=testEmail (ทดสอบส่งอีเมลแจ้งเตือน)
              </button>
            </div>

            {/* Live Response Code Block */}
            <div className="rounded-2xl border border-gray-200 overflow-hidden">
              <div className="bg-gray-100 px-4 py-2 border-b border-gray-200 flex items-center justify-between text-xs">
                <span className="font-mono text-gray-700 font-bold">
                  Response (?action={apiEndpoint})
                </span>
                {apiStatusCode && (
                  <span
                    className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${apiStatusCode === 200
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                      }`}
                  >
                    HTTP {apiStatusCode}
                  </span>
                )}
              </div>
              <pre className="p-4 bg-slate-950 text-emerald-400 font-mono text-xs overflow-x-auto max-h-72 leading-relaxed">
                {apiResponse || 'กดเลือกปุ่ม Endpoint ด้านบนเพื่อทดสอบยิง Request ไปยัง Google Sheets'}
              </pre>
            </div>
          </div>

        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: แก้ไขรายละเอียดห้องประชุม (EDIT ROOM MODAL)       */}
      {/* ======================================================== */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">แก้ไขข้อมูลห้องประชุม</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingRoom(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditRoom} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  ชื่อห้องประชุม (Room Name) *
                </label>
                <input
                  type="text"
                  required
                  value={editRoomName}
                  onChange={(e) => setEditRoomName(e.target.value)}
                  placeholder="เช่น ห้องประชุมใหญ่"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  ตำแหน่งที่ตั้ง / ชั้น (Location) *
                </label>
                <input
                  type="text"
                  required
                  value={editRoomLocation}
                  onChange={(e) => setEditRoomLocation(e.target.value)}
                  placeholder="เช่น คชาธาร 1"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-gray-700 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-orange-600" />
                    <span>URL รูปภาพห้องประชุม (Image URL)</span>
                  </label>
                  {editRoomImage && (
                    <button
                      type="button"
                      onClick={() => setEditRoomImage('')}
                      className="text-[11px] text-rose-600 hover:underline font-semibold cursor-pointer"
                    >
                      ล้างรูปภาพ
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={editRoomImage}
                  onChange={(e) => setEditRoomImage(e.target.value)}
                  placeholder="https://... (ใส่ URL รูปภาพ หรือเว้นว่างได้)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                {editRoomImage.trim() && (
                  <div className="mt-2 rounded-xl border border-gray-200 overflow-hidden h-32 bg-slate-100 flex items-center justify-center relative">
                    <span className="text-[11px] text-gray-400 absolute pointer-events-none">
                      ไม่สามารถโหลดรูปภาพจาก URL นี้ได้
                    </span>
                    <img
                      src={editRoomImage.trim()}
                      alt="Room preview"
                      className="w-full h-full object-cover relative z-1"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingRoom(null)}
                  disabled={isSavingRoomEdit}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 font-semibold hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSavingRoomEdit}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-xs transition-all cursor-pointer active:scale-95 disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  {isSavingRoomEdit ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <span>บันทึกการแก้ไข</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: เพิ่มห้องประชุมใหม่ (+ ADD ROOM MODAL)            */}
      {/* ======================================================== */}
      {showAddRoomModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">เพิ่มห้องประชุมใหม่</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddRoomModal(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  ชื่อห้องประชุม (Room Name) *
                </label>
                <input
                  type="text"
                  required
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="เช่น Zenith Conference Hall"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  ตำแหน่งที่ตั้ง / ชั้น (Location) *
                </label>
                <input
                  type="text"
                  required
                  value={newRoomLocation}
                  onChange={(e) => setNewRoomLocation(e.target.value)}
                  placeholder="เช่น Floor 6, East Wing"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  URL รูปภาพห้องประชุม (Image URL)
                </label>
                <input
                  type="url"
                  value={newRoomImage}
                  onChange={(e) => setNewRoomImage(e.target.value)}
                  placeholder="https://... (ใส่ URL รูปภาพ หรือเว้นว่างได้)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddRoomModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 font-semibold hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  บันทึกห้องประชุม
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminPage;

