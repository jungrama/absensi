import { cancelLeave } from "@/lib/db"
import { currentUser, unauthorized } from "@/lib/user-auth"

/** User membatalkan pengajuan yang masih pending. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await currentUser()
  if (!user) return unauthorized()
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "Data tidak valid" }, { status: 400 })
  const ok = await cancelLeave(id, user.id)
  if (!ok) return Response.json({ error: "Pengajuan tidak bisa dibatalkan" }, { status: 409 })
  return Response.json({ ok: true })
}
