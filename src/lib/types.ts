export type AttendanceType = "masuk" | "pulang"

export interface User {
  id: string
  name: string
  createdAt: string
  /** divisi untuk pengelompokan di jadwal, mis. "Office", "House Keeping" */
  department: string
  /** true kalau karyawan bekerja dengan shift (P / MDL / S / M) */
  hasShift: boolean
  /** nomor HP untuk login, format 62xxxxxxxx */
  phone: string | null
  /** sudah punya PIN (bisa login) */
  hasPin: boolean
}

export type ShiftCode = "P" | "MDL" | "S" | "M"

export interface ShiftDef {
  code: ShiftCode
  name: string
  start: string // "HH:mm"
  end: string // "HH:mm" (boleh lewat tengah malam, mis. M 21:00 - 08:00)
}

export interface ScheduleRemark {
  userId: string
  month: string // YYYY-MM
  remark: string
}

export interface Attendance {
  id: string
  userId: string
  userName: string
  type: AttendanceType
  lat: number
  lng: number
  accuracy: number | null
  address: string
  photo: string // file name di data/photos
  createdAt: string
}

export type DayStatus = "hadir" | "off" | "izin" | "sakit"
export type LeaveType = "izin" | "sakit"
export type LeaveStatus = "pending" | "approved" | "rejected"

export interface LeaveRequest {
  id: string
  userId: string
  userName: string
  type: LeaveType
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  reason: string
  attachment: string | null // nama file di storage (leave/<file>)
  attachmentType: string | null
  status: LeaveStatus
  adminNote: string
  createdAt: string
  decidedAt: string | null
}

/** Koreksi manual admin untuk satu sel rekap (user + tanggal). */
export interface RecapOverride {
  userId: string
  date: string // YYYY-MM-DD
  status: DayStatus
  checkIn: string | null // "H:mm"
  checkOut: string | null
  /** kode shift pilihan admin (khusus karyawan shift) */
  shift: ShiftCode | null
  note: string
  updatedAt: string
}
