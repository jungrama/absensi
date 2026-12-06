export type AttendanceType = "masuk" | "pulang"

export interface User {
  id: string
  name: string
  createdAt: string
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
  note: string
  updatedAt: string
}
