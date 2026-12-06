import { randomUUID } from "crypto"
import { getUser, insertLeave, listLeaves } from "@/lib/db"
import { saveFile } from "@/lib/storage"
import { ATTACHMENT_TYPES, daysBetween, isDateKey } from "@/lib/validate"
import type { LeaveType } from "@/lib/types"

const MAX_FILE = 4 * 1024 * 1024
const MAX_DAYS = 30

export async function GET(req: Request) {
  const userId = new URL(req.url).searchParams.get("userId")
  if (!userId) return Response.json({ error: "userId wajib" }, { status: 400 })
  return Response.json({ items: await listLeaves(userId) })
}

export async function POST(req: Request) {
  const form = await req.formData()
  const userId = String(form.get("userId") ?? "")
  const type = String(form.get("type") ?? "") as LeaveType
  const startDate = String(form.get("startDate") ?? "")
  const endDate = String(form.get("endDate") ?? "")
  const reason = String(form.get("reason") ?? "").trim().slice(0, 1000)
  const file = form.get("file")
  const hasFile = file instanceof File && file.size > 0

  const bad = (error: string) => Response.json({ error }, { status: 400 })
  if (!["izin", "sakit"].includes(type)) return bad("Jenis pengajuan tidak valid")
  if (!isDateKey(startDate) || !isDateKey(endDate) || endDate < startDate) return bad("Tanggal tidak valid")
  if (daysBetween(startDate, endDate) > MAX_DAYS) return bad(`Maksimal ${MAX_DAYS} hari per pengajuan`)
  if (!reason) return bad("Alasan wajib diisi")
  if (type === "sakit" && !hasFile) return bad("Surat sakit wajib dilampirkan")
  if (hasFile && (file.size > MAX_FILE || !ATTACHMENT_TYPES[file.type])) {
    return bad("Lampiran harus foto (JPG/PNG/WEBP/HEIC) atau PDF, maksimal 4 MB")
  }

  const user = await getUser(userId)
  if (!user) return Response.json({ error: "User tidak ditemukan" }, { status: 404 })

  const id = randomUUID()
  let attachment: string | null = null
  if (hasFile) {
    attachment = `${id}.${ATTACHMENT_TYPES[file.type]}`
    await saveFile(`leave/${attachment}`, Buffer.from(await file.arrayBuffer()), file.type)
  }
  const item = await insertLeave({
    id,
    userId,
    type,
    startDate,
    endDate,
    reason,
    attachment,
    attachmentType: hasFile ? file.type : null,
  })
  return Response.json({ item })
}
