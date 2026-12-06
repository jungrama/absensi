import { promises as fs } from "fs"
import path from "path"
import { randomUUID } from "crypto"
import { PHOTO_DIR, readDB, updateDB } from "@/lib/db"
import type { Attendance, AttendanceType } from "@/lib/types"

const MAX_PHOTO = 5 * 1024 * 1024

export async function GET(req: Request) {
  const userId = new URL(req.url).searchParams.get("userId")
  if (!userId) return Response.json({ error: "userId wajib" }, { status: 400 })
  const db = await readDB()
  const items = db.attendance
    .filter((a) => a.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return Response.json({ items })
}

export async function POST(req: Request) {
  const form = await req.formData()
  const userId = String(form.get("userId") ?? "")
  const type = String(form.get("type") ?? "") as AttendanceType
  const lat = Number(form.get("lat"))
  const lng = Number(form.get("lng"))
  const accuracyRaw = form.get("accuracy")
  const accuracy = accuracyRaw ? Number(accuracyRaw) : null
  const address = String(form.get("address") ?? "").slice(0, 500)
  const photo = form.get("photo")

  if (
    !userId ||
    !["masuk", "pulang"].includes(type) ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    !(photo instanceof File) ||
    photo.size === 0 ||
    photo.size > MAX_PHOTO ||
    photo.type !== "image/jpeg"
  ) {
    return Response.json({ error: "Data absensi tidak valid" }, { status: 400 })
  }

  const db = await readDB()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return Response.json({ error: "User tidak ditemukan" }, { status: 404 })

  const id = randomUUID()
  const fileName = `${id}.jpg`
  await fs.writeFile(path.join(PHOTO_DIR, fileName), Buffer.from(await photo.arrayBuffer()))

  const item: Attendance = {
    id,
    userId,
    userName: user.name,
    type,
    lat,
    lng,
    accuracy,
    address,
    photo: fileName,
    createdAt: new Date().toISOString(),
  }
  await updateDB((d) => {
    d.attendance.push(item)
  })
  return Response.json({ item })
}
