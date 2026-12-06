import { isAdmin } from "@/lib/admin-auth"
import { decideLeave } from "@/lib/db"

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return Response.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { status, note } = (await req.json()) as { status?: string; note?: string }
  if (!/^[0-9a-f-]{36}$/.test(id) || (status !== "approved" && status !== "rejected")) {
    return Response.json({ error: "Data tidak valid" }, { status: 400 })
  }
  const item = await decideLeave(id, status, String(note ?? "").trim().slice(0, 500))
  if (!item) return Response.json({ error: "Pengajuan tidak ditemukan" }, { status: 404 })
  return Response.json({ item })
}
