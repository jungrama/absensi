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
  User,
} from "./types"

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
  })().catch((e) => {
    globalThis.__absensiSchema = undefined
    throw e
  })
  await globalThis.__absensiSchema
  return sql
}

type UserRow = { id: string; name: string; created_at: Date }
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

const toUser = (r: UserRow): User => ({ id: r.id, name: r.name, createdAt: r.created_at.toISOString() })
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

export async function upsertUser(id: string, name: string) {
  const sql = await db()
  const [row] = await sql<UserRow[]>`
    insert into users (id, name) values (${id}, ${name})
    on conflict (id) do update set name = excluded.name
    returning id, name, created_at`
  return toUser(row)
}

export async function getUser(id: string) {
  const sql = await db()
  const [row] = await sql<UserRow[]>`select id, name, created_at from users where id = ${id}`
  return row ? toUser(row) : null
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
    select u.id, u.name, u.created_at, count(a.id)::int as total, max(a.created_at) as last_at
    from users u left join attendance a on a.user_id = u.id
    group by u.id
    order by u.created_at`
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
  note: string
  updated_at: Date
}

export async function listOverrides() {
  const sql = await db()
  const rows = await sql<OverrideRow[]>`
    select user_id, date::text as date, status, check_in, check_out, note, updated_at from recap_overrides`
  return rows.map(
    (r): RecapOverride => ({
      userId: r.user_id,
      date: r.date,
      status: r.status,
      checkIn: r.check_in,
      checkOut: r.check_out,
      note: r.note,
      updatedAt: r.updated_at.toISOString(),
    })
  )
}

export async function upsertOverride(o: Omit<RecapOverride, "updatedAt">) {
  const sql = await db()
  await sql`
    insert into recap_overrides (user_id, date, status, check_in, check_out, note)
    values (${o.userId}, ${o.date}, ${o.status}, ${o.checkIn}, ${o.checkOut}, ${o.note})
    on conflict (user_id, date) do update set
      status = excluded.status, check_in = excluded.check_in, check_out = excluded.check_out,
      note = excluded.note, updated_at = now()`
}

export async function deleteOverride(userId: string, date: string) {
  const sql = await db()
  await sql`delete from recap_overrides where user_id = ${userId} and date = ${date}`
}
