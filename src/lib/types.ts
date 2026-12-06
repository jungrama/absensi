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
