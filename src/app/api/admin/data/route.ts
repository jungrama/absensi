import { isAdmin } from "@/lib/admin-auth"
import { readDB } from "@/lib/db"

export async function GET() {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const db = await readDB()
  const users = db.users.map((u) => {
    const mine = db.attendance.filter((a) => a.userId === u.id)
    const last = mine.reduce<string | null>((m, a) => (!m || a.createdAt > m ? a.createdAt : m), null)
    return { ...u, total: mine.length, lastAt: last }
  })
  const attendance = [...db.attendance].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return Response.json({ users, attendance })
}
