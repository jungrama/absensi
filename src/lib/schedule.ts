import { buildRecap, dateKey, type RecapCell } from "./recap"
import { detectShift } from "./shifts"
import type { Attendance, LeaveRequest, RecapOverride, ScheduleRemark, ShiftCode, ShiftDef, User } from "./types"

export const NO_DEPARTMENT = "Tanpa Divisi"
export const PRESENT_MARK = "✓"

export type ScheduleCode = ShiftCode | typeof PRESENT_MARK | "OFF" | "IZIN" | "SAKIT" | ""

export interface ScheduleCell {
  code: ScheduleCode
  /** shift hasil tebakan otomatis (bukan dipilih admin) */
  autoShift: boolean
  recap: RecapCell
}

export interface ScheduleRow {
  user: User
  cells: Record<string, ScheduleCell>
  remark: string
  counts: { off: number; izin: number; sakit: number; total: number }
}

export interface ScheduleGroup {
  department: string
  rows: ScheduleRow[]
}

export interface Schedule {
  month: string // YYYY-MM
  dates: string[]
  groups: ScheduleGroup[]
}

export function monthDates(month: string) {
  const [y, m] = month.split("-").map(Number)
  const days = new Date(y, m, 0).getDate()
  return Array.from({ length: days }, (_, i) => dateKey(new Date(y, m - 1, i + 1)))
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number)
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1))
}

export function currentMonthKey(today = new Date()) {
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`
}

export function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number)
  return currentMonthKey(new Date(y, m - 1 + n, 1))
}

export function buildSchedule(input: {
  month: string
  users: User[]
  attendance: Attendance[]
  leaves: LeaveRequest[]
  overrides: RecapOverride[]
  remarks: ScheduleRemark[]
  shifts: ShiftDef[]
  today?: string
}): Schedule {
  const dates = monthDates(input.month)
  const today = input.today ?? dateKey(new Date())
  const recap = buildRecap(input.users, input.attendance, dates[0], dates[dates.length - 1], {
    leaves: input.leaves,
    overrides: input.overrides,
  })
  const userById = new Map(input.users.map((u) => [u.id, u]))
  const remarkMap = new Map(input.remarks.filter((r) => r.month === input.month).map((r) => [r.userId, r.remark]))

  const rows: ScheduleRow[] = recap.rows.map((r) => {
    const user = userById.get(r.userId)!
    const counts = { off: 0, izin: 0, sakit: 0, total: 0 }
    const cells: Record<string, ScheduleCell> = {}
    for (const d of dates) {
      const c = r.cells[d]
      let code: ScheduleCode
      let autoShift = false
      if (c.status === "hadir") {
        if (user.hasShift) {
          const detected = c.shift ?? detectShift(input.shifts, c.in, c.out)
          autoShift = !c.shift && !!detected
          code = detected ?? PRESENT_MARK
        } else {
          code = PRESENT_MARK
        }
      } else if (c.status === "off") {
        // hari yang belum terjadi dan tidak diatur admin dibiarkan kosong
        code = d > today && !c.edited ? "" : "OFF"
      } else {
        code = c.status === "izin" ? "IZIN" : "SAKIT"
      }
      if (code === "OFF") counts.off++
      if (code === "IZIN") counts.izin++
      if (code === "SAKIT") counts.sakit++
      cells[d] = { code, autoShift, recap: c }
    }
    counts.total = counts.off + counts.izin + counts.sakit
    return { user, cells, remark: remarkMap.get(user.id) ?? "", counts }
  })

  const byDept = new Map<string, ScheduleRow[]>()
  for (const row of rows) {
    const dept = row.user.department.trim() || NO_DEPARTMENT
    byDept.set(dept, [...(byDept.get(dept) ?? []), row])
  }
  const groups = [...byDept.entries()]
    .sort(([a], [b]) => (a === NO_DEPARTMENT ? 1 : b === NO_DEPARTMENT ? -1 : a.localeCompare(b, "id")))
    .map(([department, rows]) => ({ department, rows }))

  return { month: input.month, dates, groups }
}
