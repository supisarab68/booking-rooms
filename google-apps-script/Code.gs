/**
 * Conference Room Booking System - Google Apps Script Backend (API)
 * -------------------------------------------------------------
 * 1. วางโค้ดนี้ใน Extensions > Apps Script
 * 2. กำหนดอีเมลของแอดมินใน ADMIN_NOTIFICATION_EMAILS (ถ้าไม่ใส่จะส่งหาเจ้าของชีตอัตโนมัติ)
 * 3. กดปุ่ม Deploy > Manage deployments > คลิกดินสอ (Edit) > Version: "New version" > Deploy
 * 4. Execute as: "Me" | Who has access: "Anyone"
 * 5. คัดลอก Web App URL ไปใส่ในหน้า Admin
 */

const SHEET_NAMES = { ROOMS: 'Rooms', BOOKINGS: 'Bookings' };
const ROOM_HEADERS = ['id', 'name', 'location', 'status', 'amenities', 'image', 'description'];
const BOOKING_HEADERS = [
  'id', 'roomId', 'roomName', 'roomLocation',
  'prefix', 'organizer', 'meetingTitle', 'meetingPurpose',
  'date', 'startTime', 'endTime', 'duration',
  'addOns', 'notes', 'status', 'createdAt'
];

// =============================================================
// การตั้งค่าอีเมลแจ้งเตือนสำหรับผู้ดูแลระบบ (Admin Email Notification)
// =============================================================
// ระบุอีเมลของแอดมินที่ต้องการรับแจ้งเตือนเมื่อมีการจองห้องใหม่
// สามารถใส่ได้หลายอีเมล เช่น ['admin1@company.com', 'admin2@company.com']
// หากเว้นว่างไว้ [] ระบบจะส่งหาอีเมลของเจ้าของ Google Account ที่ทำการ Deploy สคริปต์นี้โดยอัตโนมัติ!
const ADMIN_NOTIFICATION_EMAILS = [
  // 'admin@yourcompany.com',
];

function findSheet(ss, targetName) {
  if (!ss) return null;
  var sheet = ss.getSheetByName(targetName);
  if (sheet) return sheet;
  
  var allSheets = ss.getSheets();
  var targetLower = String(targetName).trim().toLowerCase();
  
  // 1. ตรวจสอบชื่อแผ่นงานแบบไม่สนใจตัวพิมพ์เล็ก-ใหญ่ และตัดช่องว่าง
  for (var i = 0; i < allSheets.length; i++) {
    if (allSheets[i].getName().trim().toLowerCase() === targetLower) {
      return allSheets[i];
    }
  }
  
  // 2. ค้นหาชื่อชีตที่ใกล้เคียง (รองรับทั้งภาษาไทยและอังกฤษ)
  if (targetLower === 'rooms') {
    for (var j = 0; j < allSheets.length; j++) {
      var n = allSheets[j].getName().trim().toLowerCase();
      if (n === 'room' || n.indexOf('ห้อง') !== -1 || n === 'rooms') {
        return allSheets[j];
      }
    }
  }
  if (targetLower === 'bookings') {
    for (var k = 0; k < allSheets.length; k++) {
      var bName = allSheets[k].getName().trim().toLowerCase();
      if (bName === 'booking' || bName.indexOf('จอง') !== -1 || bName === 'bookings') {
        return allSheets[k];
      }
    }
  }
  return null;
}

function getOrCreateSheet(sheetName, headers, defaultRows) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = findSheet(ss, sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    
    // ตรวจสอบว่า headers มีค่าก่อน appendRow
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
      const headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange.setBackground('#EA580C').setFontColor('#FFFFFF').setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    
    // ตรวจสอบ defaultRows แต่ละแถวก่อน appendRow
    if (defaultRows && Array.isArray(defaultRows) && defaultRows.length > 0) {
      for (let i = 0; i < defaultRows.length; i++) {
        if (Array.isArray(defaultRows[i]) && defaultRows[i].length > 0) {
          sheet.appendRow(defaultRows[i]);
        }
      }
    }
  }
  return sheet;
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function getRooms() {
  const sheet = getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  if (!data || data.length <= 1) return [];
  
  const rawHeaders = data[0].map(h => String(h).trim().toLowerCase());
  
  // ฟังก์ชันค้นหาตำแหน่ง Index ของแต่ละคอลัมน์ (รองรับภาษาอังกฤษและไทย)
  function findCol(keywords) {
    for (let h = 0; h < rawHeaders.length; h++) {
      const headerStr = rawHeaders[h];
      for (let k = 0; k < keywords.length; k++) {
        if (headerStr === keywords[k] || headerStr.indexOf(keywords[k]) !== -1) {
          return h;
        }
      }
    }
    return -1;
  }

  const idCol = findCol(['id', 'รหัส', 'code']);
  const nameCol = findCol(['name', 'ชื่อ', 'roomname', 'room_name', 'ห้อง']);
  const locationCol = findCol(['location', 'สถานที่', 'ชั้น', 'floor', 'ตึก', 'building']);
  const statusCol = findCol(['status', 'สถานะ']);
  const amenitiesCol = findCol(['amenities', 'อุปกรณ์', 'สิ่งอำนวยความสะดวก', 'facility', 'equipment']);
  const imageCol = findCol(['image', 'รูป', 'photo', 'picture', 'url', 'pic']);
  const descCol = findCol(['description', 'รายละเอียด', 'desc', 'detail', 'info']);
  const capacityCol = findCol(['capacity', 'ความจุ', 'ที่นั่ง', 'seats']);

  const rooms = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row || row.length === 0) continue;
    
    // ข้ามแถวที่ว่างเปล่าทุกช่อง
    const hasValue = row.some(cell => String(cell).trim() !== '');
    if (!hasValue) continue;

    const roomId = (idCol !== -1 && row[idCol]) ? String(row[idCol]).trim() : ('room-' + i);
    const roomName = (nameCol !== -1 && row[nameCol]) ? String(row[nameCol]).trim() : (row[1] || row[0] || ('ห้องประชุม ' + i));
    const roomLoc = (locationCol !== -1 && row[locationCol]) ? String(row[locationCol]).trim() : '';
    const roomStatus = (statusCol !== -1 && row[statusCol]) ? String(row[statusCol]).trim().toLowerCase() : 'available';
    const roomImg = (imageCol !== -1 && row[imageCol]) ? String(row[imageCol]).trim() : '';
    const roomDesc = (descCol !== -1 && row[descCol]) ? String(row[descCol]).trim() : '';
    
    let amenities = [];
    const rawAmen = (amenitiesCol !== -1 && row[amenitiesCol]) ? row[amenitiesCol] : '';
    if (typeof rawAmen === 'string' && rawAmen.trim()) {
      try {
        amenities = rawAmen.startsWith('[') ? JSON.parse(rawAmen) : rawAmen.split(',').map(s => s.trim()).filter(Boolean);
      } catch (e) {
        amenities = rawAmen.split(',').map(s => s.trim()).filter(Boolean);
      }
    } else if (Array.isArray(rawAmen)) {
      amenities = rawAmen;
    }

    rooms.push({
      id: roomId,
      name: roomName,
      location: roomLoc,
      status: (roomStatus === 'maintenance' || roomStatus.indexOf('ปรับปรุง') !== -1 || roomStatus.indexOf('ซ่อม') !== -1) ? 'maintenance' : (roomStatus === 'occupied' ? 'occupied' : 'available'),
      amenities: amenities,
      image: roomImg || '',
      description: roomDesc,
      capacity: (capacityCol !== -1 && row[capacityCol]) ? parseInt(row[capacityCol], 10) || undefined : undefined
    });
  }
  return rooms;
}

function getBookings() {
  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  
  // ใช้ getDisplayValues() เพื่อให้อ่าน string วันที่ได้ถูกต้อง
  const data = sheet.getDataRange().getDisplayValues();
  if (!data || data.length <= 1) return [];
  const headers = data[0].map(h => String(h).trim());
  const bookings = [];
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    if (!row[0]) continue;
    const b = {};
    for (let h = 0; h < headers.length; h++) b[headers[h]] = row[h];
    let addOns = typeof b.addOns === 'string' ? b.addOns.split(',').map(s => s.trim()).filter(Boolean) : (Array.isArray(b.addOns) ? b.addOns : []);
    bookings.push({
      id: String(b.id || ''),
      roomId: String(b.roomId || ''),
      roomName: String(b.roomName || ''),
      roomLocation: String(b.roomLocation || ''),
      prefix: String(b.prefix || ''),
      organizer: String(b.organizer || ''),
      meetingTitle: String(b.meetingTitle || b.roomName || 'การจองห้องประชุม').replace(/\s*Reservation\b/gi, '').trim(),
      meetingPurpose: String(b.meetingPurpose || ''),
      date: String(b.date || ''),
      startTime: String(b.startTime || ''),
      endTime: String(b.endTime || ''),
      duration: String(b.duration || ''),
      addOns: addOns,
      notes: String(b.notes || ''),
      status: (b.status === 'cancelled' || b.status === 'pending') ? b.status : 'confirmed',
      createdAt: String(b.createdAt || 'Just now')
    });
  }
  return bookings.reverse();
}

function createBooking(b) {
  if (!b || typeof b !== 'object') {
    return { success: false, error: 'Invalid booking data' };
  }

  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  const newId = b.id || ('RES-' + Math.floor(10000 + Math.random() * 90000));
  const addOnsStr = Array.isArray(b.addOns) ? b.addOns.join(', ') : String(b.addOns || '');
  const createdAtStr = b.createdAt || Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
  const cleanMeetingTitle = String(b.meetingTitle || b.roomName || 'การจองห้องประชุม').replace(/\s*Reservation\b/gi, '').trim();
  
  const rowData = [
    newId, 
    b.roomId || '', 
    b.roomName || '', 
    b.roomLocation || '', 
    b.prefix || '',
    b.organizer || 'User', 
    cleanMeetingTitle,
    b.meetingPurpose || b.purpose || '',
    b.date || '', 
    b.startTime || '', 
    b.endTime || '', 
    b.duration || '', 
    addOnsStr, 
    b.notes || '',
    b.status || 'confirmed', 
    createdAtStr
  ];

  if (rowData.length === 0) {
    return { success: false, error: 'Row contents cannot be empty' };
  }

  sheet.appendRow(rowData);

  // ส่งอีเมลแจ้งเตือนผู้ดูแลระบบ (Admin)
  try {
    sendAdminNotification(Object.assign({}, b, {
      meetingTitle: cleanMeetingTitle,
      duration: b.duration || ''
    }), newId, createdAtStr);
  } catch (emailErr) {
    Logger.log('Email notification skipped or error: ' + emailErr);
  }

  return { success: true, booking: Object.assign({}, b, { id: newId, createdAt: createdAtStr }) };
}

function sendAdminNotification(b, bookingId, createdAtStr) {
  var recipients = (ADMIN_NOTIFICATION_EMAILS || []).filter(function(email) {
    return email && String(email).trim() !== '' && String(email).indexOf('@') !== -1;
  });

  // หากไม่ได้ระบุอีเมลไว้ใน ADMIN_NOTIFICATION_EMAILS ให้ส่งหาอีเมลของเจ้าของ Google Account ที่ทำการ Deploy
  if (recipients.length === 0) {
    var ownerEmail = Session.getEffectiveUser().getEmail();
    if (ownerEmail) recipients.push(ownerEmail);
  }

  if (recipients.length === 0) return false;

  var recipientStr = recipients.join(',');
  var roomName = b.roomName || 'ห้องประชุม';
  var dateStr = b.date || '';
  var timeStr = (b.startTime && b.endTime) ? (b.startTime + ' – ' + b.endTime) : (b.startTime || '');
  var subject = '🔔 [แจ้งเตือนการจองห้องใหม่] ' + roomName + ' (' + dateStr + ' ' + timeStr + ')';

  var organizerName = b.organizer || '-';
  if (b.prefix && b.prefix !== '-') {
    organizerName = b.prefix + ' ' + organizerName;
  }

  var title = b.meetingTitle || '-';
  var purpose = b.meetingPurpose || b.purpose || '-';
  var addOns = (Array.isArray(b.addOns) && b.addOns.length > 0) ? b.addOns.join(', ') : (b.addOns || 'ไม่มี');
  var notes = b.notes || 'ไม่มี';

  var html = '<div style="font-family: \'Sarabun\', -apple-system, BlinkMacSystemFont, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px; background-color: #ffffff; color: #1f2937;">'
    + '<div style="background: linear-gradient(135deg, #ea580c, #f97316); padding: 20px; border-radius: 12px; color: #ffffff; text-align: center;">'
    + '<h2 style="margin: 0; font-size: 20px; font-weight: bold; color: #ffffff;">🔔 มีการจองห้องประชุมใหม่</h2>'
    + '<p style="margin: 6px 0 0 0; font-size: 13px; opacity: 0.95; color: #ffedd5;">รหัสการจอง: <strong>#' + bookingId + '</strong></p>'
    + '</div>'
    + '<div style="padding: 24px 4px 16px 4px;">'
    + '<table style="width: 100%; border-collapse: collapse; font-size: 14px;">'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280; width: 140px;">ห้องประชุม:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: bold; color: #111827;">' + roomName + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">สถานที่/ชั้น:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #374151;">' + (b.roomLocation || '-') + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">วันที่ใช้งาน:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: bold; color: #ea580c;">' + dateStr + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">ช่วงเวลา:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: bold; color: #111827;">' + timeStr + (b.duration ? ' (' + b.duration + ')' : '') + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">ผู้ขอจอง:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; font-weight: 600; color: #111827;">' + organizerName + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">หัวข้อการประชุม:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + title + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">วัตถุประสงค์:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + purpose + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">อุปกรณ์ที่ขอ:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + addOns + '</td></tr>'
    + '<tr><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #6b7280;">คำขอพิเศษ:</td><td style="padding: 10px 0; border-bottom: 1px solid #f3f4f6; color: #111827;">' + notes + '</td></tr>'
    + '<tr><td style="padding: 10px 0; color: #6b7280;">เวลาที่ทำรายการ:</td><td style="padding: 10px 0; color: #9ca3af; font-size: 12px;">' + createdAtStr + '</td></tr>'
    + '</table>'
    + '</div>'
    + '<div style="margin-top: 12px; padding: 14px; background-color: #fff7ed; border-radius: 10px; border: 1px solid #ffedd5; text-align: center; font-size: 13px; color: #c2410c;">'
    + 'ระบบได้บันทึกข้อมูลการจองนี้ลงใน Google Sheets เรียบร้อยแล้ว'
    + '</div>'
    + '</div>';

  MailApp.sendEmail({
    to: recipientStr,
    subject: subject,
    htmlBody: html
  });
  return true;
}

function testSendEmail() {
  // คำสั่งนี้อยู่นอก try-catch เพื่อบังคับให้ Google Apps Script เด้งหน้าต่างขอสิทธิ์ (Authorize) ให้ทันทีเมื่อกด Run
  var adminEmail = (ADMIN_NOTIFICATION_EMAILS && ADMIN_NOTIFICATION_EMAILS[0]) ? ADMIN_NOTIFICATION_EMAILS[0] : Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(adminEmail, 'ทดสอบสิทธิ์การส่งอีเมล', 'ยืนยันสิทธิ์การส่งอีเมลแจ้งเตือนสำเร็จ');

  sendAdminNotification({
    roomName: 'ห้องประชุมตัวอย่าง (Test Room)',
    roomLocation: 'ชั้น 2 อาคารอำนวยการ',
    date: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    startTime: '09:00 AM',
    endTime: '10:00 AM',
    duration: '60 mins',
    prefix: 'นาย',
    organizer: 'ทดสอบระบบ (Admin)',
    meetingTitle: 'ทดสอบระบบแจ้งเตือนทางอีเมล',
    meetingPurpose: 'ทดสอบระบบ',
    addOns: 'ไมโครโฟนไร้สาย, โปรเจคเตอร์',
    notes: 'นี่คือการทดสอบส่งอีเมลแจ้งเตือนอัตโนมัติ'
  }, 'TEST-001', Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'));
  Logger.log('✅ ส่งอีเมลทดสอบเรียบร้อยแล้ว กรุณาตรวจสอบในกล่องจดหมายของคุณ');
}

function updateBookingStatus(id, newStatus) {
  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h).trim());
  const statusCol = headers.indexOf('status') + 1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(id).trim()) {
      sheet.getRange(i + 1, statusCol).setValue(newStatus);
      return { success: true, id: id, status: newStatus };
    }
  }
  return { success: false, error: 'Not found' };
}

function deleteBooking(id) {
  const sheet = getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
  const data = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === String(id).trim()) {
      sheet.deleteRow(i + 1);
      return { success: true, id: id };
    }
  }
  return { success: false, error: 'Not found' };
}

function createRoom(r) {
  const sheet = getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  const newId = r.id || ('room-' + Date.now());
  const amenitiesStr = Array.isArray(r.amenities) ? r.amenities.join(', ') : String(r.amenities || '');
  sheet.appendRow([
    newId, 
    r.name || 'ห้องประชุมใหม่', 
    r.location || '', 
    r.status || 'available', 
    amenitiesStr, 
    r.image || '', 
    r.description || ''
  ]);
  return { success: true, room: Object.assign({}, r, { id: newId }) };
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'ping';
    if (action === 'getRooms' || action === 'rooms') return jsonResponse({ success: true, rooms: getRooms() });
    if (action === 'getBookings' || action === 'bookings') return jsonResponse({ success: true, bookings: getBookings() });
    if (action === 'testEmail') {
      testSendEmail();
      return jsonResponse({ success: true, message: 'ส่งอีเมลทดสอบเรียบร้อยแล้ว กรุณาตรวจสอบในกล่องจดหมาย' });
    }
    return jsonResponse({
      status: 'online',
      message: '✅ Google Sheets Conference Room Booking Backend is ready!',
      sheets: { roomsCount: getRooms().length, bookingsCount: getBookings().length },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return jsonResponse({ success: false, error: error.message });
  }
}

function doPost(e) {
  try {
    let data = {};
    if (e && e.postData && e.postData.contents) {
      try { data = JSON.parse(e.postData.contents); } catch (err) {}
    } else if (e && e.parameter) {
      data = e.parameter;
    }
    
    if (typeof data.payload === 'string') {
      try { data = JSON.parse(data.payload); } catch (err) {}
    }

    const action = data.action || (e && e.parameter && e.parameter.action);
    if (action === 'createBooking') return jsonResponse(createBooking(data.booking || data));
    if (action === 'updateBookingStatus') return jsonResponse(updateBookingStatus(data.id || data.bookingId, data.status));
    if (action === 'deleteBooking') return jsonResponse(deleteBooking(data.id || data.bookingId));
    if (action === 'createRoom') return jsonResponse(createRoom(data.room || data));
    
    return jsonResponse({ success: false, error: 'Unknown action: ' + action });
  } catch (error) {
    return jsonResponse({ success: false, error: error.message });
  }
}

function setupInitialSheets() {
  getOrCreateSheet(SHEET_NAMES.ROOMS, ROOM_HEADERS, []);
  getOrCreateSheet(SHEET_NAMES.BOOKINGS, BOOKING_HEADERS, []);
}

