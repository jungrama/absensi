import { isAdmin } from "@/lib/admin-auth"
import { listAttendance, listLeaves, listOverrides, listUsersWithStats } from "@/lib/db"

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const [users, attendance, leaves, overrides] = await Promise.all([
    listUsersWithStats(),
    listAttendance(),
    listLeaves(),
    listOverrides(),
  ])
  return Response.json({ users, attendance, leaves, overrides })
}
