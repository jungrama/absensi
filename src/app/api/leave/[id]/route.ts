import { cancelLeave } from "@/lib/db"

/** User membatalkan pengajuan yang masih pending. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = new URL(req.url).searchParams.get("userId")
  if (!userId || !/^[0-9a-f-]{36}$/.test(id)) return Response.json({ error: "Data tidak valid" }, { status: 400 })
  const ok = await cancelLeave(id, userId)
  if (!ok) return Response.json({ error: "Pengajuan tidak bisa dibatalkan" }, { status: 409 })
  return Response.json({ ok: true })
}
