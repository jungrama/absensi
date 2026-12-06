import { isAdmin } from "@/lib/admin-auth"
import { updateUserSettings } from "@/lib/db"

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const body = (await req.json()) as { name?: string; department?: string; hasShift?: boolean }
  const name = body.name?.trim().slice(0, 80)
  if (!name) return Response.json({ error: "Nama wajib diisi" }, { status: 400 })
  const user = await updateUserSettings(id, {
    name,
    department: String(body.department ?? "").trim().slice(0, 60),
    hasShift: !!body.hasShift,
  })
  if (!user) return Response.json({ error: "User tidak ditemukan" }, { status: 404 })
  return Response.json({ user })
}
