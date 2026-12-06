import { isAdmin } from "@/lib/admin-auth"
import { upsertRemark } from "@/lib/db"

export async function PUT(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { userId, month, remark } = (await req.json()) as { userId?: string; month?: string; remark?: string }
  if (!userId || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? "")) {
    return Response.json({ error: "Data tidak valid" }, { status: 400 })
  }
  await upsertRemark({ userId, month: month!, remark: String(remark ?? "").trim().slice(0, 200) })
  return Response.json({ ok: true })
}
