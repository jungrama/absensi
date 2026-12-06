import { isAdmin } from "@/lib/admin-auth"
import { getShifts, listAttendance, listLeaves, listOverrides, listRemarks, listUsersWithStats } from "@/lib/db"

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const [users, attendance, leaves, overrides, shifts, remarks] = await Promise.all([
    listUsersWithStats(),
    listAttendance(),
    listLeaves(),
    listOverrides(),
    getShifts(),
    listRemarks(),
  ])
  return Response.json({ users, attendance, leaves, overrides, shifts, remarks })
}
