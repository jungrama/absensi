import type { Attendance, DayStatus, LeaveRequest, RecapOverride, ShiftCode, User } from "./types"

export interface RecapCell {
  status: DayStatus
  in?: string
  out?: string
  /** kode shift pilihan admin (kalau dikoreksi) */
  shift?: ShiftCode
  /** true kalau sel ini hasil koreksi manual admin */
  edited?: boolean
  note?: string
  /** nilai otomatis (sebelum koreksi admin), untuk ditampilkan saat edit */
  auto: { status: DayStatus; in?: string; out?: string }
}

export interface RecapRow {
  no: number
  userId: string
  name: string
  cells: Record<string, RecapCell> // key: YYYY-MM-DD, selalu terisi untuk setiap tanggal di periode
}

export interface Recap {
  dates: string[]
  rows: RecapRow[]
}

/** Shift malam: absen pulang <= 20 jam setelah masuk dicatat di tanggal masuk. */
const MAX_SHIFT_MS = 20 * 60 * 60 * 1000

const pad = (n: number) => String(n).padStart(2, "0")

/** Tanggal lokal (zona waktu browser) dalam format YYYY-MM-DD. */
export function dateKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDateKey(key: string) {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, days: number) {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + days)
  return dateKey(d)
}

export function datesBetween(start: string, end: string) {
  const out: string[] = []
  for (let k = start; k <= end; k = addDays(k, 1)) out.push(k)
  return out
}

/** Format jam seperti di spreadsheet: 9:20, 17:05 */
export function timeLabel(d: Date) {
  return `${d.getHours()}:${pad(d.getMinutes())}`
}

export const isSunday = (key: string) => parseDateKey(key).getDay() === 0

export function dateHeader(key: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric" }).format(
    parseDateKey(key)
  )
}

export function weekdayLabel(key: string) {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(parseDateKey(key))
}

/** "PERIODE 1 - 8 FEBRUARI 2026" atau "PERIODE 23 FEBRUARI - 1 MARET 2026" */
export function periodLabel(start: string, end: string) {
  const s = parseDateKey(start)
  const e = parseDateKey(end)
  const month = (d: Date) => new Intl.DateTimeFormat("id-ID", { month: "long" }).format(d).toUpperCase()
  let label: string
  if (s.getFullYear() !== e.getFullYear()) {
    label = `${s.getDate()} ${month(s)} ${s.getFullYear()} - ${e.getDate()} ${month(e)} ${e.getFullYear()}`
  } else if (s.getMonth() !== e.getMonth()) {
    label = `${s.getDate()} ${month(s)} - ${e.getDate()} ${month(e)} ${e.getFullYear()}`
  } else {
    label = `${s.getDate()} - ${e.getDate()} ${month(e)} ${e.getFullYear()}`
  }
  return `PERIODE ${label}`
}

export function buildRecap(
  users: Pick<User, "id" | "name">[],
  attendance: Attendance[],
  start: string,
  end: string,
  extra: { leaves?: LeaveRequest[]; overrides?: RecapOverride[] } = {}
): Recap {
  const dates = datesBetween(start, end)
  const group = <T extends { userId: string }>(items: T[]) => {
    const map = new Map<string, T[]>()
    for (const it of items) map.set(it.userId, [...(map.get(it.userId) ?? []), it])
    return map
  }
  const attendanceByUser = group(attendance)
  const leavesByUser = group((extra.leaves ?? []).filter((l) => l.status === "approved"))
  const overrideMap = new Map((extra.overrides ?? []).map((o) => [`${o.userId}|${o.date}`, o]))

  const rows = [...users]
    .sort((a, b) => a.name.localeCompare(b.name, "id"))
    .map((u, i): RecapRow => {
      // 1) jam dari absen asli
      const times: Record<string, { in?: string; out?: string }> = {}
      const events = [...(attendanceByUser.get(u.id) ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      let lastIn: { day: string; at: number } | null = null
      for (const ev of events) {
        const at = new Date(ev.createdAt)
        if (ev.type === "masuk") {
          const day = dateKey(at)
          const t = (times[day] ??= {})
          t.in ??= timeLabel(at) // pakai check-in pertama di hari itu
          lastIn = { day, at: at.getTime() }
        } else {
          const day =
            lastIn && at.getTime() - lastIn.at <= MAX_SHIFT_MS && at.getTime() >= lastIn.at
              ? lastIn.day
              : dateKey(at)
          ;(times[day] ??= {}).out = timeLabel(at) // pakai check-out terakhir
        }
      }

      const leaves = leavesByUser.get(u.id) ?? []
      const cells: Record<string, RecapCell> = {}
      for (const d of dates) {
        // 2) status otomatis: hadir > izin/sakit yang disetujui > off
        const t = times[d]
        const leave = leaves.find((l) => l.startDate <= d && d <= l.endDate)
        const auto: RecapCell["auto"] =
          t && (t.in || t.out) ? { status: "hadir", ...t } : leave ? { status: leave.type } : { status: "off" }
        // 3) koreksi admin menimpa semuanya
        const o = overrideMap.get(`${u.id}|${d}`)
        cells[d] = o
          ? {
              status: o.status,
              in: o.checkIn ?? undefined,
              out: o.checkOut ?? undefined,
              shift: o.shift ?? undefined,
              edited: true,
              note: o.note || undefined,
              auto,
            }
          : { ...auto, auto }
      }
      return { no: i + 1, userId: u.id, name: u.name, cells }
    })

  return { dates, rows }
}

export const STATUS_LABEL: Record<DayStatus, string> = {
  hadir: "Hadir",
  off: "OFF",
  izin: "IZIN",
  sakit: "SAKIT",
}

/** Senin minggu berjalan s/d Minggu. */
export function currentWeek(today = new Date()) {
  const key = dateKey(today)
  const offset = (today.getDay() + 6) % 7 // Senin = 0
  const start = addDays(key, -offset)
  return { start, end: addDays(start, 6) }
}

export function currentMonth(today = new Date()) {
  const start = dateKey(new Date(today.getFullYear(), today.getMonth(), 1))
  const end = dateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0))
  return { start, end }
}
