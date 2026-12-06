import "server-only"
import postgres from "postgres"
import type { Attendance, AttendanceType, User } from "./types"

declare global {
  var __absensiSql: postgres.Sql | undefined
  var __absensiSchema: Promise<void> | undefined
}

function client() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) throw new Error("DATABASE_URL belum di-set")
  // prepare: false supaya aman dipakai lewat connection pooler (Neon/PgBouncer)
  globalThis.__absensiSql ??= postgres(url, { max: 3, prepare: false, idle_timeout: 20 })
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
