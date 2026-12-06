import "server-only"
import postgres from "postgres"
import type {
  Attendance,
  AttendanceType,
  DayStatus,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  RecapOverride,
  ScheduleRemark,
  ShiftCode,
  ShiftDef,
  User,
} from "./types"
import { DEFAULT_SHIFTS } from "./shifts"

declare global {
  var __absensiSql: postgres.Sql | undefined
  var __absensiSchema: Promise<void> | undefined
}

function client() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) throw new Error("DATABASE_URL belum di-set")
  // prepare: false supaya aman dipakai lewat connection pooler (Neon/PgBouncer)
  globalThis.__absensiSql ??= postgres(url, { max: 3, prepare: false, idle_timeout: 20, onnotice: () => {} })
  return globalThis.__absensiSql
}

/** Buat tabel otomatis saat pertama kali dipakai. */
async function db() {
  const sql = client()
  globalThis.__absensiSchema ??= (async () => {
    await sql`
      create table if not exists users (
        id text primary key,
        name text not null,
        created_at timestamptz not null default now()
      )`
    await sql`
      create table if not exists attendance (
        id uuid primary key,
        user_id text not null references users(id) on delete cascade,
        type text not null check (type in ('masuk', 'pulang')),
        lat double precision not null,
        lng double precision not null,
        accuracy double precision,
        address text not null default '',
        photo text not null,
        created_at timestamptz not null default now()
      )`
    await sql`create index if not exists attendance_user_created on attendance (user_id, created_at desc)`
    await sql`
      create table if not exists leave_requests (
        id uuid primary key,
        user_id text not null references users(id) on delete cascade,
        type text not null check (type in ('izin', 'sakit')),
        start_date date not null,
        end_date date not null,
        reason text not null,
        attachment text,
        attachment_type text,
        status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
        admin_note text not null default '',
        created_at timestamptz not null default now(),
        decided_at timestamptz
      )`
    await sql`create index if not exists leave_requests_user on leave_requests (user_id, created_at desc)`
    await sql`
      create table if not exists recap_overrides (
        user_id text not null references users(id) on delete cascade,
        date date not null,
        status text not null check (status in ('hadir', 'off', 'izin', 'sakit')),
        check_in text,
        check_out text,
        note text not null default '',
        updated_at timestamptz not null default now(),
        primary key (user_id, date)
      )`
    await sql`alter table users add column if not exists department text not null default ''`
    await sql`alter table users add column if not exists has_shift boolean not null default false`
    await sql`alter table recap_overrides add column if not exists shift text`
    await sql`
      create table if not exists app_settings (
        key text primary key,
        value jsonb not null,
        updated_at timestamptz not null default now()
      )`
    await sql`
      create table if not exists schedule_remarks (
        user_id text not null references users(id) on delete cascade,
        month text not null,
        remark text not null default '',
        primary key (user_id, month)
      )`
    await sql`alter table users add column if not exists phone text`
    await sql`alter table users add column if not exists pin_hash text`
    await sql`alter table users add column if not exists failed_attempts int not null default 0`
    await sql`alter table users add column if not exists locked_until timestamptz`
    await sql`create unique index if not exists users_phone on users (phone) where phone is not null`
    await sql`
      create table if not exists sessions (
        token_hash text primary key,
        user_id text not null references users(id) on delete cascade,
        created_at timestamptz not null default now(),
        expires_at timestamptz not null
      )`
    await sql`create index if not exists sessions_user on sessions (user_id)`
  })().catch((e) => {
    globalThis.__absensiSchema = undefined
    throw e
  })
  await globalThis.__absensiSchema
  return sql
}

type UserRow = {
  id: string
  name: string
  created_at: Date
  department: string
  has_shift: boolean
  phone: string | null
  has_pin: boolean
}
const USER_COLS = "id, name, created_at, department, has_shift, phone, (pin_hash is not null) as has_pin"
type AttendanceRow = {
  id: string
  user_id: string
  user_name: string
  type: AttendanceType
  lat: number
  lng: number
  accuracy: number | null
  address: string
  photo: string
  created_at: Date
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  name: r.name,
  createdAt: r.created_at.toISOString(),
  department: r.department,
  hasShift: r.has_shift,
  phone: r.phone,
  hasPin: r.has_pin,
})
const toAttendance = (r: AttendanceRow): Attendance => ({
  id: r.id,
  userId: r.user_id,
  userName: r.user_name,
  type: r.type,
  lat: r.lat,
  lng: r.lng,
  accuracy: r.accuracy,
  address: r.address,
  photo: r.photo,
  createdAt: r.created_at.toISOString(),
})

export async function getUser(id: string) {
  const sql = await db()
  const [row] = await sql<UserRow[]>`select ${sql.unsafe(USER_COLS)} from users where id = ${id}`
  return row ? toUser(row) : null
}

export class PhoneTakenError extends Error {}

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "23505"

export async function createUser(u: {
  id: string
  name: string
  phone: string
  pinHash: string
  department: string
  hasShift: boolean
}) {
  const sql = await db()
  try {
    const [row] = await sql<UserRow[]>`
      insert into users (id, name, phone, pin_hash, department, has_shift)
      values (${u.id}, ${u.name}, ${u.phone}, ${u.pinHash}, ${u.department}, ${u.hasShift})
      returning ${sql.unsafe(USER_COLS)}`
    return toUser(row)
  } catch (e) {
    if (isUniqueViolation(e)) throw new PhoneTakenError()
    throw e
  }
}

export async function updateUserSettings(
  id: string,
  data: { name: string; department: string; hasShift: boolean; phone: string | null }
) {
  const sql = await db()
  try {
    const [row] = await sql<UserRow[]>`
      update users set name = ${data.name}, department = ${data.department}, has_shift = ${data.hasShift},
        phone = ${data.phone}
      where id = ${id}
      returning ${sql.unsafe(USER_COLS)}`
    return row ? toUser(row) : null
  } catch (e) {
    if (isUniqueViolation(e)) throw new PhoneTakenError()
    throw e
  }
}

/** Ganti PIN, buka kunci, dan keluarkan semua sesi lama user. */
export async function setUserPin(id: string, pinHash: string, opts: { keepSessionHash?: string } = {}) {
  const sql = await db()
  const rows = await sql`
    update users set pin_hash = ${pinHash}, failed_attempts = 0, locked_until = null where id = ${id} returning id`
  if (rows.length === 0) return false
  await sql`delete from sessions where user_id = ${id} and token_hash <> ${opts.keepSessionHash ?? ""}`
  return true
}

export async function getLoginInfo(phone: string) {
  const sql = await db()
  const [row] = await sql<{ id: string; pin_hash: string | null; failed_attempts: number; locked_until: Date | null }[]>`
    select id, pin_hash, failed_attempts, locked_until from users where phone = ${phone}`
  return row ?? null
}

export async function getPinHash(id: string) {
  const sql = await db()
  const [row] = await sql<{ pin_hash: string | null }[]>`select pin_hash from users where id = ${id}`
  return row?.pin_hash ?? null
}

/** Catat PIN salah; kunci akun sementara setelah beberapa kali gagal. */
export async function recordLoginFailure(id: string, maxAttempts: number, lockMinutes: number) {
  const sql = await db()
  await sql`
    update users set
      failed_attempts = case when failed_attempts + 1 >= ${maxAttempts} then 0 else failed_attempts + 1 end,
      locked_until = case when failed_attempts + 1 >= ${maxAttempts}
        then now() + make_interval(mins => ${lockMinutes}) else locked_until end
    where id = ${id}`
}

export async function resetLoginFailures(id: string) {
  const sql = await db()
  await sql`update users set failed_attempts = 0, locked_until = null where id = ${id}`
}

export async function createSession(tokenHash: string, userId: string, expires: Date) {
  const sql = await db()
  await sql`delete from sessions where expires_at < now()`
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${tokenHash}, ${userId}, ${expires})`
}

export async function getSessionUser(tokenHash: string) {
  const sql = await db()
  const [row] = await sql<UserRow[]>`
    select u.id, u.name, u.created_at, u.department, u.has_shift, u.phone, (u.pin_hash is not null) as has_pin
    from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${tokenHash} and s.expires_at > now()`
  return row ? toUser(row) : null
}

export async function deleteSession(tokenHash: string) {
  const sql = await db()
  await sql`delete from sessions where token_hash = ${tokenHash}`
}

/** Hapus user beserta semua datanya. Mengembalikan key file yang perlu dihapus dari storage. */
export async function deleteUser(id: string) {
  const sql = await db()
  const photos = await sql<{ photo: string }[]>`select photo from attendance where user_id = ${id}`
  const files = await sql<{ attachment: string }[]>`
    select attachment from leave_requests where user_id = ${id} and attachment is not null`
  const rows = await sql`delete from users where id = ${id} returning id`
  if (rows.length === 0) return null
  return [...photos.map((p) => `photos/${p.photo}`), ...files.map((f) => `leave/${f.attachment}`)]
}

export async function getPhotoOwner(photo: string) {
  const sql = await db()
  const [row] = await sql<{ user_id: string }[]>`select user_id from attendance where photo = ${photo}`
  return row?.user_id ?? null
}

const attendanceSelect = (sql: postgres.Sql) => sql`
  select a.id, a.user_id, u.name as user_name, a.type, a.lat, a.lng, a.accuracy, a.address, a.photo, a.created_at
  from attendance a join users u on u.id = a.user_id`

export async function listAttendance(userId?: string) {
  const sql = await db()
  const rows = await sql<AttendanceRow[]>`
    ${attendanceSelect(sql)}
    ${userId ? sql`where a.user_id = ${userId}` : sql``}
    order by a.created_at desc`
  return rows.map(toAttendance)
}

export async function insertAttendance(a: Omit<Attendance, "userName" | "createdAt">) {
  const sql = await db()
  await sql`
    insert into attendance (id, user_id, type, lat, lng, accuracy, address, photo)
    values (${a.id}, ${a.userId}, ${a.type}, ${a.lat}, ${a.lng}, ${a.accuracy}, ${a.address}, ${a.photo})`
  const [row] = await sql<AttendanceRow[]>`${attendanceSelect(sql)} where a.id = ${a.id}`
  return toAttendance(row)
}

export async function listUsersWithStats() {
  const sql = await db()
  const rows = await sql<(UserRow & { total: number; last_at: Date | null })[]>`
    select u.id, u.name, u.created_at, u.department, u.has_shift, u.phone, (u.pin_hash is not null) as has_pin,
           count(a.id)::int as total, max(a.created_at) as last_at
    from users u left join attendance a on a.user_id = u.id
    group by u.id
    order by u.name`
  return rows.map((r) => ({ ...toUser(r), total: r.total, lastAt: r.last_at?.toISOString() ?? null }))
}

// ---------- Izin / Sakit ----------

type LeaveRow = {
  id: string
  user_id: string
  user_name: string
  type: LeaveType
  start_date: string
  end_date: string
  reason: string
  attachment: string | null
  attachment_type: string | null
  status: LeaveStatus
  admin_note: string
  created_at: Date
  decided_at: Date | null
}

const toLeave = (r: LeaveRow): LeaveRequest => ({
  id: r.id,
  userId: r.user_id,
  userName: r.user_name,
  type: r.type,
  startDate: r.start_date,
  endDate: r.end_date,
  reason: r.reason,
  attachment: r.attachment,
  attachmentType: r.attachment_type,
  status: r.status,
  adminNote: r.admin_note,
  createdAt: r.created_at.toISOString(),
  decidedAt: r.decided_at?.toISOString() ?? null,
})

const leaveSelect = (sql: postgres.Sql) => sql`
  select l.id, l.user_id, u.name as user_name, l.type, l.start_date::text as start_date,
         l.end_date::text as end_date, l.reason, l.attachment, l.attachment_type, l.status,
         l.admin_note, l.created_at, l.decided_at
  from leave_requests l join users u on u.id = l.user_id`

export async function listLeaves(userId?: string) {
  const sql = await db()
  const rows = await sql<LeaveRow[]>`
    ${leaveSelect(sql)}
    ${userId ? sql`where l.user_id = ${userId}` : sql``}
    order by l.created_at desc`
  return rows.map(toLeave)
}

export async function getLeave(id: string) {
  const sql = await db()
  const [row] = await sql<LeaveRow[]>`${leaveSelect(sql)} where l.id = ${id}`
  return row ? toLeave(row) : null
}

export async function insertLeave(l: {
  id: string
  userId: string
  type: LeaveType
  startDate: string
  endDate: string
  reason: string
  attachment: string | null
  attachmentType: string | null
}) {
  const sql = await db()
  await sql`
    insert into leave_requests (id, user_id, type, start_date, end_date, reason, attachment, attachment_type)
    values (${l.id}, ${l.userId}, ${l.type}, ${l.startDate}, ${l.endDate}, ${l.reason}, ${l.attachment}, ${l.attachmentType})`
  return (await getLeave(l.id))!
}

export async function decideLeave(id: string, status: "approved" | "rejected", note: string) {
  const sql = await db()
  await sql`
    update leave_requests set status = ${status}, admin_note = ${note}, decided_at = now()
    where id = ${id}`
  return getLeave(id)
}

/** Hapus pengajuan milik user, hanya selama masih pending. */
export async function cancelLeave(id: string, userId: string) {
  const sql = await db()
  const rows = await sql`
    delete from leave_requests where id = ${id} and user_id = ${userId} and status = 'pending'
    returning id`
  return rows.length > 0
}

// ---------- Koreksi rekap oleh admin ----------

type OverrideRow = {
  user_id: string
  date: string
  status: DayStatus
  check_in: string | null
  check_out: string | null
  shift: ShiftCode | null
  note: string
  updated_at: Date
}

export async function listOverrides() {
  const sql = await db()
  const rows = await sql<OverrideRow[]>`
    select user_id, date::text as date, status, check_in, check_out, shift, note, updated_at from recap_overrides`
  return rows.map(
    (r): RecapOverride => ({
      userId: r.user_id,
      date: r.date,
      status: r.status,
      checkIn: r.check_in,
      checkOut: r.check_out,
      shift: r.shift,
      note: r.note,
      updatedAt: r.updated_at.toISOString(),
    })
  )
}

export async function upsertOverride(o: Omit<RecapOverride, "updatedAt">) {
  const sql = await db()
  await sql`
    insert into recap_overrides (user_id, date, status, check_in, check_out, shift, note)
    values (${o.userId}, ${o.date}, ${o.status}, ${o.checkIn}, ${o.checkOut}, ${o.shift}, ${o.note})
    on conflict (user_id, date) do update set
      status = excluded.status, check_in = excluded.check_in, check_out = excluded.check_out,
      shift = excluded.shift, note = excluded.note, updated_at = now()`
}

export async function deleteOverride(userId: string, date: string) {
  const sql = await db()
  await sql`delete from recap_overrides where user_id = ${userId} and date = ${date}`
}

// ---------- Pengaturan user, shift, remark jadwal ----------

export async function getShifts(): Promise<ShiftDef[]> {
  const sql = await db()
  const [row] = await sql<{ value: ShiftDef[] }[]>`select value from app_settings where key = 'shifts'`
  if (!row) return DEFAULT_SHIFTS
  // pastikan urutan & kelengkapan kode tetap sama dengan default
  return DEFAULT_SHIFTS.map((d) => row.value.find((s) => s.code === d.code) ?? d)
}

export async function saveShifts(shifts: ShiftDef[]) {
  const sql = await db()
  await sql`
    insert into app_settings (key, value) values ('shifts', ${sql.json(shifts as unknown as postgres.JSONValue)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`
}

export async function listRemarks(): Promise<ScheduleRemark[]> {
  const sql = await db()
  const rows = await sql<{ user_id: string; month: string; remark: string }[]>`
    select user_id, month, remark from schedule_remarks where remark <> ''`
  return rows.map((r) => ({ userId: r.user_id, month: r.month, remark: r.remark }))
}

export async function upsertRemark(r: ScheduleRemark) {
  const sql = await db()
  await sql`
    insert into schedule_remarks (user_id, month, remark) values (${r.userId}, ${r.month}, ${r.remark})
    on conflict (user_id, month) do update set remark = excluded.remark`
}
