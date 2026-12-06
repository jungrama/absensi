import { isAdmin } from "@/lib/admin-auth"
import { deleteUser, PhoneTakenError, updateUserSettings } from "@/lib/db"
import { normalizePhone } from "@/lib/phone"
import { deleteFiles } from "@/lib/storage"

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const body = (await req.json()) as { name?: string; department?: string; hasShift?: boolean; phone?: string }
  const bad = (error: string) => Response.json({ error }, { status: 400 })
  const name = body.name?.trim().slice(0, 80)
  if (!name) return bad("Nama wajib diisi")
  let phone: string | null = null
  if (body.phone?.trim()) {
    phone = normalizePhone(body.phone)
    if (!phone) return bad("Nomor HP tidak valid")
  }
  try {
    const user = await updateUserSettings(id, {
      name,
      department: String(body.department ?? "").trim().slice(0, 60),
      hasShift: !!body.hasShift,
      phone,
    })
    if (!user) return Response.json({ error: "User tidak ditemukan" }, { status: 404 })
    return Response.json({ user })
  } catch (e) {
    if (e instanceof PhoneTakenError) return bad("Nomor HP sudah dipakai karyawan lain")
    throw e
  }
}

/** Hapus karyawan beserta absensi, pengajuan, koreksi, dan file-filenya. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const files = await deleteUser(id)
  if (!files) return Response.json({ error: "User tidak ditemukan" }, { status: 404 })
  await deleteFiles(files).catch((e) => console.error("Gagal menghapus file user", id, e))
  return Response.json({ ok: true, deletedFiles: files.length })
}
