import { isAdmin } from "@/lib/admin-auth"
import { saveShifts } from "@/lib/db"
import { SHIFT_CODES } from "@/lib/shifts"
import type { ShiftDef } from "@/lib/types"

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export async function PUT(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { shifts } = (await req.json()) as { shifts?: ShiftDef[] }
  if (!Array.isArray(shifts) || shifts.length !== SHIFT_CODES.length) {
    return Response.json({ error: "Data shift tidak valid" }, { status: 400 })
  }
  const clean: ShiftDef[] = []
  for (const code of SHIFT_CODES) {
    const s = shifts.find((x) => x.code === code)
    if (!s || !TIME.test(s.start) || !TIME.test(s.end) || s.start === s.end) {
      return Response.json({ error: `Jam shift ${code} tidak valid` }, { status: 400 })
    }
    clean.push({ code, name: String(s.name ?? code).trim().slice(0, 30) || code, start: s.start, end: s.end })
  }
  await saveShifts(clean)
  return Response.json({ shifts: clean })
}
