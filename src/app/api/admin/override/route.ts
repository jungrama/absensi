import { isAdmin } from "@/lib/admin-auth"
import { deleteOverride, getUser, upsertOverride } from "@/lib/db"
import { isDateKey, normalizeTime } from "@/lib/validate"
import { SHIFT_CODES } from "@/lib/shifts"
import type { DayStatus, ShiftCode } from "@/lib/types"

const STATUSES: DayStatus[] = ["hadir", "off", "izin", "sakit"]

export async function PUT(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const body = (await req.json()) as {
    userId?: string
    date?: string
    status?: DayStatus
    checkIn?: string | null
    checkOut?: string | null
    shift?: ShiftCode | null
    note?: string
  }
  const bad = (error: string) => Response.json({ error }, { status: 400 })
  if (!body.userId || !isDateKey(body.date) || !STATUSES.includes(body.status as DayStatus)) {
    return bad("Data tidak valid")
  }
  let checkIn: string | null = null
  let checkOut: string | null = null
  let shift: ShiftCode | null = null
  if (body.status === "hadir") {
    checkIn = body.checkIn ? normalizeTime(body.checkIn) : null
    checkOut = body.checkOut ? normalizeTime(body.checkOut) : null
    if ((body.checkIn && !checkIn) || (body.checkOut && !checkOut)) return bad("Format jam tidak valid")
    if (body.shift) {
      if (!SHIFT_CODES.includes(body.shift)) return bad("Shift tidak valid")
      shift = body.shift
    }
    if (!checkIn && !checkOut && !shift) return bad("Isi jam masuk/pulang atau pilih shift")
  }
  if (!(await getUser(body.userId))) return Response.json({ error: "User tidak ditemukan" }, { status: 404 })
  await upsertOverride({
    userId: body.userId,
    date: body.date,
    status: body.status as DayStatus,
    checkIn,
    checkOut,
    shift,
    note: String(body.note ?? "").trim().slice(0, 300),
  })
  return Response.json({ ok: true })
}

export async function DELETE(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const sp = new URL(req.url).searchParams
  const userId = sp.get("userId")
  const date = sp.get("date")
  if (!userId || !isDateKey(date)) return Response.json({ error: "Data tidak valid" }, { status: 400 })
  await deleteOverride(userId, date)
  return Response.json({ ok: true })
}
