import { randomUUID } from "crypto"
import { insertAttendance, listAttendance } from "@/lib/db"
import { currentUser, unauthorized } from "@/lib/user-auth"
import { savePhoto } from "@/lib/storage"
import type { AttendanceType } from "@/lib/types"

// Batas body request Vercel ~4.5 MB
const MAX_PHOTO = 4 * 1024 * 1024

export async function GET() {
  const user = await currentUser()
  if (!user) return unauthorized()
  return Response.json({ items: await listAttendance(user.id) })
}

export async function POST(req: Request) {
  const user = await currentUser()
  if (!user) return unauthorized()
  const userId = user.id
  const form = await req.formData()
  const type = String(form.get("type") ?? "") as AttendanceType
  const lat = Number(form.get("lat"))
  const lng = Number(form.get("lng"))
  const accuracyRaw = form.get("accuracy")
  const accuracy = accuracyRaw ? Number(accuracyRaw) : null
  const address = String(form.get("address") ?? "").slice(0, 500)
  const photo = form.get("photo")

  if (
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

  const id = randomUUID()
  const fileName = `${id}.jpg`
  await savePhoto(fileName, Buffer.from(await photo.arrayBuffer()))

  const item = await insertAttendance({ id, userId, type, lat, lng, accuracy, address, photo: fileName })
  return Response.json({ item })
}
