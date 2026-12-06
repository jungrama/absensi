import { Suspense } from "react"
import { AdminAttendance } from "@/components/admin-attendance"

export default function AdminAttendancePage() {
  return (
    <Suspense>
      <AdminAttendance />
    </Suspense>
  )
}
