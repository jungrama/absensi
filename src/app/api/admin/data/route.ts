import { isAdmin } from "@/lib/admin-auth"
import { listAttendance, listUsersWithStats } from "@/lib/db"

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const [users, attendance] = await Promise.all([listUsersWithStats(), listAttendance()])
  return Response.json({ users, attendance })
}
